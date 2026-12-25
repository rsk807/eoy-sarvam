/** The shelves in the app, and the Project Gutenberg categories that fill them. */
const SHELVES = [
  ["Philosophy", ["Philosophy & Ethics"]],
  ["Mystery", ["Crime, Thrillers and Mystery"]],
  ["Sci-Fi & Fantasy", ["Science-Fiction & Fantasy"]],
  ["Romance", ["Romance"]],
  ["Adventure", ["Adventure"]],
  ["Humour", ["Humour"]],
  ["Poetry", ["Poetry"]],
  ["Plays", ["Plays/Films/Dramas"]],
  ["Biography", ["Biographies"]],
  [
    "History",
    [
      "History - American",
      "History - Ancient",
      "History - British",
      "History - Early Modern (c. 1450-1750)",
      "History - European",
      "History - Medieval/Middle Ages",
      "History - Modern (1750+)",
      "History - Other",
      "History - Warfare",
    ],
  ],
  ["Young Readers", ["Children & Young Adult Reading"]],
  ["Short Stories", ["Short Stories"]],
  ["Classics", ["Classics of Literature"]],
] as const;
/** The most specific first, because a book is labelled with the first one that fits. */
export const GENRES = SHELVES.map(([genre]) => genre);
export type Genre = (typeof GENRES)[number];
const BROAD: ReadonlyArray<Genre> = ["Classics", "Short Stories"];
/** The order of the filters in the app. */
export const FILTERS = [...BROAD, ...GENRES.filter((genre) => !BROAD.includes(genre))];

/**
 * Popular books that were checked to split into clean chapters. They fill the first page of the library,
 * in this order. Everything else about them comes from the catalogue.
 */
export const FEATURED = [
  1342, 1661, 2680, 11, 84, 174, 7256, 43, 64_317, 1952, 345, 35, 132, 5200, 46, 2852, 1232, 120, 41, 1260,
  98, 36, 7164, 768, 6133, 2554, 74, 1513, 5230, 55, 1184, 76, 113, 28_054, 215, 175, 12_122, 45, 1400, 408,
  18_857, 1399, 236, 205, 2701, 1497, 558, 2591, 135, 2600,
];

export type CatalogueBook = {
  id: number;
  title: string;
  author: string;
  genres: Array<Genre>;
  /** What people can search for, in plain lowercase letters. */
  search: string;
};

/** Lowercase without accents, so "bronte" finds Brontë. */
export const plainText = (text: string) =>
  text
    .normalize("NFD")
    .replaceAll(/\p{M}|[’']/gu, "")
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Reads CSV as it arrives, so the 20 MB file is never in memory as a whole. */
export async function* readCsv(chunks: AsyncIterable<string>) {
  let row: Array<string> = [];
  let field = "";
  let quoted = false;
  let afterQuote = false;
  for await (const chunk of chunks) {
    for (const character of chunk) {
      if (quoted && !afterQuote) {
        if (character === '"') {
          afterQuote = true;
        } else {
          field += character;
        }
      } else if (character === '"') {
        // A doubled quote inside a quoted field stands for one.
        field += afterQuote ? '"' : "";
        quoted = true;
        afterQuote = false;
      } else if (character === "," || character === "\n") {
        row.push(field);
        field = "";
        quoted = false;
        afterQuote = false;
        if (character === "\n") {
          yield row;
          row = [];
        }
      } else if (character !== "\r") {
        field += character;
      }
    }
  }
  if (field || row.length > 0) {
    yield [...row, field];
  }
}

const NOT_A_NAME = /\d|\bB\.?C\b|\bactive\b/;
const TITLE_ONLY = /^(emperor|king|queen|pope|saint|prince|empress)\b/i;

/** Turns "Wells, H. G. (Herbert George), 1866-1946" into "H. G. Wells". */
const readName = (listed: string) => {
  const [last = "", first = ""] = listed
    .replaceAll(/\([^)]*\)|\[[^\]]*\]/g, "")
    .split(",")
    .map((part) => part.replaceAll(/\s+/g, " ").trim());
  return !first || NOT_A_NAME.test(first) || TITLE_ONLY.test(first) ? last : `${first} ${last}`;
};

const readAuthor = (listed: string) => {
  const people = listed.split(";").map((person) => person.trim());
  const writers = people.filter((person) => person && !/\[(?!author)[^\]]+\]/i.test(person));
  return (writers.length > 0 ? writers : people).slice(0, 2).map(readName).filter(Boolean).join(" and ");
};

const SMALL_WORDS = new Set("a an and as at but by for from in into nor of on or the to with".split(" "));

/** Many titles are listed as "The war of the worlds; or, …". */
const readTitle = (listed: string) =>
  (listed.split(/\n|\s*;/)[0] ?? "")
    .replace(/[,:]\s*or,.*$/i, "")
    .trim()
    .split(/\s+/)
    .map((word) =>
      SMALL_WORDS.has(word) ? word : word.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase()),
    )
    .join(" ");

const COLUMNS = ["Text#", "Type", "Title", "Language", "Authors", "Subjects", "Bookshelves"] as const;

/** Every English text in Project Gutenberg's catalogue file. */
export async function* readCatalogue(chunks: AsyncIterable<string>): AsyncGenerator<CatalogueBook> {
  let positions: Array<number> | undefined;
  for await (const row of readCsv(chunks)) {
    if (!positions) {
      positions = COLUMNS.map((column) => row.indexOf(column));
      if (positions.includes(-1)) {
        throw new Error(`The catalogue has other columns now: ${row.join(", ")}`);
      }
      continue;
    }
    const [number, type, listedTitle = "", language, authors = "", subjects = "", shelves = ""] =
      positions.map((position) => row[position]);
    const id = Number(number);
    const title = readTitle(listedTitle);
    if (type !== "Text" || language !== "en" || !Number.isInteger(id) || !title) {
      continue;
    }
    const categories = new Set(shelves.split(";").map((shelf) => shelf.replace("Category:", "").trim()));
    const author = readAuthor(authors) || "Unknown";
    yield {
      id,
      title,
      author,
      genres: SHELVES.flatMap(([genre, names]) =>
        names.some((name) => categories.has(name)) ? [genre] : [],
      ),
      search: plainText(`${listedTitle} ${author} ${authors} ${subjects}`),
    };
  }
}
