// Numbers the API does not count yet. Replace them with fields on /me.

export const FOCUS_TODAY = { minutes: 42, change: 18, target: 60 };

/** How often each app was stopped today. */
export const BLOCKED_TODAY: Record<string, number> = {
  "com.instagram.android": 6,
  "com.google.android.youtube": 3,
  "com.snapchat.android": 1,
};

/** How often an app was stopped while the agent last worked. */
export const BLOCKED_LAST_SESSION = 3;

/** Leaderboard points for each coin. */
export const SCORE_PER_COIN = 10;
