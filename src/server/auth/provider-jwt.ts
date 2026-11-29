import { createPrivateKey, createPublicKey, createSign, createVerify, type JsonWebKey } from "node:crypto";

export type JwtAlg = "RS256" | "ES256";

export type PublicJwk = {
  kty?: string;
  kid?: string;
  n?: string;
  e?: string;
  x?: string;
  y?: string;
  crv?: string;
  alg?: string;
  use?: string;
};

function b64(value: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** DER ECDSA signature to the raw R||S form a JWT uses. */
function derToP1363(der: Uint8Array, size = 32): Buffer {
  if (der[0] !== 0x30) throw new Error("bad signature");
  let offset = 2;
  if (der[1] & 0x80) offset = 2 + (der[1] & 0x7f);
  if (der[offset] !== 0x02) throw new Error("bad signature");
  const rLen = der[offset + 1];
  let r = der.subarray(offset + 2, offset + 2 + rLen);
  offset += 2 + rLen;
  if (der[offset] !== 0x02) throw new Error("bad signature");
  const sLen = der[offset + 1];
  let s = der.subarray(offset + 2, offset + 2 + sLen);
  if (r.length > size) r = r.subarray(r.length - size);
  if (s.length > size) s = s.subarray(s.length - size);
  const out = Buffer.alloc(size * 2);
  out.set(r, size - r.length);
  out.set(s, size * 2 - s.length);
  return out;
}

/** ES256 JWT. Used as the Apple client secret. */
export function signEs256(pem: string, header: Record<string, unknown>, payload: Record<string, unknown>): string {
  const data = `${b64(header)}.${b64(payload)}`;
  const sign = createSign("SHA256");
  sign.update(data);
  const raw = derToP1363(sign.sign(createPrivateKey(pem)));
  return `${data}.${raw.toString("base64url")}`;
}

/** Verifies an RS256 or ES256 identity token and returns its claims. */
export function verifyJwt(token: string, jwk: PublicJwk, alg: JwtAlg): Record<string, unknown> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("bad token");
  const [h, p, s] = parts;
  const header = JSON.parse(Buffer.from(h, "base64url").toString("utf8")) as { alg?: string };
  if (header.alg !== alg) throw new Error("bad algorithm");
  const key = createPublicKey({ key: jwk as JsonWebKey, format: "jwk" });
  const data = `${h}.${p}`;
  const sig = Buffer.from(s, "base64url");
  const verifier = createVerify(alg === "RS256" ? "RSA-SHA256" : "SHA256");
  verifier.update(data);
  const ok = alg === "RS256" ? verifier.verify(key, sig) : verifier.verify({ key, dsaEncoding: "ieee-p1363" }, sig);
  if (!ok) throw new Error("bad signature");
  const claims = JSON.parse(Buffer.from(p, "base64url").toString("utf8")) as unknown;
  if (!claims || typeof claims !== "object" || Array.isArray(claims)) throw new Error("bad claims");
  return claims as Record<string, unknown>;
}
