const VALID = /^[a-z0-9_]{3,20}$/;
/** One more than the longest username, for the @ in front. */
export const USERNAME_INPUT_LENGTH = 21;

export const isUsername = (text: string) => VALID.test(text);

/** People type the @, capitals and spaces that a username cannot have. */
export const cleanUsername = (text: string) => text.toLowerCase().replaceAll(/[@\s]/g, "");

// Usernames have only these letters in every language.
const MOODS = ["sleepy", "spicy", "chill", "lucky", "turbo", "filmy", "jolly", "cosmic", "desi", "sunny"];
const THINGS = ["samosa", "panda", "tiger", "mango", "chai", "peacock", "laddu", "koel", "yeti", "jalebi"];
const pick = (words: Array<string>) => words[Math.floor(Math.random() * words.length)] ?? "";

/** An idea for whoever has none, such as sleepy_samosa42. */
export const randomUsername = () => `${pick(MOODS)}_${pick(THINGS)}${10 + Math.floor(Math.random() * 90)}`;
