import { isoCBOR } from "@simplewebauthn/server/helpers";
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";

import { APP_ORIGINS } from "../src/android-apps";

const USER_PRESENT = 0x01;
const USER_VERIFIED = 0x04;
const HAS_CREDENTIAL = 0x40;

const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest();
const uint = (value: number, bytes: 2 | 4) => {
  const buffer = Buffer.alloc(bytes);
  buffer.writeUIntBE(value, 0, bytes);
  return buffer;
};

type Device = { origin?: string | undefined; domain?: string; screenLock?: boolean; keepsCount?: boolean };

/** One passkey on a pretend phone. It really signs, so the API's checks run as they would for a real one. */
export const createPasskey = ({
  origin = APP_ORIGINS[0],
  domain = "localhost",
  screenLock = true,
  keepsCount = false,
}: Device = {}) => {
  const id = randomBytes(16);
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const { x = "", y = "" } = publicKey.export({ format: "jwk" });
  let uses = 0;

  const credential = {
    id: id.toString("base64url"),
    rawId: id.toString("base64url"),
    type: "public-key" as const,
  };
  const clientData = (type: string, challenge: string) =>
    Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  const authenticatorData = (flags: number) =>
    Buffer.concat([
      sha256(domain),
      Buffer.from([flags | USER_PRESENT | (screenLock ? USER_VERIFIED : 0)]),
      uint(uses, 4),
    ]);

  return {
    create: (options: { challenge: string }) => {
      const coseKey = isoCBOR.encode(
        new Map<number, number | Uint8Array>([
          [1, 2],
          [3, -7],
          [-1, 1],
          [-2, new Uint8Array(Buffer.from(x, "base64url"))],
          [-3, new Uint8Array(Buffer.from(y, "base64url"))],
        ]),
      );
      const authData = Buffer.concat([
        authenticatorData(HAS_CREDENTIAL),
        Buffer.alloc(16),
        uint(id.length, 2),
        id,
        coseKey,
      ]);
      const attestation = isoCBOR.encode(
        new Map<string, string | Map<string, string> | Uint8Array>([
          ["fmt", "none"],
          ["attStmt", new Map<string, string>()],
          ["authData", new Uint8Array(authData)],
        ]),
      );
      return {
        ...credential,
        response: {
          clientDataJSON: clientData("webauthn.create", options.challenge).toString("base64url"),
          attestationObject: Buffer.from(attestation).toString("base64url"),
        },
      };
    },
    get: (options: { challenge: string }) => {
      uses += keepsCount ? 1 : 0;
      const data = clientData("webauthn.get", options.challenge);
      const authData = authenticatorData(0);
      return {
        ...credential,
        response: {
          clientDataJSON: data.toString("base64url"),
          authenticatorData: authData.toString("base64url"),
          signature: sign("sha256", Buffer.concat([authData, sha256(data)]), privateKey).toString(
            "base64url",
          ),
        },
      };
    },
    resetCount: () => {
      uses = 0;
    },
  };
};
