export const createToken = () =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");

export const hashToken = (token: string) => new Bun.CryptoHasher("sha256").update(token).digest("hex");

/** Six digits, evenly spread. */
export const createPairingCode = (): string => {
  const limit = 4_294_000_000;
  const [value = limit] = crypto.getRandomValues(new Uint32Array(1));
  return value < limit ? String(value % 1_000_000).padStart(6, "0") : createPairingCode();
};

export const bearerToken = (header: string | undefined) => header?.match(/^Bearer (\S+)$/)?.[1];
