const SENTENCE_ENDS = [". ", "! ", "? ", ".” ", "?” ", "!” ", "। ", "\n"];

/** Cuts text that is too long at the end of a sentence, or between words if a sentence never ends. */
export const cutText = (text: string, max: number) => {
  const pieces: Array<string> = [];
  let rest = text;
  while (rest.length > max) {
    const start = rest.slice(0, max);
    const sentence = Math.max(
      ...SENTENCE_ENDS.map((end) => {
        const at = start.lastIndexOf(end);
        return at === -1 ? -1 : at + end.length;
      }),
    );
    const space = start.lastIndexOf(" ");
    const cut = sentence > max / 4 ? sentence : space > 0 ? space : max;
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return [...pieces, rest];
};

/** Bulbul takes 2,500 characters at a time. */
const MAX_PART = 2400;

/** Puts neighbouring lines together while they fit, counting the line break between them. */
export const groupLines = (lines: ReadonlyArray<string>, max: number) => {
  const groups: Array<Array<string>> = [];
  let length = 0;
  for (const line of lines) {
    const group = groups.at(-1);
    if (group && length + line.length + 1 <= max) {
      group.push(line);
      length += line.length + 1;
    } else {
      groups.push([line]);
      length = line.length;
    }
  }
  return groups;
};

/** Groups the paragraphs into parts that are short enough to be read aloud. */
export const audioParts = (paragraphs: ReadonlyArray<string>) =>
  groupLines(
    paragraphs.flatMap((paragraph) => cutText(paragraph, MAX_PART)),
    MAX_PART,
  ).map((group) => group.join("\n"));
