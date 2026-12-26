import { requestRecordingPermissionsAsync, useAudioStream } from "expo-audio";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AppState } from "react-native";
import { z } from "zod";

import { API_URL } from "@/api";
import { useSession } from "@/session";

/** The rate Sarvam listens at. */
const SAMPLE_RATE = 16_000;
/** The server gives the last words 5 seconds. A dead connection never says that it is dead. */
const LAST_WORDS_MS = 8000;

const LIMIT = "You've used today's voice recordings. You can still type.";
const LOST = "Lost the connection. You can type the rest.";
const NOTHING_HEARD = "Didn't hear anything. Try again, or type instead.";
const NO_MIC = "Allow the microphone to speak, or type instead.";

const messageSchema = z.object({ text: z.string().optional(), error: z.string().optional() });

type Recording = {
  socket: WebSocket;
  /** Sound from before the connection was ready. */
  waiting: Array<ArrayBuffer>;
  /** What was typed before speaking. */
  typed: string;
  heard: string;
  stopped: boolean;
  timeout?: ReturnType<typeof setTimeout>;
};

const wordsOf = ({ typed, heard }: Recording) => `${typed} ${heard}`.trim();

/** React Native takes headers here, which the browser's version does not have. */
const HeaderSocket: new (
  url: string,
  protocols: Array<string>,
  options: { headers: { Authorization: string } },
) => WebSocket = WebSocket;

/**
 * Turns speech into text while the person is still talking.
 * onText gets the typed words and everything heard so far. onDone gets them once the person has stopped and
 * nothing went wrong.
 */
export const useDictation = ({
  onText,
  onDone,
}: {
  onText: (text: string) => void;
  onDone: (text: string) => void;
}) => {
  const [state, setState] = useState<"idle" | "listening" | "finishing">("idle");
  const [problem, setProblem] = useState<string>();
  const [micDenied, setMicDenied] = useState(false);
  const recording = useRef<Recording>(undefined);
  const closed = useRef(false);

  const { stream } = useAudioStream({
    sampleRate: SAMPLE_RATE,
    channels: 1,
    encoding: "int16",
    onBuffer: ({ data }) => {
      const current = recording.current;
      if (!current || current.stopped) {
        return;
      }
      if (current.socket.readyState === WebSocket.OPEN) {
        current.socket.send(data);
      } else {
        current.waiting.push(data);
      }
    },
  });

  const finish = (message?: string) => {
    clearTimeout(recording.current?.timeout);
    recording.current = undefined;
    stream.stop();
    setState("idle");
    setProblem(message);
  };

  const stop = () => {
    const current = recording.current;
    if (!current || current.stopped) {
      return;
    }
    current.stopped = true;
    stream.stop();
    setState("finishing");
    if (current.socket.readyState === WebSocket.OPEN) {
      current.socket.send("stop");
    }
    current.timeout = setTimeout(() => {
      current.socket.close();
      finish(LOST);
    }, LAST_WORDS_MS);
  };

  const start = async (typed: string) => {
    setProblem(undefined);
    setMicDenied(false);
    setState("listening");
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) {
      setState("idle");
      setProblem(NO_MIC);
      setMicDenied(true);
      return;
    }
    if (closed.current) {
      return;
    }
    const socket = new HeaderSocket(`${API_URL.replace(/^http/, "ws")}/listen?rate=${SAMPLE_RATE}`, [], {
      headers: { Authorization: `Bearer ${useSession.getState().token ?? ""}` },
    });
    const current: Recording = { socket, waiting: [], typed, heard: "", stopped: false };
    recording.current = current;
    let refused: string | undefined;
    socket.addEventListener("open", () => {
      // React Native cannot close a socket that is still connecting.
      if (recording.current !== current) {
        socket.close();
        return;
      }
      for (const sound of current.waiting.splice(0)) {
        socket.send(sound);
      }
      if (current.stopped) {
        socket.send("stop");
      }
    });
    socket.addEventListener("message", ({ data }) => {
      const { text, error } = messageSchema.parse(JSON.parse(String(data)));
      if (text !== undefined && recording.current === current) {
        current.heard = text;
        onText(wordsOf(current));
      } else if (error === "daily_limit") {
        refused = LIMIT;
      }
    });
    socket.addEventListener("close", ({ code }) => {
      if (recording.current !== current) {
        return;
      }
      if (code !== 1000) {
        finish(refused ?? LOST);
      } else if (current.heard) {
        finish();
        onDone(wordsOf(current));
      } else {
        finish(NOTHING_HEARD);
      }
    });
    try {
      await stream.start();
    } catch {
      socket.close();
      finish("The microphone is busy. Close other apps that use it, or type instead.");
    }
  };

  // Android silences the microphone once the app is hidden.
  const stopWhenHidden = useEffectEvent((next: string) => {
    if (next === "background") {
      stop();
    }
  });
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => stopWhenHidden(next));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
      const current = recording.current;
      recording.current = undefined;
      clearTimeout(current?.timeout);
      current?.socket.close();
    };
  }, []);

  return { state, problem, micDenied, start, stop };
};
