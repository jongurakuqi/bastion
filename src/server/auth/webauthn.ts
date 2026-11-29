import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  AuthenticatorTransport,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { config } from "../config";
import type { WebauthnRow } from "../dal/credentials";

/** All protocol work is done by SimpleWebAuthn (ADR-002). User verification is always required. */

export async function registrationOptions(user: { id: string; email: string; name: string }, existing: WebauthnRow[]): Promise<PublicKeyCredentialCreationOptionsJSON> {
  return generateRegistrationOptions({
    rpName: config.rpName,
    rpID: config.rpId,
    userName: user.email,
    userDisplayName: user.name,
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    excludeCredentials: existing.map((c) => ({ id: c.credential_id, transports: c.transports })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    timeout: 120_000,
  });
}

export async function verifyRegistration(response: RegistrationResponseJSON, expectedChallenge: string) {
  const r = await verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: config.origin,
    expectedRPID: config.rpId,
    requireUserVerification: true,
  });
  if (!r.verified) return null;
  const info = r.registrationInfo;
  return {
    credentialId: info.credential.id,
    publicKey: info.credential.publicKey,
    counter: info.credential.counter,
    transports: (info.credential.transports ?? []) as string[],
    deviceType: info.credentialDeviceType,
    backedUp: info.credentialBackedUp,
    aaguid: info.aaguid,
  };
}

export async function authenticationOptions(allow: WebauthnRow[] | null): Promise<PublicKeyCredentialRequestOptionsJSON> {
  return generateAuthenticationOptions({
    rpID: config.rpId,
    allowCredentials: allow?.map((c) => ({ id: c.credential_id, transports: c.transports })),
    userVerification: "required",
    timeout: 120_000,
  });
}

export async function verifyAuthentication(response: AuthenticationResponseJSON, expectedChallenge: string, cred: WebauthnRow) {
  const r = await verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: config.origin,
    expectedRPID: config.rpId,
    requireUserVerification: true,
    credential: {
      id: cred.credential_id,
      publicKey: new Uint8Array(cred.public_key),
      counter: Number(cred.sign_count),
      transports: cred.transports as AuthenticatorTransport[],
    },
  });
  if (!r.verified) return null;
  return { newCounter: r.authenticationInfo.newCounter, backedUp: r.authenticationInfo.credentialBackedUp };
}

export type { AuthenticationResponseJSON, RegistrationResponseJSON };
