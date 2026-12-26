const VALID = /^[a-z0-9_]{3,20}$/;
/** One more than the longest username, for the @ in front. */
export const USERNAME_INPUT_LENGTH = 21;

export const isUsername = (text: string) => VALID.test(text);

/** People type the @, capitals and spaces that a username cannot have. */
export const cleanUsername = (text: string) => text.toLowerCase().replaceAll(/[@\s]/g, "");
