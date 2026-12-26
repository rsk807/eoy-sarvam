import type { Language } from "./languages";
import { quizSchema } from "./sarvam";
import type { Ai, Quiz } from "./sarvam";
import { cutText, groupLines } from "./text";

/** Sarvam Translate takes 2,000 characters at a time. */
const MAX_INPUT = 1900;
/** How many requests one chapter may have open at a time. */
const AT_ONCE = 4;

type Translator = Pick<Ai, "translate">;

const translateLine = async (ai: Translator, line: string, language: Language) => {
  const pieces: Array<string> = [];
  for (const piece of cutText(line, MAX_INPUT)) {
    pieces.push(await ai.translate(piece, language));
  }
  return pieces.join(" ").replaceAll(/\s*\n\s*/g, " ");
};

/** Lines go together, because a sentence on its own is often translated wrongly. */
const translateGroup = async (ai: Translator, group: ReadonlyArray<string>, language: Language) => {
  if (group.length > 1) {
    const together = await ai.translate(group.join("\n"), language);
    const lines = together
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === group.length) {
      return lines;
    }
  }
  // Lines were merged or split, so one at a time is the only way to tell which is which.
  const lines: Array<string> = [];
  for (const line of group) {
    lines.push(await translateLine(ai, line, language));
  }
  return lines;
};

/** Returns exactly one translated line for each line, in the same order. */
export const translateLines = async (ai: Translator, lines: ReadonlyArray<string>, language: Language) => {
  const groups = groupLines(
    lines.map((line) => line.replaceAll(/\s*\n\s*/g, " ")),
    MAX_INPUT,
  );
  const translated: Array<string> = [];
  for (let start = 0; start < groups.length; start += AT_ONCE) {
    const batch = groups.slice(start, start + AT_ONCE);
    const done = await Promise.all(batch.map((group) => translateGroup(ai, group, language)));
    translated.push(...done.flat());
  }
  return translated;
};

/** Keeps the order of the options, so the same answers are right in every language. */
export const translateQuiz = async (ai: Translator, quiz: Quiz, language: Language) => {
  const translated: Quiz = [];
  const lines = await translateLines(
    ai,
    quiz.flatMap(({ question, options, why }) => [question, why, ...options]),
    language,
  );
  let next = 0;
  for (const item of quiz) {
    const [question = "", why = "", ...options] = lines.slice(next, next + 2 + item.options.length);
    next += 2 + item.options.length;
    // Two options can end up with the same words, and then nobody could tell which one is right.
    const distinct = new Set(options.map((option) => option.toLowerCase())).size === options.length;
    translated.push(distinct ? { question, options, answer: item.answer, why } : item);
  }
  return quizSchema.parse(translated);
};
