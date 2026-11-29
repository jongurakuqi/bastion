import "server-only";
import { z } from "zod";
import { getEmails } from "../dal/emails";
import { getAddress, getUser, setAddress, updateProfile } from "../dal/users";
import type { SessionRow } from "../dal/sessions";
import { audit } from "../audit/audit";
import { clock } from "../clock";
import type { RequestContext } from "../context";
import { AppError } from "../errors";
import { LOCALES, REGIONS } from "../../components/account/regions";

const regionCodes = REGIONS.flatMap((g) => g.countries.map((c) => c.code)) as [string, ...string[]];
const languageCodes = LOCALES.map((l) => l.code) as [string, ...string[]];

export const ProfilePatch = z
  .strictObject({
    displayName: z.string().trim().min(1).max(100).optional(),
    region: z.enum(regionCodes).optional(),
    language: z.enum(languageCodes).optional(),
    address: z.string().trim().max(300).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.");

export type ProfileView = {
  displayName: string;
  region: string;
  language: string;
  address: string | null;
  primaryEmail: { address: string; verified: boolean } | null;
  status: "active" | "pending_deletion";
};

export async function getProfile(userId: string): Promise<ProfileView> {
  const [user, emails, address] = await Promise.all([getUser(userId), getEmails(userId), getAddress(userId)]);
  if (!user) throw new AppError("not_found", "Account not found.");
  return {
    displayName: user.display_name,
    region: user.region,
    language: user.language,
    address,
    primaryEmail: emails.primary ? { address: emails.primary.address, verified: !!emails.primary.verified_at } : null,
    status: user.status,
  };
}

/** Non-security fields: no step-up, so the interface can apply them optimistically. */
export async function patchProfile(s: SessionRow, patch: z.infer<typeof ProfilePatch>, ctx: RequestContext): Promise<ProfileView> {
  const now = clock.now();
  const region = patch.region;
  if (region) {
    const country = REGIONS.flatMap((g) => g.countries).find((c) => c.code === region);
    if (patch.language && country && !country.languages.includes(patch.language)) {
      throw new AppError("invalid_input", "That language is not offered for this region.", { fields: { language: "Not offered for this region." } });
    }
  }
  await updateProfile(s.user_id, { displayName: patch.displayName, region: patch.region, language: patch.language }, now);
  if (patch.address !== undefined) await setAddress(s.user_id, patch.address ? patch.address : null, now);
  await audit({ action: "profile.update", outcome: "success", subjectUserId: s.user_id, sessionId: s.id, ctx, detail: { fields: Object.keys(patch) } });
  return getProfile(s.user_id);
}
