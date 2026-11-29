/**
 * The C3 feed. Sample posts are the selection sheet. A player's own post
 * stays in this browser until the signed board exists.
 */

import { berlinMonth, MONTH_SCENARIO_ID, monthSeedLabel } from "./month";

export const BODY_MIN = 80;
export const BODY_MAX = 1500;
export const POSTS_PER_DAY = 3;

export type Reply = {
  id: string;
  handle: string;
  timeLabel: string;
  body: string;
};

export type FeedPost = {
  id: string;
  handle: string;
  /** Milliseconds, for Latest. Fixed on samples so server and client match. */
  at: number;
  timeLabel: string;
  score: number | null;
  objectives: string | null;
  /** "seed 7F3A" or "strategy: travel cut first". */
  detail: string;
  automated: boolean;
  body: string;
  usefulBase: number;
  replies: Reply[];
  sample: boolean;
};

const T = Date.UTC(2026, 10, 28, 12);

export const SAMPLE_POSTS: readonly FeedPost[] = [
  {
    id: "arkadia",
    handle: "arkadia",
    at: T - 2 * 3_600_000,
    timeLabel: "2 h",
    score: 91,
    objectives: "4/4",
    detail: "seed 7F3A",
    automated: false,
    usefulBase: 14,
    sample: true,
    body: "Closed schools on day 6, before the first hospital turned amber, and kept travel cut at 20%. The peak landed on day 31 at 78% bed stress.\nNext time I would start the campaign two days earlier - stock ran short in week five.",
    replies: [
      {
        id: "hollis",
        handle: "dr_hollis",
        timeLabel: "1 h",
        body: "Did you keep the closure all the way to day 60, or reopen after the peak?",
      },
    ],
  },
  {
    id: "okafor",
    handle: "m.okafor",
    at: T - 5 * 3_600_000,
    timeLabel: "5 h",
    score: 88,
    objectives: "4/4",
    detail: "seed 7F3A",
    automated: false,
    usefulBase: 9,
    sample: true,
    body: "Distancing at 40% from day 3, schools open until day 12. Bed stress never passed 81%. The second importation on day 4 was the real test.",
    replies: [],
  },
  {
    id: "bastion-team",
    handle: "Bastion Team",
    at: T - 26 * 3_600_000,
    timeLabel: "1 d",
    score: 74,
    objectives: "3/4",
    detail: "strategy: travel cut first",
    automated: true,
    usefulBase: 6,
    sample: true,
    body: "Cut travel to 40% on day 2 and left schools open. Importations slowed, but local spread in Bergamo pushed bed stress past 85% on day 27.\nCan you beat this score?",
    replies: [],
  },
  {
    id: "lena",
    handle: "lena.v",
    at: T - 30 * 3_600_000,
    timeLabel: "1 d",
    score: 63,
    objectives: "2/4",
    detail: "seed 7F3A",
    automated: false,
    usefulBase: 4,
    sample: true,
    body: "Waited for the curve to show before acting. By day 20 it was too late - ICU hit red on day 24. Lesson: the briefing tells you everything you need on day 0.",
    replies: [],
  },
];

export function toHandle(name: string): string {
  const h = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.|\.$/g, "")
    .slice(0, 24);
  return h.length >= 3 ? h : "responder";
}

export function assessBody(body: string): string | null {
  const n = body.trim().length;
  if (n < BODY_MIN) return `Write at least ${BODY_MIN} characters.`;
  if (n > BODY_MAX) return `Stop at ${BODY_MAX} characters.`;
  return null;
}

export function assessPost(input: { body: string; postsToday: number; finishedRun: boolean }): string | null {
  const body = assessBody(input.body);
  if (body) return body;
  if (!input.finishedRun) return "Finish this month's run before posting. A post has to come from that run.";
  if (input.postsToday >= POSTS_PER_DAY) return "Three posts a day. This one can wait until tomorrow.";
  return null;
}

export function sortPosts(posts: readonly FeedPost[], mode: "top" | "latest"): FeedPost[] {
  const copy = [...posts];
  if (mode === "latest") return copy.sort((a, b) => b.at - a.at);
  return copy.sort((a, b) => {
    if (a.score === null && b.score === null) return b.at - a.at;
    if (a.score === null) return 1;
    if (b.score === null) return -1;
    return b.score - a.score;
  });
}

const STORAGE_KEY = "bastion.cic.v2";

type Persisted = {
  v: 2;
  posts: FeedPost[];
  replies: Record<string, Reply[]>;
  useful: string[];
  draft: string;
};

const EMPTY_PERSISTED: Persisted = { v: 2, posts: [], replies: {}, useful: [], draft: "" };

function isPost(x: unknown): x is FeedPost {
  const p = x as FeedPost;
  return !!p && typeof p.id === "string" && typeof p.handle === "string" && typeof p.body === "string";
}

function parsePersisted(raw: string | null): Persisted {
  if (!raw) return { ...EMPTY_PERSISTED, posts: [], replies: {}, useful: [] };
  try {
    const data = JSON.parse(raw) as Partial<Persisted>;
    if (data.v !== 2) return { ...EMPTY_PERSISTED, posts: [], replies: {}, useful: [] };
    const replies: Record<string, Reply[]> = {};
    if (data.replies && typeof data.replies === "object") {
      for (const [k, v] of Object.entries(data.replies)) {
        if (Array.isArray(v)) replies[k] = v.filter((r) => r && typeof r.body === "string");
      }
    }
    return {
      v: 2,
      posts: Array.isArray(data.posts) ? data.posts.filter(isPost) : [],
      replies,
      useful: Array.isArray(data.useful) ? data.useful.filter((id) => typeof id === "string") : [],
      draft: typeof data.draft === "string" ? data.draft : "",
    };
  } catch {
    return { ...EMPTY_PERSISTED, posts: [], replies: {}, useful: [] };
  }
}

export type BoardSnapshot = {
  posts: readonly FeedPost[];
  useful: ReadonlySet<string>;
  draft: string;
};

type Memory = { persisted: Persisted; loaded: boolean; listeners: Set<() => void> };

const memory: Memory = {
  persisted: { ...EMPTY_PERSISTED, posts: [], replies: {}, useful: [] },
  loaded: false,
  listeners: new Set(),
};

function withReplies(post: FeedPost): FeedPost {
  const extra = memory.loaded ? memory.persisted.replies[post.id] : undefined;
  if (!extra?.length) return post;
  return { ...post, replies: [...post.replies, ...extra] };
}

function compute(): BoardSnapshot {
  const mine = memory.loaded ? memory.persisted.posts : [];
  return {
    posts: [...SAMPLE_POSTS, ...mine].map(withReplies),
    useful: new Set(memory.loaded ? memory.persisted.useful : []),
    draft: memory.loaded ? memory.persisted.draft : "",
  };
}

let snap: BoardSnapshot = compute();

function emit() {
  snap = compute();
  memory.listeners.forEach((l) => l());
}

function save() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory.persisted));
  } catch {
    /* private mode: the feed still works for this tab */
  }
}

export function loadBoard(): void {
  if (memory.loaded || typeof window === "undefined") return;
  memory.loaded = true;
  memory.persisted = parsePersisted(window.localStorage.getItem(STORAGE_KEY));
  emit();
}

export function boardSnapshot(): BoardSnapshot {
  return snap;
}

export function subscribeBoard(listener: () => void): () => void {
  memory.listeners.add(listener);
  return () => memory.listeners.delete(listener);
}

export function setDraft(draft: string): void {
  loadBoard();
  memory.persisted = { ...memory.persisted, draft: draft.slice(0, BODY_MAX) };
  save();
  emit();
}

export function toggleUseful(id: string): void {
  loadBoard();
  const useful = new Set(memory.persisted.useful);
  if (useful.has(id)) useful.delete(id);
  else useful.add(id);
  memory.persisted = { ...memory.persisted, useful: [...useful] };
  save();
  emit();
}

function berlinDayKey(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function postsToday(now: Date): number {
  const day = berlinDayKey(now);
  return memory.persisted.posts.filter((p) => berlinDayKey(new Date(p.at)) === day).length;
}

export function publishPost(input: { handle: string; finishedRun: boolean; now: Date }): string | null {
  loadBoard();
  const reason = assessPost({
    body: memory.persisted.draft,
    postsToday: postsToday(input.now),
    finishedRun: input.finishedRun,
  });
  if (reason) return reason;
  const card: FeedPost = {
    id: `mine-${memory.persisted.posts.length + 1}`,
    handle: input.handle,
    at: input.now.getTime(),
    timeLabel: "now",
    score: null,
    objectives: null,
    detail: `seed ${monthSeedLabel(berlinMonth(input.now))}`,
    automated: false,
    body: memory.persisted.draft.trim(),
    usefulBase: 0,
    replies: [],
    sample: false,
  };
  memory.persisted = { ...memory.persisted, posts: [...memory.persisted.posts, card], draft: "" };
  save();
  emit();
  return null;
}

export function publishReply(postId: string, handle: string, body: string): string | null {
  const text = body.trim();
  if (text.length < 2) return "Write a reply.";
  if (text.length > 500) return "Keep the reply under 500 characters.";
  loadBoard();
  const reply: Reply = { id: `r-${postId}-${Date.now()}`, handle, timeLabel: "now", body: text };
  const prev = memory.persisted.replies[postId] ?? [];
  memory.persisted = { ...memory.persisted, replies: { ...memory.persisted.replies, [postId]: [...prev, reply] } };
  save();
  emit();
  return null;
}

export { MONTH_SCENARIO_ID };
