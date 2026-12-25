import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import rawChapters from "./content/chapters.json";
import type { Database } from "./db";
import { chapterAudio, ledger, quizzes, readings } from "./db/schema";
import { QUIZ_PASS, READING_REWARD, dayOf } from "./economy";
import { quizSchema } from "./sarvam";
import type { Ai, Quiz } from "./sarvam";

const chapters = z
  .array(
    z.object({
      id: z.string(),
      title: z.string(),
      author: z.string(),
      chapter: z.string(),
      paragraphs: z.array(z.string()),
    }),
  )
  .parse(rawChapters);
type Chapter = (typeof chapters)[number];

/** Bulbul takes 2,500 characters at a time. */
const MAX_PART = 2400;
/** An ordinary reader manages about 230 words a minute. */
const WORDS_PER_MINUTE = 230;
/** Nobody reads this fast, so finishing sooner means the chapter was skipped. */
const SKIMMING_WORDS_PER_MINUTE = 700;

const wordsOf = (chapter: Chapter) => chapter.paragraphs.join(" ").split(/\s+/).length;

export const findChapter = (id: string) => chapters.find((chapter) => chapter.id === id);

/** Groups whole paragraphs into parts that are short enough to be read aloud. */
export const audioParts = (chapter: Chapter) => {
  const parts: Array<string> = [];
  for (const paragraph of chapter.paragraphs) {
    const last = parts.at(-1);
    if (last !== undefined && last.length + paragraph.length + 1 <= MAX_PART) {
      parts[parts.length - 1] = `${last}\n${paragraph}`;
    } else {
      parts.push(paragraph);
    }
  }
  return parts;
};

const readKey = (id: string, day: string) => `read:${id}:${day}`;
const quizKey = (id: string, day: string) => `quiz:${id}:${day}`;

export const listChapters = async (db: Database, userId: string, now: Date) => {
  const day = dayOf(now);
  const keys = chapters.flatMap(({ id }) => [readKey(id, day), quizKey(id, day)]);
  const earned = await db
    .select({ key: ledger.key })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), inArray(ledger.key, keys)));
  const done = new Set(earned.map((row) => row.key));
  return chapters.map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    author: chapter.author,
    chapter: chapter.chapter,
    minutes: Math.max(1, Math.round(wordsOf(chapter) / WORDS_PER_MINUTE)),
    readToday: done.has(readKey(chapter.id, day)),
    quizToday: done.has(quizKey(chapter.id, day)),
  }));
};

export const openChapter = async (db: Database, userId: string, chapter: Chapter, now: Date) => {
  const day = dayOf(now);
  await db
    .insert(readings)
    .values({ userId, chapterId: chapter.id, day, openedAt: now })
    .onConflictDoNothing();
  return {
    id: chapter.id,
    title: chapter.title,
    author: chapter.author,
    chapter: chapter.chapter,
    paragraphs: chapter.paragraphs,
    audioParts: audioParts(chapter).length,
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

/** Pays once a day for each chapter, and only after it was open long enough to be read. */
export const finishChapter = async (db: Database, userId: string, chapter: Chapter, now: Date) => {
  const day = dayOf(now);
  // The latest opening, so a chapter opened just before midnight still counts after it.
  const opened = await db
    .select({ openedAt: readings.openedAt })
    .from(readings)
    .where(
      and(
        eq(readings.userId, userId),
        eq(readings.chapterId, chapter.id),
        inArray(readings.day, [day, dayOf(new Date(now.getTime() - 24 * 60 * 60_000))]),
      ),
    );
  const openedAt = Math.max(...opened.map((row) => row.openedAt.getTime()));
  const needed = (wordsOf(chapter) / SKIMMING_WORDS_PER_MINUTE) * 60;
  const secondsLeft = Math.ceil(needed - (now.getTime() - openedAt) / 1000);
  if (opened.length === 0 || secondsLeft > 0) {
    return { ok: false, secondsLeft: opened.length === 0 ? Math.ceil(needed) : secondsLeft } as const;
  }
  return { ok: true, earned: await reward(db, userId, "read", readKey(chapter.id, day), day, now) } as const;
};

/** Runs one job for each key at a time, so two listeners never pay for the same audio. */
const shareWork = <Value>() => {
  const running = new Map<string, Promise<Value>>();
  return (key: string, work: () => Promise<Value>) => {
    const existing = running.get(key);
    if (existing) {
      return existing;
    }
    const started = work().finally(() => running.delete(key));
    running.set(key, started);
    return started;
  };
};

export const createLibrary = (db: Database, ai: Ai | undefined) => {
  const shareAudio = shareWork<Buffer | undefined>();
  const shareQuiz = shareWork<Quiz | undefined>();

  const readQuiz = async (chapterId: string) => {
    const [saved] = await db.select().from(quizzes).where(eq(quizzes.chapterId, chapterId));
    return saved ? quizSchema.parse(saved.questions) : undefined;
  };

  return {
    /** Each part is made once, then served from Postgres. */
    getAudio: (chapter: Chapter, part: number) =>
      shareAudio(`${chapter.id}:${part}`, async () => {
        const text = audioParts(chapter)[part];
        const where = and(eq(chapterAudio.chapterId, chapter.id), eq(chapterAudio.part, part));
        const [saved] = await db.select({ mp3: chapterAudio.mp3 }).from(chapterAudio).where(where);
        if (saved || !ai || text === undefined) {
          return saved?.mp3;
        }
        const mp3 = await ai.speak(text);
        await db.insert(chapterAudio).values({ chapterId: chapter.id, part, mp3 }).onConflictDoNothing();
        return mp3;
      }),

    getQuiz: (chapter: Chapter) =>
      shareQuiz(chapter.id, async () => {
        const saved = await readQuiz(chapter.id);
        if (saved || !ai) {
          return saved;
        }
        const title = `${chapter.title} by ${chapter.author}: ${chapter.chapter}`;
        const questions = await ai.writeQuiz(title, chapter.paragraphs.join("\n\n"));
        await db.insert(quizzes).values({ chapterId: chapter.id, questions }).onConflictDoNothing();
        // Another server may have saved first. Everyone must be marked against the same questions.
        return (await readQuiz(chapter.id)) ?? questions;
      }),

    answerQuiz: async (userId: string, chapter: Chapter, answers: Array<number>, now: Date) => {
      const quiz = await readQuiz(chapter.id);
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
