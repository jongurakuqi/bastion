import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { GateFooter } from "@/components/gate/GateFooter";
import s from "@/components/gate/gate.module.css";
import { GATE_TOPICS, gateTopic } from "@/lib/gate/topics";

type Params = { topic: string };

export function generateStaticParams(): Params[] {
  return GATE_TOPICS.map((topic) => ({ topic: topic.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { topic } = await params;
  const page = gateTopic(topic);
  return { title: page?.title ?? "Bastion" };
}

export default async function TopicPage({ params }: { params: Promise<Params> }) {
  const { topic } = await params;
  const page = gateTopic(topic);
  if (!page) notFound();
  return (
    <div className={s.page}>
      <main className={s.info}>
        <Link href="/" className={s.infoMark}>
          BASTION
        </Link>
        <h1>{page.title}</h1>
        {page.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </main>
      <GateFooter />
    </div>
  );
}
