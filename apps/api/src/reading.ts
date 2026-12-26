import { and, asc, desc, eq, inArray, lt, sql } from "drizzle-orm";

import { BilledError } from "./billed-error";
import type { Database } from "./db";
import {
  bookChapters,
  books,
  chapterAudio,
  chapterTranslations,
  dailyUsage,
  ledger,
  quizTranslations,
  quizzes,
  readings,
} from "./db/schema";
import { DAILY_LIMITS, QUIZ_PASS, READING_REWARD, dayOf } from "./economy";
import { ENGLISH } from "./languages";
import type { Language } from "./languages";
import { quizSchema } from "./sarvam";
import type { Ai, Quiz } from "./sarvam";
import { shareWork } from "./share-work";
import { cutText, groupLines } from "./text";
import { translateLines, translateQuiz } from "./translation";

/** Bulbul takes 2,500 characters at a time. */
const MAX_PART = 2400;
/** An ordinary reader manages about 230 words a minute. */
const WORDS_PER_MINUTE = 230;
/** Nobody reads this fast, so finishing sooner means the chapter was skipped. */
const SKIMMING_WORDS_PER_MINUTE = 700;

export const minutesFor = (words: number) => Math.max(1, Math.round(words / WORDS_PER_MINUTE));

export const chapterIdOf = (bookId: number, position: number) => `${bookId}-${position}`;
export const parseChapterId = (id: string) => {
  const [, bookId, position] = /^(\d{1,9})-(\d{1,5})$/.exec(id) ?? [];
  return bookId && position ? { bookId: Number(bookId), position: Number(position) } : undefined;
};

/** Finds a chapter of a book that was already downloaded. */
export const findChapter = async (db: Database, id: string) => {
  const place = parseChapterId(id);
  if (!place) {
    return undefined;
  }
  const [found] = await db
    .select({
      bookId: books.id,
      title: books.title,
      author: books.author,
      chapterCount: books.chapterCount,
      position: bookChapters.position,
      chapter: bookChapters.title,
      paragraphs: bookChapters.paragraphs,
      words: bookChapters.words,
    })
    .from(bookChapters)
    .innerJoin(books, eq(books.id, bookChapters.bookId))
    .where(and(eq(bookChapters.bookId, place.bookId), eq(bookChapters.position, place.position)));
  return found && { ...found, id: chapterIdOf(found.bookId, found.position) };
};
export type Chapter = NonNullable<Awaited<ReturnType<typeof findChapter>>>;
/** The part of a chapter that changes with the language. */
type ChapterText = Pick<Chapter, "chapter" | "paragraphs">;

/** Groups the paragraphs into parts that are short enough to be read aloud. */
export const audioParts = (paragraphs: ReadonlyArray<string>) =>
  groupLines(
    paragraphs.flatMap((paragraph) => cutText(paragraph, MAX_PART)),
    MAX_PART,
  ).map((group) => group.join("\n"));

const readKey = (id: string, day: string) => `read:${id}:${day}`;
const quizKey = (id: string, day: string) => `quiz:${id}:${day}`;

/** The first chapters of a few books, for installed apps from before there was a library. */
export const listFirstChapters = async (db: Database, userId: string, now: Date) => {
  const day = dayOf(now);
  const chapters = await db
    .select({
      bookId: books.id,
      title: books.title,
      author: books.author,
      chapter: bookChapters.title,
      words: bookChapters.words,
    })
    .from(bookChapters)
    .innerJoin(books, eq(books.id, bookChapters.bookId))
    .where(eq(bookChapters.position, 1))
    .orderBy(asc(books.id))
    .limit(8);
  const ids = chapters.map(({ bookId }) => chapterIdOf(bookId, 1));
  const keys = ids.flatMap((id) => [readKey(id, day), quizKey(id, day)]);
  const earned = await db
    .select({ key: ledger.key })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), inArray(ledger.key, keys)));
  const done = new Set(earned.map((row) => row.key));
  return chapters.map(({ bookId, title, author, chapter, words }) => {
    const id = chapterIdOf(bookId, 1);
    return {
      id,
      title,
      author,
      chapter,
      minutes: minutesFor(words),
      readToday: done.has(readKey(id, day)),
      quizToday: done.has(quizKey(id, day)),
    };
  });
};

export const openChapter = async (
  db: Database,
  userId: string,
  chapter: Chapter,
  text: ChapterText,
  now: Date,
) => {
  const day = dayOf(now);
  await db
    .insert(readings)
    .values({ userId, chapterId: chapter.id, day, openedAt: now })
    .onConflictDoNothing();
  return {
    id: chapter.id,
    title: chapter.title,
    author: chapter.author,
    chapter: text.chapter,
    paragraphs: text.paragraphs,
    audioParts: audioParts(text.paragraphs).length,
    nextChapterId:
      chapter.position < (chapter.chapterCount ?? 0)
        ? chapterIdOf(chapter.bookId, chapter.position + 1)
        : null,
  };
};

const reward = async (
  db: Database,
  userId: string,
  reason: "read" | "quiz",
  key: string,
  day: string,
  now: Date,
) => {
  const [added] = await db
    .insert(ledger)
    .values({ userId, currency: "mind", amount: READING_REWARD, reason, key, day, createdAt: now })
    .onConflictDoNothing()
    .returning({ amount: ledger.amount });
  return added?.amount ?? 0;
};

/** Pays once a day for each chapter, and only after enough time to read it. */
export const finishChapter = async (db: Database, userId: string, chapter: Chapter, now: Date) => {
  const day = dayOf(now);
  const key = readKey(chapter.id, day);
  const [[paid], [previous], [opened]] = await Promise.all([
    db
      .select({ id: ledger.id })
      .from(ledger)
      .where(and(eq(ledger.userId, userId), eq(ledger.key, key))),
    db
      .select({ at: ledger.createdAt })
      .from(ledger)
      .where(and(eq(ledger.userId, userId), eq(ledger.reason, "read")))
      .orderBy(desc(ledger.createdAt))
      .limit(1),
    // The latest opening, so a chapter opened just before midnight still counts after it.
    db
      .select({ at: readings.openedAt })
      .from(readings)
      .where(
        and(
          eq(readings.userId, userId),
          eq(readings.chapterId, chapter.id),
          inArray(readings.day, [day, dayOf(new Date(now.getTime() - 24 * 60 * 60_000))]),
        ),
      )
      .orderBy(desc(readings.openedAt))
      .limit(1),
  ]);
  if (paid) {
    return { ok: true, earned: 0 } as const;
  }
  const needed = (chapter.words / SKIMMING_WORDS_PER_MINUTE) * 60;
  // The same minutes cannot pay for two chapters, so opening many at once does not help.
  const startedAt = opened ? Math.max(opened.at.getTime(), previous?.at.getTime() ?? 0) : now.getTime();
  const secondsLeft = Math.ceil(needed - (now.getTime() - startedAt) / 1000);
  if (!opened || secondsLeft > 0) {
    return { ok: false, secondsLeft } as const;
  }
  return { ok: true, earned: await reward(db, userId, "read", key, day, now) } as const;
};

type Usage = keyof typeof DAILY_LIMITS;

/** Runs work that costs something, unless the user reached today's limit. Work that failed for free is not counted. */
export const withinLimit = async <Value>(
  db: Database,
  userId: string,
  kind: Usage,
  now: Date,
  work: () => Promise<Value>,
) => {
  const day = dayOf(now);
  const [counted] = await db
    .insert(dailyUsage)
    .values({ userId, day, kind, used: 1 })
    .onConflictDoUpdate({
      target: [dailyUsage.userId, dailyUsage.day, dailyUsage.kind],
      set: { used: sql`${dailyUsage.used} + 1` },
      setWhere: lt(dailyUsage.used, DAILY_LIMITS[kind]),
    })
    .returning({ used: dailyUsage.used });
  if (!counted) {
    return "limit" as const;
  }
  try {
    return await work();
  } catch (error) {
    if (error instanceof BilledError) {
      throw error;
    }
    await db
      .update(dailyUsage)
      .set({ used: sql`${dailyUsage.used} - 1` })
      .where(and(eq(dailyUsage.userId, userId), eq(dailyUsage.day, day), eq(dailyUsage.kind, kind)));
    throw error;
  }
};

export const createLibrary = (db: Database, ai: Ai | undefined) => {
  const shareText = shareWork<ChapterText | "limit" | undefined>();
  const shareAudio = shareWork<Buffer | "limit" | undefined>();
  const shareQuiz = shareWork<Quiz | "limit" | undefined>();

  const readText = async (chapterId: string, language: Language): Promise<ChapterText | undefined> => {
    const [saved] = await db
      .select({ chapter: chapterTranslations.chapter, paragraphs: chapterTranslations.paragraphs })
      .from(chapterTranslations)
      .where(and(eq(chapterTranslations.chapterId, chapterId), eq(chapterTranslations.language, language)));
    return saved;
  };

  /** The book is in English. Every other language is translated once, then served from Postgres. */
  const getText = async (userId: string, chapter: Chapter, language: Language, now: Date) =>
    language === ENGLISH
      ? chapter
      : shareText(`${chapter.id}:${language}`, async () => {
          const saved = await readText(chapter.id, language);
          if (saved || !ai) {
            return saved;
          }
          return withinLimit(db, userId, "translation", now, async () => {
            const lines = [chapter.chapter, ...chapter.paragraphs];
            const [title = chapter.chapter, ...paragraphs] = await translateLines(ai, lines, language);
            const text = { chapter: title, paragraphs };
            await db
              .insert(chapterTranslations)
              .values({ chapterId: chapter.id, language, ...text })
              .onConflictDoNothing();
            // Another server may have saved first. The audio must match the text that everyone sees.
            return (await readText(chapter.id, language)) ?? text;
          });
        });

  const readQuiz = async (chapterId: string, language: Language) => {
    const [saved] =
      language === ENGLISH
        ? await db
            .select({ questions: quizzes.questions })
            .from(quizzes)
            .where(eq(quizzes.chapterId, chapterId))
        : await db
            .select({ questions: quizTranslations.questions })
            .from(quizTranslations)
            .where(and(eq(quizTranslations.chapterId, chapterId), eq(quizTranslations.language, language)));
    return saved ? quizSchema.parse(saved.questions) : undefined;
  };

  /** Questions are written and checked in English, then translated. */
  const getQuiz = (
    userId: string,
    chapter: Chapter,
    language: Language,
    now: Date,
  ): Promise<Quiz | "limit" | undefined> =>
    shareQuiz(`${chapter.id}:${language}`, async () => {
      const saved = await readQuiz(chapter.id, language);
      if (saved || !ai) {
        return saved;
      }
      // Another server may save first. Everyone must be marked against the same questions, so read them again.
      if (language === ENGLISH) {
        return withinLimit(db, userId, "quiz", now, async () => {
          const title = `${chapter.title} by ${chapter.author}: ${chapter.chapter}`;
          const questions = await ai.writeQuiz(title, chapter.paragraphs.join("\n\n"));
          await db.insert(quizzes).values({ chapterId: chapter.id, questions }).onConflictDoNothing();
          return (await readQuiz(chapter.id, language)) ?? questions;
        });
      }
      const english = await getQuiz(userId, chapter, ENGLISH, now);
      if (english === undefined || english === "limit") {
        return english;
      }
      return withinLimit(db, userId, "translation", now, async () => {
        const questions = await translateQuiz(ai, english, language);
        await db
          .insert(quizTranslations)
          .values({ chapterId: chapter.id, language, questions })
          .onConflictDoNothing();
        return (await readQuiz(chapter.id, language)) ?? questions;
      });
    });

  return {
    getText,
    getQuiz,

    /** Each part is made once, then served from Postgres. */
    getAudio: (userId: string, chapter: Chapter, language: Language, part: number, now: Date) =>
      shareAudio(`${chapter.id}:${language}:${part}`, async () => {
        const [saved] = await db
          .select({ mp3: chapterAudio.mp3 })
          .from(chapterAudio)
          .where(
            and(
              eq(chapterAudio.chapterId, chapter.id),
              eq(chapterAudio.language, language),
              eq(chapterAudio.part, part),
            ),
          );
        if (saved || !ai) {
          return saved?.mp3;
        }
        const text = await getText(userId, chapter, language, now);
        if (text === undefined || text === "limit") {
          return text;
        }
        const words = audioParts(text.paragraphs)[part];
        if (words === undefined) {
          return undefined;
        }
        return withinLimit(db, userId, "audio", now, async () => {
          const mp3 = await ai.speak(words, language);
          await db
            .insert(chapterAudio)
            .values({ chapterId: chapter.id, language, part, mp3 })
            .onConflictDoNothing();
          return mp3;
        });
      }),

    answerQuiz: async (
      userId: string,
      chapter: Chapter,
      language: Language,
      answers: Array<number>,
      now: Date,
    ) => {
      const quiz = await readQuiz(chapter.id, language);
      if (!quiz) {
        return undefined;
      }
      const day = dayOf(now);
      const correct = quiz.filter((question, index) => question.answer === answers[index]).length;
      const passed = correct >= QUIZ_PASS;
      return {
        correct,
        passed,
        earned: passed ? await reward(db, userId, "quiz", quizKey(chapter.id, day), day, now) : 0,
        results: quiz.map(({ answer, why }) => ({ answer, why })),
      };
    },
  };
};
