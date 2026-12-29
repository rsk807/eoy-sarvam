import { SarvamAIClient } from "sarvamai";
import type { SarvamAI } from "sarvamai";
import { z } from "zod";

import { createReader } from "./documents";
import type { ReadDocument } from "./documents";
import { ENGLISH } from "./languages";
import type { Language } from "./languages";
import { createTodoAi } from "./todo-ai";
import type { TodoAi } from "./todo-ai";
import { createVoice } from "./voice";
import type { Listen } from "./voice";

export const quizSchema = z
  .array(
    z.object({
      question: z.string().min(1),
      options: z.array(z.string().min(1)).length(4),
      answer: z.number().int().min(0).max(3),
      why: z.string().min(1),
    }),
  )
  .length(4);
export type Quiz = z.infer<typeof quizSchema>;

/** How many questions to ask for. The check throws some away. */
const DRAFTED = 7;
const ATTEMPTS = 2;

/** What the model writes. It gives the right answer in words, because it often gets a position wrong. */
const draftSchema = z.object({
  questions: z.array(
    z.object({
      question: z.string().min(1),
      right: z.string().min(1),
      wrong: z.array(z.string().min(1)).length(3),
      why: z.string().min(1),
    }),
  ),
});
type DraftQuestion = z.infer<typeof draftSchema>["questions"][number];

const checkSchema = z.object({ checks: z.array(z.object({ correct: z.array(z.string()) })) });

export type Ai = {
  /** Reads up to 2,500 characters aloud, as MP3. */
  speak: (text: string, language: Language) => Promise<Buffer>;
  /** Translates up to 2,000 characters of English, and keeps the line breaks. */
  translate: (text: string, language: Language) => Promise<string>;
  writeQuiz: (title: string, text: string) => Promise<Quiz>;
  listen: Listen;
  readDocument: ReadDocument;
} & TodoAi;

/** A storytelling voice for each language. Bulbul has none of its own for Malayalam and Odia, but any voice can speak them. */
const VOICES: Record<Language, SarvamAI.TextToSpeechSpeaker> = {
  "en-IN": "shubh_en_audiobook",
  "hi-IN": "shilpa_hi_narration",
  "bn-IN": "arnab_bn_conversation",
  "gu-IN": "bhavik_gu_conversation",
  "kn-IN": "suchitra_kn_narration",
  "ml-IN": "shubh_en_audiobook",
  "mr-IN": "ritu_mr_narration",
  "od-IN": "shubh_en_audiobook",
  "pa-IN": "harpreet_pa_narration",
  "ta-IN": "vijay_ta_narration",
  "te-IN": "tarun_te_narration",
};

const shuffle = <Item>(items: ReadonlyArray<Item>) =>
  items
    .map((item) => ({ item, order: Math.random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ item }) => item);

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const prepare = ({ question, right, wrong, why }: DraftQuestion) => {
  const options = shuffle([right, ...wrong]);
  return { question, options, answer: options.indexOf(right), why };
};

/**
 * Keeps four questions where the check found the same single answer as the writer did.
 * Returns undefined when fewer than four are fair.
 */
export const pickFair = (prepared: Quiz, checked: ReadonlyArray<{ correct: ReadonlyArray<string> }>) => {
  const fair = prepared.filter((item, index) => {
    const right = item.options[item.answer];
    const found = checked[index]?.correct ?? [];
    const unique = new Set(item.options.map((option) => option.trim().toLowerCase())).size === 4;
    return (
      unique && found.length === 1 && found[0] !== undefined && right !== undefined && same(found[0], right)
    );
  });
  return fair.length >= 4 ? quizSchema.parse(fair.slice(0, 4)) : undefined;
};

const strings = (count?: number) => ({
  type: "array",
  items: { type: "string" },
  ...(count ? { minItems: count, maxItems: count } : null),
});

const listOf = (name: string, properties: object) => ({
  type: "object",
  properties: {
    [name]: {
      type: "array",
      minItems: DRAFTED,
      maxItems: DRAFTED,
      items: { type: "object", properties, required: Object.keys(properties), additionalProperties: false },
    },
  },
  required: [name],
  additionalProperties: false,
});

const DRAFT_FORMAT = listOf("questions", {
  question: { type: "string" },
  right: { type: "string" },
  wrong: strings(3),
  why: { type: "string" },
});
const CHECK_FORMAT = listOf("checks", { correct: strings() });

const WRITE_PROMPT = `You write short reading checks. Write exactly ${DRAFTED} questions about the chapter you are given.
- Someone who read the chapter once should be able to answer. Ask about what happens and what is said.
- Only ask what the chapter clearly answers. Never ask about something it leaves out.
- "right" is the only correct answer, in a few words. "wrong" holds 3 believable answers that the chapter clearly contradicts. A wrong answer must not be a looser or partial version of the right one.
- Keep all four similar in length and style.
- "why" is one short sentence that points to the text.`;

const CHECK_PROMPT = `You check a multiple-choice quiz against a chapter. For each question, in order, list in "correct" every option that a fair reader could defend from the chapter, copied exactly. List several if several fit, and none if the chapter does not answer the question.`;

export const createSarvam = (apiKey: string): Ai => {
  const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });

  const ask = async (system: string, user: string, name: string, schema: ReturnType<typeof listOf>) => {
    const completion = await client.chat.completions(
      {
        model: "sarvam-105b",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        reasoning_effort: "medium",
        max_tokens: 8000,
        stream: false,
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
      },
      { timeoutInSeconds: 60 },
    );
    const answer: unknown = JSON.parse(completion.choices[0]?.message.content ?? "");
    return answer;
  };

  return {
    ...createTodoAi(client),
    listen: createVoice(client, apiKey),
    readDocument: createReader(client),

    speak: async (text, language) => {
      const { audios } = await client.textToSpeech.convert(
        {
          text,
          language_code: language,
          model: "bulbul:v4-flash",
          speaker: VOICES[language],
          output_audio_codec: "mp3",
        },
        { timeoutInSeconds: 60 },
      );
      const [audio] = audios;
      if (!audio) {
        throw new Error("Bulbul returned no audio");
      }
      return Buffer.from(audio, "base64");
    },

    translate: async (text, language) => {
      const { translated_text: translated } = await client.text.translate(
        {
          input: text,
          source_language_code: ENGLISH,
          target_language_code: language,
          model: "sarvam-translate:v1",
        },
        { timeoutInSeconds: 60 },
      );
      // It sometimes sets a chapter's name in bold, as Markdown.
      const plain = (text.includes("**") ? translated : translated.replaceAll("**", "")).trim();
      if (plain === "") {
        throw new Error("Sarvam Translate returned no text");
      }
      return plain;
    },

    writeQuiz: async (title, text) => {
      const chapter = `${title}\n\n${text}`;
      for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
        const draft = draftSchema.parse(await ask(WRITE_PROMPT, chapter, "quiz", DRAFT_FORMAT));
        const prepared = draft.questions.map(prepare);
        // The check sees the options without being told which one is meant to be right.
        const quiz = prepared.map(({ question, options }) => ({ question, options }));
        const { checks } = checkSchema.parse(
          await ask(CHECK_PROMPT, `${chapter}\n\nQuiz:\n${JSON.stringify(quiz)}`, "check", CHECK_FORMAT),
        );
        const fair = pickFair(prepared, checks);
        if (fair) {
          return fair;
        }
      }
      throw new Error("Sarvam did not write four fair questions");
    },
  };
};
