/**
 * Month clock, the selection-sheet posts, and the rule that a post needs a finished run.
 */
import { assessPost, BODY_MIN, SAMPLE_POSTS, sortPosts, toHandle } from "../src/lib/community/board.ts";
import { daysUntilReset, monthSeed, monthSeedLabel } from "../src/lib/community/month.ts";

const failures: string[] = [];
const check = (ok: boolean, msg: string) => {
  if (!ok) failures.push(msg);
};

const noon = new Date("2026-11-28T12:00:00+01:00");
check(daysUntilReset(noon) === 3, `28 Nov should be 3 days from the reset, got ${daysUntilReset(noon)}`);
check(monthSeed({ year: 2026, month: 11 }) === "7F3A-0B01", monthSeed({ year: 2026, month: 11 }));
check(monthSeedLabel({ year: 2026, month: 11 }) === "7F3A", monthSeedLabel({ year: 2026, month: 11 }));
check(toHandle("Preview Analyst") === "preview.analyst", toHandle("Preview Analyst"));

for (const post of SAMPLE_POSTS) {
  const n = post.body.trim().length;
  check(n >= BODY_MIN && n <= 1500, `${post.id} body is ${n} characters`);
}

const body = SAMPLE_POSTS[0]!.body;
check(assessPost({ body, postsToday: 0, finishedRun: false }) !== null, "a post without a finished run was accepted");
check(assessPost({ body, postsToday: 0, finishedRun: true }) === null, "a finished run was refused");
check(assessPost({ body: "too short", postsToday: 0, finishedRun: true }) !== null, "a short post was accepted");

const top = sortPosts(SAMPLE_POSTS, "top");
check(top.map((p) => p.score).join(",") === "91,88,74,63", `top ${top.map((p) => p.score).join(",")}`);
const latest = sortPosts(SAMPLE_POSTS, "latest");
check(latest[0]?.handle === "arkadia" && latest[1]?.handle === "m.okafor", `latest ${latest.map((p) => p.handle).join(",")}`);

console.log(JSON.stringify({ ok: failures.length === 0, failures }));
process.exit(failures.length === 0 ? 0 : 1);
