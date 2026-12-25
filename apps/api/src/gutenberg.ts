import { Parser } from "htmlparser2";

/** Where books come from. The tests use their own. */
export type BookSource = {
  /** The whole catalogue as CSV, in pieces. */
  catalogue: () => AsyncIterable<string>;
  /** The book as a web page. */
  page: (id: number) => Promise<string>;
  summary: (id: number) => Promise<string | undefined>;
  /** A small WebP image, or undefined if the book has no cover. */
  cover: (id: number) => Promise<Buffer | undefined>;
};

const SITE = "https://www.gutenberg.org/cache/epub";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; reading-app)" };
/** The longest books are about 8 MB. */
const MAX_BOOK_BYTES = 15 * 1024 * 1024;
const COVER_WIDTH = 480;

const request = async (path: string, timeoutMs: number) => {
  const response = await fetch(`${SITE}/${path}`, {
    headers: HEADERS,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (response.status !== 404 && !response.ok) {
    throw new Error(`Project Gutenberg answered ${response.status} for ${path}`);
  }
  return response.ok ? response : undefined;
};

const readSummary = (rdf: string) => {
  let summary = "";
  let inside = false;
  const parser = new Parser(
    {
      onopentag: (tag) => {
        inside = tag === "pgterms:marc520" && !summary;
      },
      ontext: (text) => {
        summary += inside ? text : "";
      },
      onclosetag: () => {
        inside = false;
      },
    },
    { xmlMode: true },
  );
  parser.end(rdf);
  return summary
    .replace(/\(This is an automatically generated summary\.?\)/, "")
    .replaceAll(/\s+/g, " ")
    .trim();
};

export const gutenberg: BookSource = {
  catalogue: async function* catalogue() {
    const response = await request("feeds/pg_catalog.csv", 5 * 60_000);
    if (!response?.body) {
      throw new Error("Project Gutenberg has no catalogue");
    }
    yield* response.body.pipeThrough(new TextDecoderStream());
  },

  page: async (id) => {
    const response = await request(`${id}/pg${id}-images.html`, 30_000);
    if (!response) {
      throw new Error(`Book ${id} has no web page`);
    }
    if (Number(response.headers.get("Content-Length")) > MAX_BOOK_BYTES) {
      throw new Error(`Book ${id} is too large`);
    }
    return response.text();
  },

  summary: async (id) => {
    const response = await request(`${id}/pg${id}.rdf`, 10_000);
    return (response && readSummary(await response.text())) || undefined;
  },

  cover: async (id) => {
    const response = await request(`${id}/images/cover.jpg`, 15_000);
    if (!response) {
      return undefined;
    }
    const image = new Bun.Image(await response.arrayBuffer());
    return Buffer.from(await image.resize(COVER_WIDTH).webp({ quality: 70 }).bytes());
  },
};
