import type { SarvamAIClient } from "sarvamai";

export type Voice = {
  /** 16-bit mono PCM. */
  send: (pcm: Uint8Array) => void;
  /** Asks for the last words. onEnd follows. */
  stop: () => void;
  close: () => void;
};
export type Listen = (
  sampleRate: number,
  /** Gets everything heard so far, each time it changes. */
  onText: (text: string) => void,
  onEnd: (problem?: Error) => void,
) => Promise<Voice>;

export const createVoice =
  (client: SarvamAIClient, apiKey: string): Listen =>
  async (sampleRate, onText, onEnd) => {
    const socket = await client.speechToTextRealtimeStreaming.connect({
      language_code: "auto",
      model: "saaras:v4",
      // Final words come in Latin letters, whatever the language.
      mode: "translit",
      stream_type: "balanced",
      encoding: "linear16",
      sample_rate: String(sampleRate),
      "Api-Subscription-Key": apiKey,
      reconnectAttempts: 0,
    });
    /** One for each stretch of speech between pauses. A later version replaces an earlier one. */
    const heard: Array<string> = [];
    let ended = false;
    const end = (problem?: Error) => {
      if (!ended) {
        ended = true;
        socket.close();
        onEnd(problem);
      }
    };
    socket.on("message", (message) => {
      if (message.event === "transcript.partial" || message.event === "transcript.final") {
        heard[message.utterance_idx] = message.text.trim();
        onText(heard.filter(Boolean).join(" "));
      } else if (message.event === "session.end") {
        end();
      } else if (message.event === "error" && message.is_fatal) {
        end(new Error(`Sarvam could not listen: ${message.code}`));
      }
    });
    // What the library reports here can hold the key, so it goes no further.
    socket.on("error", () => end(new Error("Lost the connection to Sarvam")));
    socket.on("close", () => end(new Error("Sarvam stopped listening")));
    socket.connect();
    await socket.waitForOpen().catch(() => {
      ended = true;
      socket.close();
      throw new Error("Could not connect to Sarvam");
    });
    // Sending throws once Sarvam starts to close, which can be a moment before we hear about it.
    const isOpen = () => socket.readyState === WebSocket.OPEN;
    return {
      send: (pcm) => {
        if (isOpen()) {
          socket.sendRealtimeAudioInput({ event: "audio_input", audio: Buffer.from(pcm).toString("base64") });
        }
      },
      stop: () => {
        if (isOpen()) {
          socket.sendRealtimeEnd({ event: "end" });
        }
      },
      close: () => {
        ended = true;
        socket.close();
      },
    };
  };
