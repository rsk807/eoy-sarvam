import type { ServerWebSocket, WebSocketHandler } from "bun";

/** What to do for one connection. Bun takes a single handler, so each connection brings its own. */
export type Connection = {
  open: (phone: Phone) => void | Promise<void>;
  message: (phone: Phone, message: string | Buffer) => void;
  close: () => void;
};
export type Phone = ServerWebSocket<Connection>;

export const websocket: WebSocketHandler<Connection> = {
  maxPayloadLength: 64 * 1024,
  open: (phone) => phone.data.open(phone),
  message: (phone, message) => phone.data.message(phone, message),
  close: (phone) => phone.data.close(),
};
