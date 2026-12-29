import { PDFDocument } from "pdf-lib";
import { SarvamAI } from "sarvamai";
import type { SarvamAIClient } from "sarvamai";

import { BilledError } from "./billed-error";
import { DOCUMENT_PAGES } from "./economy";

const { BadRequestError } = SarvamAI;
const POLL_MS = 700;
const LONGEST_MS = 45_000;
/** About ten full pages, and as much as the model needs to see. */
const MAX_TEXT = 30_000;

export type Document = { file: Buffer; type: "application/pdf" | "image/jpeg" | "image/png" };
/** The text in reading order, with tables as HTML. Undefined when Sarvam cannot read the file. */
export type ReadDocument = (document: Document) => Promise<string | undefined>;

const startsWith = (file: Buffer, bytes: ReadonlyArray<number>) =>
  bytes.every((byte, index) => file[index] === byte);

/** Judged by the bytes, because a name or a content type can say anything. */
const typeOf = (file: Buffer): Document["type"] | undefined => {
  if (startsWith(file, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "application/pdf";
  }
  if (startsWith(file, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  return startsWith(file, [0x89, 0x50, 0x4e, 0x47]) ? "image/png" : undefined;
};

/** Keeps only the first pages of a long PDF. Each page costs money, and Sarvam takes as many as it gets. */
export const prepareDocument = async (file: Buffer) => {
  const type = typeOf(file);
  if (!type) {
    return { ok: false, error: "not_a_document" } as const;
  }
  if (type !== "application/pdf") {
    return { ok: true, document: { file, type }, cut: false, locked: false } as const;
  }
  try {
    const pdf = await PDFDocument.load(file, { ignoreEncryption: true });
    const long = pdf.getPageCount() > DOCUMENT_PAGES;
    if (!long) {
      // Many locked PDFs only forbid changes, and Sarvam can still read those.
      return { ok: true, document: { file, type }, cut: false, locked: pdf.isEncrypted } as const;
    }
    if (pdf.isEncrypted) {
      return { ok: false, error: "locked" } as const;
    }
    const short = await PDFDocument.create();
    const pages = await short.copyPages(
      pdf,
      Array.from({ length: DOCUMENT_PAGES }, (_, index) => index),
    );
    for (const page of pages) {
      short.addPage(page);
    }
    return {
      ok: true,
      document: { file: Buffer.from(await short.save()), type },
      cut: true,
      locked: false,
    } as const;
  } catch {
    // Without a page count, nobody knows what reading it would cost.
    return { ok: false, error: "unreadable" } as const;
  }
};

const textOf = ({ documents }: SarvamAI.DocAiParseResults) =>
  documents
    .flatMap(({ pages = [] }) => pages)
    .map(({ blocks = [] }) =>
      blocks
        .toSorted((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0))
        .map(({ text = "" }) => text)
        .join("\n\n"),
    )
    .join("\n\n")
    .trim()
    .slice(0, MAX_TEXT);

export const createReader =
  (client: SarvamAIClient): ReadDocument =>
  async ({ file, type }) => {
    const options = { timeoutInSeconds: 20 };
    const start = async () => {
      try {
        // Without a language, it reads all Indian languages and English.
        return await client.docAi.parse(
          { file: [{ data: file, filename: `document.${type.split("/")[1]}`, contentType: type }] },
          { ...options, maxRetries: 0 },
        );
      } catch (error) {
        if (error instanceof BadRequestError) {
          return undefined;
        }
        throw error;
      }
    };
    const job = await start();
    if (!job) {
      return undefined;
    }
    const giveUpAt = Date.now() + LONGEST_MS;
    while (Date.now() < giveUpAt) {
      await Bun.sleep(POLL_MS);
      const { status, error } = await client.docAi.getStatus(job.job_id, {}, options);
      if (status === "completed" || status === "partially_completed") {
        const results = await client.docAi.getResults(job.job_id, {}, options);
        return results.type === "digitise" ? textOf(results) : undefined;
      }
      if (status === "failed" || status === "rejected") {
        if (error?.retryable) {
          throw new Error(`Sarvam could not read a document: ${error.code}`);
        }
        return undefined;
      }
    }
    throw new BilledError("Reading a document took too long");
  };
