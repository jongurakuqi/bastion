import { requireSignedIn } from "@/server/gate";

export const dynamic = "force-dynamic";

export default async function PreparednessLayout({ children }: { children: React.ReactNode }) {
  await requireSignedIn();
  return children;
}
