import type { Currency } from "@/me";
import { TODO_MAX_REWARD } from "@/rewards";

// Stands in for the Sarvam checks until the API has routes for them. Nothing here reaches the server, so nothing
// verified here is paid into the wallet yet. Replace these functions, and the screens can stay as they are.

const wait = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 700);
  });

export type Evaluation = {
  /** The task without its date and time. */
  title: string;
  currency: Currency;
  points: number;
  effort: "rejected" | "quick" | "standard" | "deep";
  rationale: string;
  /** Only set when the text mentions a time. */
  suggestedDue: string | null;
  rephraseTip: string | null;
};

const KINDS: Array<{ currency: Currency; words: RegExp; rationale: string }> = [
  {
    currency: "charisma",
    words: /\b(call|visit|meet|friend|family|mom|dad|grand\w*)\b/i,
    rationale: "Time with people",
  },
  {
    currency: "strength",
    words: /\b(run|gym|workout|mobility|push-?ups?|yoga|lift)\b/i,
    rationale: "Physical effort",
  },
  {
    currency: "health",
    words: /\b(stretch|walk|sleep|cook|water|meditate|doctor)\b/i,
    rationale: "Good for your body",
  },
];

const readTime = (text: string) => {
  const match = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(text);
  const tomorrow = /\btomorrow\b/i.test(text);
  if (!match && !tomorrow) {
    return null;
  }
  const due = new Date();
  if (tomorrow) {
    due.setDate(due.getDate() + 1);
  }
  if (match) {
    const hour = (Number(match[1]) % 12) + (match[3]?.toLowerCase() === "pm" ? 12 : 0);
    due.setHours(hour, Number(match[2] ?? 0), 0, 0);
    if (!tomorrow && due.getTime() <= Date.now()) {
      due.setDate(due.getDate() + 1);
    }
  } else {
    due.setHours(9, 0, 0, 0);
  }
  return due.toISOString();
};

const TIME_WORDS =
  /\s*\b(?:(?:today|tomorrow)\b)?\s*(?:(?:at|by)\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|\s*\b(?:today|tomorrow)\b/gi;

export const evaluateTodo = async (text: string): Promise<Evaluation> => {
  await wait();
  const suggestedDue = readTime(text);
  const title = text.replaceAll(TIME_WORDS, "").trim() || text.trim();
  if (title.length < 6) {
    return {
      title,
      currency: "mind",
      points: 0,
      effort: "rejected",
      rationale: "Too short to judge",
      suggestedDue,
      rephraseTip: "Say what you will finish, such as “Write the intro of my report”.",
    };
  }
  const kind = KINDS.find(({ words }) => words.test(title));
  const long = /\b([3-9]\d|1\d\d)\s*(m|min|minutes)\b|\bhours?\b/i.test(title);
  const currency = kind?.currency ?? "mind";
  const points = currency === "charisma" ? 1 : long ? TODO_MAX_REWARD : 2;
  return {
    title,
    currency,
    points,
    effort: points === 1 ? "quick" : points === 2 ? "standard" : "deep",
    rationale: kind?.rationale ?? "Deep technical work",
    suggestedDue,
    rephraseTip: null,
  };
};

export type Verdict = { verified: boolean; reason: string };

export const verifyTodo = async (proof: { note: string; photo: string | undefined }): Promise<Verdict> => {
  await wait();
  return proof.note.trim().length >= 10 || proof.photo !== undefined
    ? { verified: true, reason: "Matches your task" }
    : { verified: false, reason: "Add a sentence about what you did, or a photo of it." };
};

export const verifyWorkout = async (proof: { log: string; photo: string | undefined }): Promise<Verdict> => {
  await wait();
  return proof.photo !== undefined && proof.log.trim().length > 0
    ? { verified: true, reason: "Workout verified" }
    : { verified: false, reason: "Add a voice log and a photo of where you worked out." };
};

const SPOKEN = {
  /** A new to-do. */
  task: "Finish API docs tomorrow at 5:00 PM",
  /** Proof that a to-do is done. */
  todo: "Published OpenAPI spec and 4 endpoint examples",
  workout: "Did 3 sets of incline press and 15 min walk",
};

/** Always the same words, whatever was recorded. The text stays editable for that reason. */
export const transcribe = async (_recording: string, kind: keyof typeof SPOKEN) => {
  await wait();
  return SPOKEN[kind];
};
