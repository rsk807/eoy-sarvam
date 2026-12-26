import { API_URL } from "@/api";
import { useSession } from "@/session";

/** React Native takes headers here, which the browser's version does not have. */
const HeaderSocket: new (
  url: string,
  protocols: Array<string>,
  options: { headers: { Authorization: string } },
) => WebSocket = WebSocket;

/** Connects to the API as the person who is signed in. */
export const openSocket = (path: string) =>
  new HeaderSocket(`${API_URL.replace(/^http/, "ws")}${path}`, [], {
    headers: { Authorization: `Bearer ${useSession.getState().token ?? ""}` },
  });
