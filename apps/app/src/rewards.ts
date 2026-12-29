// What each task pays. The API has its own copy in economy.ts.

/** For each glass, up to the daily cap the API sends. */
export const WATER_REWARD = 1;
export const READING_REWARD = 2;
/** Only for explaining the app, because these screens get the real amounts from the API. */
export const GYM_REWARD = 4;
export const CALL_REWARD = 1;
export const TODO_REWARD = 2;
/** Everything pays this many times as much while the agent works. */
export const WORKING_MULTIPLIER = 2;
export const BREAK_EXAMPLE = { minutes: 5, health: 2, mind: 2 };
/** Right answers out of four. */
export const QUIZ_PASS = 3;
/** A call has to last this long to count. */
export const CALL_MINUTES = 3;
/** Minutes of agent work to aim for in a day. */
export const FOCUS_TARGET = 60;
