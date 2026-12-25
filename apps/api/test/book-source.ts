import type { BookSource } from "../src/gutenberg";

const CATALOGUE = `Text#,Type,Issued,Title,Language,Authors,Subjects,LoCC,Bookshelves
345,Text,1995-10-01,Dracula,en,"Stoker, Bram, 1847-1912",Vampires -- Fiction,PR,"Horror; Category: Crime, Thrillers and Mystery; Category: Classics of Literature"
1342,Text,1998-06-01,Pride and Prejudice,en,"Austen, Jane, 1775-1817",Love stories,PR,Category: Romance; Category: Classics of Literature
15,Text,1991-05-01,"Pride and prejudice; or, First Impressions",en,"Austen, Jane, 1775-1817",Love stories,PR,Category: Romance
30,Text,2009-12-10,Shirley,en,"Brontë, Charlotte, 1816-1855",England -- Fiction,PR,Category: Novels
31,Text,2010-02-01,"The red house
A ""true"" story",en,"Milne, A. A. (Alan Alexander), 1882-1956; Stolz, Karl [Translator]",,PR,"Category: Crime, Thrillers and Mystery"
32,Sound,2010-02-01,Prejudice read aloud,en,"Austen, Jane, 1775-1817",,PR,
33,Text,2010-02-01,Stolz und Vorurteil,de,"Austen, Jane, 1775-1817",,PR,
`;

const page = (id: number) => {
  const text = `<p>${`Book ${id} has many words to read. `.repeat(100)}</p>`;
  return `<html><body><h1>Book</h1><h2>CHAPTER I.</h2>${text}<h2>CHAPTER II.</h2>${text}<h2>CHAPTER III.</h2>${text}</body></html>`;
};

/** A small Project Gutenberg that counts what it is asked for. */
export const createBookSource = () => {
  const calls = { catalogue: 0, pages: Array<number>(), covers: Array<number>() };
  const source: BookSource & { calls: typeof calls; fail: boolean } = {
    calls,
    fail: false,
    catalogue: async function* catalogue() {
      calls.catalogue += 1;
      // Cut in awkward places, as a download would be.
      for (let start = 0; start < CATALOGUE.length; start += 7) {
        yield await Promise.resolve(CATALOGUE.slice(start, start + 7));
      }
    },
    page: async (id) => {
      if (source.fail) {
        throw new Error("offline");
      }
      calls.pages.push(id);
      return page(id);
    },
    summary: async (id) => `About book ${id}.`,
    cover: async (id) => {
      calls.covers.push(id);
      return id === 30 ? undefined : Buffer.from("webp");
    },
  };
  return source;
};
