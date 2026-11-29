import Link from "next/link";

import s from "./dock.module.css";

export default function BoardDock({ current }: { current: "dashboard" | "conclusions" }) {
  return (
    <nav className={s.dock} aria-label="Sections">
      <Link href="/dashboard" aria-current={current === "dashboard" ? "page" : undefined}>
        Dashboard
      </Link>
      <Link href="/conclusions" aria-current={current === "conclusions" ? "page" : undefined}>
        C3
      </Link>
    </nav>
  );
}
