/** How long a rest or an easy start takes, when nothing else says so. */
export const EASY_MINUTES = 3;

/** The end is a time on the clock, so it stays right while the app is closed. */
export type EasyTimer = { endsAt: number; minutes: number };

export const startTimer = (minutes: number): EasyTimer => ({
  endsAt: Date.now() + minutes * 60_000,
  minutes,
});

/** Never more than the whole time, also when the clock was moved back. */
export const secondsLeft = ({ endsAt, minutes }: EasyTimer, now: number) =>
  Math.min(minutes * 60, Math.max(0, Math.ceil((endsAt - now) / 1000)));
