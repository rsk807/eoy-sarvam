/** What each task pays and needs. The API checks its own copy in economy.ts for water, chapters and quizzes. */
/** For each glass, up to the daily cap the API sends. */
export const WATER_REWARD = 1;
export const READING_REWARD = 2;
export const SKILL_REWARD = 2;
/** How many of the 4 answers have to be right. */
export const QUIZ_PASS = 3;
export const GYM_REWARD = 4;
export const CALL_REWARD = 1;
/** A call has to last this long to count. */
export const CALL_MINUTES = 3;
export const TODO_MAX_REWARD = 3;
/** Later to-dos can still be planned, but they earn nothing. */
export const REWARDED_TODOS_A_DAY = 4;
