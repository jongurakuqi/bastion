/**
 * Software WebAuthn authenticator for tests (P-256, "none" attestation, UV always set).
 * Produces the same JSON a browser returns from navigator.credentials, so the server
 * verifies it with SimpleWebAuthn exactly as in production.
 */
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { isoCBOR } from "@simplewebauthn/server/helpers";

const b64u = (b: Uint8Array | Buffer) => Buffer.from(b).toString("base64url");
const sha = (b: Uint8Array | string) => createHash("sha256").update(b).digest();

export type VirtualCredential = { id: Buffer; key: KeyObject; userHandle: string | null; count: number };

export function createAuthenticator(opts: { origin: string; rpId: string }) {
  const creds: VirtualCredential[] = [];

  function register(options: { challenge: string; user: { id: string } }, over: { origin?: string } = {}) {
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const jwk = publicKey.export({ format: "jwk" }) as { x: string; y: string };
    const credId = randomBytes(32);
    const cose = new Map<number, number | Uint8Array>([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, new Uint8Array(Buffer.from(jwk.x, "base64url"))],
      [-3, new Uint8Array(Buffer.from(jwk.y, "base64url"))],
    ]);
    const coseBytes = isoCBOR.encode(cose);
    const flags = 0x01 | 0x04 | 0x40 | 0x08 | 0x10;
    const len = Buffer.alloc(2);
    len.writeUInt16BE(credId.length);
    const authData = Buffer.concat([sha(opts.rpId), Buffer.from([flags]), Buffer.alloc(4), Buffer.alloc(16), len, credId, Buffer.from(coseBytes)]);
    const att = isoCBOR.encode(new Map<string, string | Map<string, never> | Uint8Array>([["fmt", "none"], ["attStmt", new Map()], ["authData", new Uint8Array(authData)]]));
    const clientData = JSON.stringify({ type: "webauthn.create", challenge: options.challenge, origin: over.origin ?? opts.origin, crossOrigin: false });
    creds.push({ id: credId, key: privateKey, userHandle: options.user.id, count: 0 });
    return {
      id: b64u(credId),
      rawId: b64u(credId),
      type: "public-key" as const,
      response: { clientDataJSON: b64u(Buffer.from(clientData)), attestationObject: b64u(att), transports: ["internal" as const] },
      clientExtensionResults: {},
      authenticatorAttachment: "platform" as const,
    };
  }

  function assert(options: { challenge: string }, over: { origin?: string; cred?: VirtualCredential; tamper?: boolean } = {}) {
    const cred = over.cred ?? creds[creds.length - 1];
    if (!cred) throw new Error("no virtual credential");
    cred.count++;
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(cred.count);
    const authData = Buffer.concat([sha(opts.rpId), Buffer.from([0x01 | 0x04 | 0x08 | 0x10]), counter]);
    const clientData = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge: options.challenge, origin: over.origin ?? opts.origin, crossOrigin: false }));
    let signature = sign("sha256", Buffer.concat([authData, sha(clientData)]), cred.key);
    if (over.tamper) signature = Buffer.from(signature.map((v, i) => (i === signature.length - 1 ? v ^ 1 : v)));
    return {
      id: b64u(cred.id),
      rawId: b64u(cred.id),
      type: "public-key" as const,
      response: {
        clientDataJSON: b64u(clientData),
        authenticatorData: b64u(authData),
        signature: b64u(signature),
        userHandle: cred.userHandle ?? undefined,
      },
      clientExtensionResults: {},
      authenticatorAttachment: "platform" as const,
    };
  }

  return { register, assert, creds };
}
