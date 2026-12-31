import { notFound } from "next/navigation";

import CameraLab from "@/components/dev/CameraLab";

export const dynamic = "force-dynamic";

export default function CameraLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CameraLab />;
}
