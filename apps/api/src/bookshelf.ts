import { and, arrayContains, asc, desc, eq, gt, inArray, isNull, like, max, sql } from "drizzle-orm";

import { FEATURED, FILTERS, plainText, readCatalogue } from "./catalogue";
import type { CatalogueBook, Genre } from "./catalogue";
import { splitChapters } from "./chapters";
import type { Database } from "./db";
import { bookChapters, bookCovers, books, ledger, readings } from "./db/schema";
import { dayOf } from "./economy";
import type { BookSource } from "./gutenberg";
import { chapterIdOf, minutesFor, parseChapterId } from "./reading";
import { shareWork } from "./share-work";

const PAGE_SIZE = 20;
const CATALOGUE_AGE_MS = 7 * 24 * 60 * 60_000;
const SAVED_AT_ONCE = 1000;
const COVERS_AT_ONCE = 8;
/** Books in "Continue reading". */
const CONTINUED = 5;

const listed = {
  id: books.id,
  title: books.title,
  author: books.author,
  genres: books.genres,
  chapterCount: books.chapterCount,
  words: books.words,
};
type Listed = Pick<typeof books.$inferSelect, keyof typeof listed>;

const toCard = ({ id, title, author, genres, chapterCount, words }: Listed) => ({
  id,
  title,
  author,
  /** The most specific one, because most popular books are also classics. */
  genre: genres[0] ?? "Book",
  chapters: chapterCount,
  /** Of an average chapter. Null until the text is downloaded. */
  minutes: chapterCount && words ? minutesFor(words / chapterCount) : null,
});

const featuredFirst = sql`array_position(${sql.raw(`array[${FEATURED.join(",")}]`)}, ${books.id})`;

/** Every chapter the user was ever paid for, by the day. */
const finishedChapters = async (db: Database, userId: string, bookId?: number) => {
  const rows = await db
    .select({ key: ledger.key, day: ledger.day })
    .from(ledger)
    .where(
      and(
        eq(ledger.userId, userId),
        eq(ledger.reason, "read"),
        bookId === undefined ? undefined : like(ledger.key, `read:${bookId}-%`),
      ),
    );
  return rows.map(({ key, day }) => ({ chapterId: key.split(":")[1] ?? "", day }));
};

/** Where to carry on: the chapter that was opened last, or the next unfinished one after it. */
const nextPosition = (count: number, lastOpened: number, finished: ReadonlySet<number>) => {
  for (let position = lastOpened; position <= count; position += 1) {
    if (!finished.has(position)) {
      return position;
    }
  }
  return undefined;
};

const lastOpened = (db: Database, userId: string, bookId?: number) =>
  db
    .select({ chapterId: readings.chapterId, openedAt: max(readings.openedAt) })
    .from(readings)
    .where(
      and(
        eq(readings.userId, userId),
        bookId === undefined ? undefined : like(readings.chapterId, `${bookId}-%`),
      ),
    )
    .groupBy(readings.chapterId)
    .orderBy(desc(max(readings.openedAt)))
    .limit(200);

const positionsIn = (bookId: number, chapterIds: ReadonlyArray<string>) =>
  new Set(
    chapterIds.flatMap((id) => {
      const parsed = parseChapterId(id);
      return parsed?.bookId === bookId ? [parsed.position] : [];
    }),
  );

export const createBookshelf = (db: Database, source: BookSource) => {
  const shareDownload = shareWork<void>();
  const shareCover = shareWork<Buffer | undefined>();
  let coversRunning = 0;
  const coversWaiting: Array<() => void> = [];

  const findBook = async (bookId: number) => {
    const [book] = await db
      .select({ title: books.title, chapterCount: books.chapterCount })
      .from(books)
      .where(eq(books.id, bookId));
    return book && { title: book.title, ready: book.chapterCount !== null };
  };

  /** Downloads the book once. After that its text comes from Postgres. */
  const download = (bookId: number, title: string) =>
    shareDownload(String(bookId), async () => {
      // The book is worth reading without a summary, so don't let a slow RDF fetch stall opening it.
      const summaryTask = source.summary(bookId).catch(() => undefined);
      const page = await source.page(bookId);
      const chapters = splitChapters(page, title);
      const summary = await Promise.race([summaryTask, Bun.sleep(0).then(() => undefined)]);
      if (chapters.length === 0) {
        throw new Error(`Book ${bookId} has no text`);
      }
      await db.transaction(async (tx) => {
        for (let start = 0; start < chapters.length; start += 100) {
          const rows = chapters
            .slice(start, start + 100)
            .map((chapter, index) => ({ bookId, position: start + index + 1, ...chapter }));
          await tx.insert(bookChapters).values(rows).onConflictDoNothing();
        }
        const words = chapters.reduce((sum, chapter) => sum + chapter.words, 0);
        await tx
          .update(books)
          .set({ summary: summary ?? null, chapterCount: chapters.length, words })
          .where(eq(books.id, bookId));
      });
      if (summary === undefined) {
        void summaryTask.then((late) => {
          if (late) {
            return db
              .update(books)
              .set({ summary: late })
              .where(eq(books.id, bookId))
              .catch(() => {});
          }
          return undefined;
        });
      }
    });

  const fetchCover = async (bookId: number) => {
    if (coversRunning >= COVERS_AT_ONCE) {
      await new Promise<void>((resolve) => {
        coversWaiting.push(resolve);
      });
    }
    coversRunning += 1;
    try {
      return await source.cover(bookId);
    } finally {
      coversRunning -= 1;
      coversWaiting.shift()?.();
    }
  };

  const getCover = (bookId: number) =>
    shareCover(String(bookId), async () => {
      const [known] = await db
        .select({ id: books.id, savedId: bookCovers.bookId, webp: bookCovers.webp })
        .from(books)
        .leftJoin(bookCovers, eq(bookCovers.bookId, books.id))
        .where(eq(books.id, bookId));
      if (!known || known.savedId !== null) {
        return known?.webp ?? undefined;
      }
      const webp = await fetchCover(bookId);
      await db
        .insert(bookCovers)
        .values({ bookId, webp: webp ?? null })
        .onConflictDoNothing();
      return webp;
    });

  const saveCatalogue = (now: Date) =>
    db.transaction(async (tx) => {
      const save = async (batch: ReadonlyArray<CatalogueBook>) => {
        await tx
          .insert(books)
          .values(batch.map((book) => ({ ...book, listedAt: now })))
          .onConflictDoUpdate({
            target: books.id,
            set: {
              title: sql`excluded.title`,
              author: sql`excluded.author`,
              genres: sql`excluded.genres`,
              search: sql`excluded.search`,
              listedAt: sql`excluded.listed_at`,
            },
          });
      };
      let batch: Array<CatalogueBook> = [];
      for await (const book of readCatalogue(source.catalogue())) {
        batch.push(book);
        if (batch.length === SAVED_AT_ONCE) {
          await save(batch);
          batch = [];
        }
      }
      if (batch.length > 0) {
        await save(batch);
      }
      // Many books are listed in several editions. One is enough, and never one that someone may be reading.
      const ranked = tx
        .select({
          id: books.id,
          chapterCount: books.chapterCount,
          place: sql<number>`row_number() over (
            partition by lower(${books.title}), ${books.author}
            order by ${featuredFirst}, ${books.chapterCount} is null, ${books.id}
          )`.as("place"),
        })
        .from(books)
        .as("ranked");
      const spare = tx
        .select({ id: ranked.id })
        .from(ranked)
        .where(and(gt(ranked.place, 1), isNull(ranked.chapterCount)));
      await tx.delete(books).where(inArray(books.id, spare));
    });

  return {
    getCover,

    /** Loads the catalogue once a week, then gets the featured books ready. Safe to run again at any time. */
    stock: async (now: Date, pauseMs: number) => {
      const [fresh] = await db
        .select({ id: books.id })
        .from(books)
        .where(gt(books.listedAt, new Date(now.getTime() - CATALOGUE_AGE_MS)))
        .limit(1);
      if (!fresh) {
        await saveCatalogue(now);
      }
      const missing = await db
        .select({ id: books.id, title: books.title })
        .from(books)
        .where(and(inArray(books.id, FEATURED), isNull(books.chapterCount)))
        .orderBy(featuredFirst);
      for (const { id, title } of missing) {
        await download(id, title);
        await getCover(id);
        // Project Gutenberg asks programs to go slowly.
        await Bun.sleep(pauseMs);
      }
    },

    browse: async ({
      genre,
      query = "",
      page,
    }: {
      genre?: Genre | undefined;
      query?: string | undefined;
      page: number;
    }) => {
      const words = plainText(query).split(" ").filter(Boolean);
      const where =
        !genre && words.length === 0
          ? inArray(books.id, FEATURED)
          : and(
              genre ? arrayContains(books.genres, [genre]) : undefined,
              ...words.map((word) => like(books.search, `%${word}%`)),
            );
      const startsWithQuery = like(books.search, `${words.join(" ")}%`);
      const [found, total] = await Promise.all([
        db
          .select(listed)
          .from(books)
          .where(where)
          .orderBy(featuredFirst, desc(startsWithQuery), asc(books.id))
          .limit(PAGE_SIZE)
          .offset(page * PAGE_SIZE),
        db.$count(books, where),
      ]);
      return {
        books: found.map(toCard),
        total,
        nextPage: (page + 1) * PAGE_SIZE < total ? page + 1 : null,
      };
    },

    /** What the user is in the middle of, most recent first. */
    getShelf: async (userId: string, now: Date) => {
      const [opened, finished] = await Promise.all([lastOpened(db, userId), finishedChapters(db, userId)]);
      const latest = new Map<number, number>();
      for (const { chapterId } of opened) {
        const parsed = parseChapterId(chapterId);
        if (parsed && !latest.has(parsed.bookId)) {
          latest.set(parsed.bookId, parsed.position);
        }
      }
      const started = await db
        .select(listed)
        .from(books)
        .where(inArray(books.id, [...latest.keys()]));
      const byId = new Map(started.map((book) => [book.id, book]));
      const finishedIds = finished.map(({ chapterId }) => chapterId);
      const current = [...latest]
        .flatMap(([bookId, position]) => {
          const book = byId.get(bookId);
          const done = positionsIn(bookId, finishedIds);
          const next = book?.chapterCount ? nextPosition(book.chapterCount, position, done) : undefined;
          return book && next ? [{ book, next, done: done.size }] : [];
        })
        .slice(0, CONTINUED);
      const reading = await Promise.all(
        current.map(async ({ book, next, done }) => {
          const [chapter] = await db
            .select({ title: bookChapters.title, words: bookChapters.words })
            .from(bookChapters)
            .where(and(eq(bookChapters.bookId, book.id), eq(bookChapters.position, next)));
          return {
            ...toCard(book),
            done,
            chapterId: chapterIdOf(book.id, next),
            chapter: chapter?.title ?? "",
            chapterMinutes: minutesFor(chapter?.words ?? 0),
          };
        }),
      );
      const today = dayOf(now);
      return {
        genres: FILTERS,
        reading,
        chaptersToday: finished.filter(({ day }) => day === today).length,
      };
    },

    /** Forgets where they were. Finished chapters and their coins stay. */
    leaveBook: async (userId: string, bookId: number) => {
      await db
        .delete(readings)
        .where(and(eq(readings.userId, userId), like(readings.chapterId, `${bookId}-%`)));
    },

    findBook,
    download,

    /** Undefined until the book is downloaded. */
    getBook: async (userId: string, bookId: number, now: Date) => {
      const [[book], chapters, opened, finished] = await Promise.all([
        db
          .select({ ...listed, summary: books.summary })
          .from(books)
          .where(eq(books.id, bookId)),
        db
          .select({ position: bookChapters.position, title: bookChapters.title, words: bookChapters.words })
          .from(bookChapters)
          .where(eq(bookChapters.bookId, bookId))
          .orderBy(bookChapters.position),
        lastOpened(db, userId, bookId),
        finishedChapters(db, userId, bookId),
      ]);
      if (!book || chapters.length === 0) {
        return undefined;
      }
      const today = dayOf(now);
      const idsOf = (rows: typeof finished) => rows.map(({ chapterId }) => chapterId);
      const done = positionsIn(bookId, idsOf(finished));
      const doneToday = positionsIn(bookId, idsOf(finished.filter(({ day }) => day === today)));
      const last = opened[0] && parseChapterId(opened[0].chapterId);
      const next = nextPosition(chapters.length, last?.position ?? 1, done) ?? 1;
      return {
        ...toCard(book),
        summary: book.summary,
        started: last !== undefined,
        nextChapterId: chapterIdOf(bookId, next),
        contents: chapters.map(({ position, title, words }) => ({
          id: chapterIdOf(bookId, position),
          title,
          minutes: minutesFor(words),
          done: done.has(position),
          readToday: doneToday.has(position),
        })),
      };
    },
  };
};
