"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { Wordmark } from "@/components/brand";
import {
  boardSnapshot,
  BODY_MAX,
  type FeedPost,
  loadBoard,
  MONTH_SCENARIO_ID,
  publishPost,
  publishReply,
  setDraft,
  sortPosts,
  subscribeBoard,
  toggleUseful,
} from "@/lib/community/board";
import { daysUntilReset, monthSeed, monthSeedLabel } from "@/lib/community/month";
import { consoleHref } from "@/lib/dashboard/url-state";
import { haptic } from "@/lib/ui/press";
import { parsePersisted, RUNS_STORAGE_KEY } from "@/lib/runs/store";

import BoardDock from "./BoardDock";
import dock from "./dock.module.css";
import s from "./community.module.css";

const EMPTY = boardSnapshot();

function useBoard() {
  return useSyncExternalStore(subscribeBoard, boardSnapshot, () => EMPTY);
}

function subscribeRuns(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function finishedMonthRun(): boolean {
  if (typeof window === "undefined") return false;
  const data = parsePersisted(window.localStorage.getItem(RUNS_STORAGE_KEY));
  return data.runs.some((r) => r.finished && r.scenarioId === MONTH_SCENARIO_ID);
}

function countLabel(n: number): string {
  return `${n.toLocaleString("en-GB")} / ${BODY_MAX.toLocaleString("en-GB")}`;
}

export default function Community({ handle }: { handle: string }) {
  const board = useBoard();
  const finished = useSyncExternalStore(subscribeRuns, finishedMonthRun, () => false);
  const [mode, setMode] = useState<"top" | "latest">("top");
  const [notice, setNotice] = useState<string | null>(null);
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const now = useMemo(() => new Date(), []);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", year: "numeric", month: "numeric" }).formatToParts(now);
  const monthKey = {
    year: Number(parts.find((p) => p.type === "year")?.value),
    month: Number(parts.find((p) => p.type === "month")?.value),
  };
  const monthName = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", month: "long" }).format(now).toUpperCase();
  const seedLabel = monthSeedLabel(monthKey);
  const days = daysUntilReset(now);
  const posts = sortPosts(board.posts, mode);

  useEffect(() => {
    loadBoard();
  }, []);

  const onPost = () => {
    const reason = publishPost({ handle, finishedRun: finishedMonthRun(), now: new Date() });
    setNotice(reason);
  };

  const onReply = (id: string) => {
    const reason = publishReply(id, handle, replyText);
    if (reason) {
      setNotice(reason);
      return;
    }
    setReplyText("");
    setReplyFor(null);
    setNotice(null);
  };

  return (
    <div className={`${s.page} ${dock.pad}`}>
      <div className={s.col}>
        <header className={s.top}>
          <div className={s.brand}>
            <Link href="/dashboard" className={s.home} aria-label="Bastion home">
              <Wordmark title={null} />
            </Link>
            <span className={s.rule} aria-hidden="true" />
            <div className={s.mark}>
              C<sup>3</sup>
              <span className={s.markName}>Come into conclusions</span>
            </div>
          </div>
          <div className={s.reset}>{days === 1 ? "Resets in 1 day" : days <= 0 ? "Resets today" : `Resets in ${days} days`}</div>
        </header>

        <div className={s.topic}>
          <div>
            <span className={s.month}>{monthName}</span>{" "}
            <span className={s.topicTitle}>COVID-19 in Lombardy · seed {seedLabel}</span>
          </div>
          <Link className={s.run} href={consoleHref(MONTH_SCENARIO_ID, monthSeed(monthKey), 0)}>
            Run this seed
          </Link>
        </div>

        <textarea
          className={s.composer}
          rows={board.draft.includes("\n") ? 4 : 2}
          maxLength={BODY_MAX}
          placeholder="What did you decide, what happened, what would you change?"
          value={board.draft}
          aria-label="What did you decide, what happened, what would you change?"
          onChange={(e) => {
            setNotice(null);
            setDraft(e.target.value);
          }}
        />

        <div className={s.runline}>
          <span>
            Your run · {finished ? `Finished · seed ${seedLabel}` : "Not finished"} · {countLabel(board.draft.trim().length)}
          </span>
          <button type="button" className={s.post} onClick={onPost}>
            Post
          </button>
        </div>
        {notice ? <p className={s.notice}>{notice}</p> : null}

        <div className={s.sorts} role="tablist" aria-label="Sort">
          <button type="button" role="tab" aria-selected={mode === "top"} onClick={() => setMode("top")}>
            Top results
          </button>
          <button type="button" role="tab" aria-selected={mode === "latest"} onClick={() => setMode("latest")}>
            Latest
          </button>
        </div>

        <div className={s.feed}>
          {posts.map((post) => (
            <Post
              key={post.id}
              post={post}
              marked={board.useful.has(post.id)}
              replying={replyFor === post.id}
              replyText={replyFor === post.id ? replyText : ""}
              onUseful={() => toggleUseful(post.id)}
              onReply={() => {
                setReplyFor(replyFor === post.id ? null : post.id);
                setReplyText("");
              }}
              onReplyText={setReplyText}
              onSendReply={() => onReply(post.id)}
            />
          ))}
        </div>

        <p className={s.foot}>Text only. Every post comes from a completed run. The board and all posts are deleted when the month ends.</p>
      </div>
      <BoardDock current="conclusions" />
    </div>
  );
}

function Post({
  post,
  marked,
  replying,
  replyText,
  onUseful,
  onReply,
  onReplyText,
  onSendReply,
}: {
  post: FeedPost;
  marked: boolean;
  replying: boolean;
  replyText: string;
  onUseful: () => void;
  onReply: () => void;
  onReplyText: (value: string) => void;
  onSendReply: () => void;
}) {
  const useful = post.usefulBase + (marked ? 1 : 0);
  const name = post.automated ? post.handle : `@${post.handle}`;
  const meta = [post.score !== null ? `Score ${post.score}` : null, post.objectives ? `${post.objectives} objectives` : null, post.detail]
    .filter(Boolean)
    .join(" · ");
  return (
    <article className={s.item}>
      <div className={s.who}>
        {name}
        {post.automated ? <span className={s.auto}>AUTOMATED RUN</span> : null}
        <span className={s.when}> · {post.timeLabel}</span>
      </div>
      <div className={s.meta}>{meta}</div>
      <p className={s.body}>{post.body}</p>
      <div className={s.actions}>
        <button
          type="button"
          aria-pressed={marked}
          onPointerDown={() => haptic("selection")}
          onClick={onUseful}
        >
          Useful <span className="ix-count">{useful}</span>
        </button>
        <button type="button" onClick={onReply}>
          Reply
        </button>
      </div>
      {post.replies.length > 0 || replying ? (
        <div className={s.replies}>
          {post.replies.map((r) => (
            <div key={r.id} className={s.reply}>
              <div className={s.who}>
                @{r.handle} <span className={s.when}>· {r.timeLabel}</span>
              </div>
              <p className={s.body}>{r.body}</p>
            </div>
          ))}
          {replying ? (
            <form
              className={s.replyBox}
              onSubmit={(e) => {
                e.preventDefault();
                onSendReply();
              }}
            >
              <input
                value={replyText}
                aria-label={`Reply to ${name}`}
                onChange={(e) => onReplyText(e.target.value)}
              />
              <button type="submit">Reply</button>
            </form>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
