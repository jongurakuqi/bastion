import Link from "next/link";

import { GATE_TOPICS } from "@/lib/gate/topics";

import s from "./gate.module.css";

export function GateFooter() {
  return (
    <footer className={s.footer}>
      {GATE_TOPICS.map((topic) => (
        <Link key={topic.slug} href={`/${topic.slug}`}>
          {topic.label}
        </Link>
      ))}
      <span>© {new Date().getFullYear()} Bastion</span>
    </footer>
  );
}
