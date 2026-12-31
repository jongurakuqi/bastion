import { notFound } from "next/navigation";

import LiveDataPanel from "@/components/dev/LiveDataPanel";

export const dynamic = "force-dynamic";

export default function LiveDataPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <LiveDataPanel />;
}
