import { create } from "zustand";

/** In for this long, and then out for as long. */
export const PHASE_MS = 4000;
/** A new try this soon after a breath does not wait again. */
const RESTED_MS = 30_000;
/** Older tries do not start a breath, such as when an old notification opens the screen. */
const NEW_TRY_MS = 60_000;
/** Whole hours, on the phone's clock. */
export const BEDTIME = { from: 23, to: 7 };

export const isBedtime = (now: Date) => now.getHours() >= BEDTIME.from || now.getHours() < BEDTIME.to;

/** Two breaths at bedtime, and one the rest of the day. */
type Breath = { startedAt: number; bedtime: boolean };

const endOf = ({ startedAt, bedtime }: Breath) => startedAt + (bedtime ? 2 : 1) * 2 * PHASE_MS;

/** Breathing in is even and breathing out is odd. Undefined once it is over, or when the clock was moved back. */
export const phaseAt = (breath: Breath, now: number) =>
  now < breath.startedAt || now >= endOf(breath)
    ? undefined
    : Math.floor((now - breath.startedAt) / PHASE_MS);

type Breathing = {
  /** Goes on while the screen is closed, so leaving does not start it over. */
  breath: Breath | undefined;
  /** When the clock was last looked at. */
  now: number;
  /** A try that still needs its breath. */
  waiting: boolean;
  /** The last try that was looked at. */
  seen: number;
  meet: (triedAt: number) => void;
  begin: (bedtimeMode: boolean) => void;
  look: () => void;
};

export const useBreathing = create<Breathing>((set, get) => ({
  breath: undefined,
  now: 0,
  waiting: false,
  seen: 0,
  meet: (triedAt) => {
    const { breath, seen } = get();
    if (triedAt === seen) {
      return;
    }
    const now = Date.now();
    const rested = breath !== undefined && now >= breath.startedAt && now < endOf(breath) + RESTED_MS;
    // One from later than now was saved before the clock was moved back.
    const isNew = triedAt <= now && now - triedAt < NEW_TRY_MS;
    set({ seen: triedAt, ...(isNew && !rested ? { waiting: true } : null) });
  },
  begin: (bedtimeMode) => {
    const time = new Date();
    const now = time.getTime();
    set({ waiting: false, now, breath: { startedAt: now, bedtime: bedtimeMode && isBedtime(time) } });
  },
  look: () => set({ now: Date.now() }),
}));
