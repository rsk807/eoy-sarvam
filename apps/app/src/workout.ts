import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

/** Nobody trains this long, so an older timer was forgotten and starts again. */
const FORGOTTEN_MS = 4 * 60 * 60_000;

const sessionSchema = z.object({
  openedAt: z.number(),
  /** When the clock last started, or null while it is paused. */
  runningSince: z.number().nullable(),
  /** Time from before the last pause. */
  bankedMs: z.number(),
});
type Session = z.infer<typeof sessionSchema>;

const storage = createMMKV({ id: "workout" });
const KEY = "session";

const readSession = () => {
  const saved = storage.getString(KEY);
  return saved === undefined ? undefined : sessionSchema.parse(JSON.parse(saved));
};

const msOf = ({ runningSince, bankedMs }: Session, now: number) =>
  bankedMs + (runningSince === null ? 0 : Math.max(0, now - runningSince));

type Workout = {
  /** Saved as moments in time, so it stays right in the background and after the app was closed. */
  session: Session | undefined;
  /** Starts a workout, or carries on with the one that is already running. */
  open: () => void;
  pause: () => void;
  resume: () => void;
  end: () => void;
};

export const useWorkout = create<Workout>((set, get) => {
  const save = (session: Session) => {
    storage.set(KEY, JSON.stringify(session));
    set({ session });
  };
  return {
    session: readSession(),
    open: () => {
      const now = Date.now();
      const { session } = get();
      if (!session || now - session.openedAt > FORGOTTEN_MS) {
        save({ openedAt: now, runningSince: now, bankedMs: 0 });
      }
    },
    pause: () => {
      const { session } = get();
      if (session) {
        save({ ...session, runningSince: null, bankedMs: msOf(session, Date.now()) });
      }
    },
    resume: () => {
      const { session } = get();
      if (session?.runningSince === null) {
        save({ ...session, runningSince: Date.now() });
      }
    },
    end: () => {
      storage.remove(KEY);
      set({ session: undefined });
    },
  };
});

export const workoutSeconds = (session: Session | undefined, now: number) =>
  session ? Math.floor(msOf(session, now) / 1000) : 0;
