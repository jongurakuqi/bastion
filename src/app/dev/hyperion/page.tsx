import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Developer view from the Hyperion PDF. Opens the console so clutter gates sit on the map. */
export default function HyperionDeveloperPage() {
  if (process.env.NODE_ENV === "production") notFound();
  redirect("/console?mode=satellite&dev=1");
}
