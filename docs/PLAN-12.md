# PLAN-12 - CIC: Come into conclusions

Status: PROPOSED, awaiting approval. No application code written.
Audit date: 28 November 2026, Europe/Berlin.
Sources: the community mandate in the 28 November 2026 request, and `The Debrief - Community.pdf` (iCloud). That PDF is a scanned image with no text layer, so this plan follows the written mandate. The PDF was not copied into the repository.

The product name is **CIC**. The letters stand for Come Into Conclusions. "Community" describes the place. It is not part of the mark. The literal four-word line "Come into conclusion's community" would spell CICC, which is harder to say and reads like a ticker. The interface, the URL and this plan use CIC. If you want the four letters instead, say so before phase 1. Nothing else is built until this plan is approved, and each phase stops for review.

This plan sits on [PLAN-07.md](./PLAN-07.md) and [PLAN-09.md](./PLAN-09.md). A CIC rule never weakens a prompt 07 security rule. Where continuity and a security rule disagree, the security rule wins and the conflict is written in section 8.

## 1. Audit

Measured against the tree on 28 November 2026. The November roadmap described an earlier tree. The rows below are the tree CIC would be built on.

| Area | Finding |
| --- | --- |
| Accounts | Present. `users`, sessions, email verification, passkeys, TOTP, recovery codes, step-up, audit log, rate limits, export jobs, deletion jobs. Migration `src/server/dal/migrations/0001_identity.sql`. Access only through `src/server/dal/`. |
| Public name | `users.display_name` is the name typed at registration. There is no separate handle, and no opt-in for a public name. A board that showed `display_name` would publish the registration name. |
| Roles | None. No moderator, no admin, no institution, no workspace. Prompt 09 section 5.2 organisations are still deferred (roadmap D6). |
| Runs | Browser only. `src/lib/runs/store.ts` stores `bastion.runs.v1` in `localStorage`: scenario, seed, day, finished. The server has never seen a run. A finished flag in the browser is not evidence. |
| Score | Computed in the browser by `scorecard` in `src/lib/preparedness/briefing.ts`. Nothing is signed. |
| Replay | `snapshotAt` in `src/lib/preparedness/world-state.ts` is deterministic for a fixed scenario object. Transmission (`beta`) is frozen from the policy on the object the first time that object is integrated. A lever moved on day 9 does not replay as a day-9 change. `Math.random` remains in `city-engine.ts` and `street-crowd.ts`. Those calls are outside the scorecard. They must stay outside the signed card. |
| Difficulty | Scenarios already carry `easy` is not in the set. The set is `medium`, `hard`, `expert` (`src/lib/scenarios/meta.ts`). The Results filter uses that field. |
| Mail | Outbox, HTML activation mail, optional SMTP or Resend. Usable for the 7-day notice. |
| Privacy copy | Four short paragraphs in `src/lib/gate/topics.ts`. They do not mention CIC, a monthly deletion, an export of posts, or a surviving summary. |
| Terms | Three short paragraphs. No community rules, no notice-and-action, no statement of reasons. |
| Search, cache, jobs | No community index and no community cache. No scheduler. Account export and deletion run when an account route is hit (`runExportJobs`), not on a clock. |
| Crypto | `src/server/crypto.ts` uses Node `crypto` (HMAC, SHA-256, AES-256-GCM). CIC signatures use that module. No new primitive. |
| Hosting | Unchanged from PLAN-07 constraint C1: residency is a legal judgement this plan does not certify. |

Consequence: CIC does not add a comment box to the console. It adds the first server-owned run, because a card the server did not recompute can be faked.

## 2. What the board is

CIC is a professional forum with a monthly life. It is not a social network.

- One featured scenario and one fixed seed per calendar month, in Europe/Berlin. Example shape: "Lombardy 2020, seed 7F3A". Announced when the month opens. Everyone who posts that month played that seed, so the scores compare.
- Two boards for the open month.
  - **Results.** Run cards only. Sorted by score. Filters for difficulty and institution. No free text.
  - **Conclusions.** A thread attached to one run card. The only body is the three required fields: "What I decided", "What happened", "What I would change". Each field is 80 to 1,500 characters.
- Header line: "Board resets in 12 days", counted to 00:00 Europe/Berlin on the 1st.
- "Run this seed" opens the console on the month's scenario and seed.
- On a phone, CIC is a tab in the bottom bar. Posting starts on the after-action screen as "Share this run".
- A new account completes one server-finished scenario before a post, and three before a comment. Limits: 3 posts and 20 comments a day. Links and images only after the reputation threshold in section 5.

## 3. Architecture

```
Browser
  console            lever changes posted as they happen, after the run was opened
  after-action       "Share this run" sends no numbers, only the run id
  /conclusions       Results and Conclusions, countdown, filters
  drafts             the three fields, local mirror plus user_state (PLAN-09)

App Router, dynamic, behind the existing session check
  /conclusions
  /api/conclusions/* schema-validated, CSRF on every change

src/server/  (server-only, same rules as PLAN-07)
  dal/conclusions/     the only code that reads or writes CIC tables
  runs/replay.ts       pure replay of a policy schedule through the preparedness model
  runs/card.ts         canonical JSON and HMAC signature
  conclusions/cycle.ts month boundary in Europe/Berlin
  conclusions/moderate.ts  pre-publication check, then the human queue
  jobs/                month open, closing notice, deletion, backup age-out record

PostgreSQL
  primary tables, a search table, a cache table
  the deletion test asserts all three are empty for the closed month
```

Rules, in addition to PLAN-07:

1. **The browser never supplies a score.** "Share this run" sends the run id. The server loads the append-only decision log, replays it, and signs the card. A client that edits a stored number fails verification because the signature is over the server's canonical bytes.
2. **A run is opened by the server.** The month seed is the only seed that can be posted that month. The server records scenario id, scenario version, seed, and the opening time. Lever changes append. Past events are not edited.
3. **Replay is a pure function.** It takes the scenario version and a day-indexed policy schedule. It does not read `Math.random`, the hologram, or the live integrator cache. `beta` is recomputed when the schedule changes, which the current `snapshotAt` path does not do. That function lives next to the preparedness model and is imported by the server. Rendering does not import CIC.
4. **Nothing is public until the check finishes.** The row is written as `held`. Readers of the boards query `published` only. A crash mid-check leaves the row held, never public.
5. **Hard-block class.** Practical instructions for creating, enhancing, or spreading a pathogen, or for causing harm, are never published and are never decided by automation. They go to the human queue and the audit log. The committed tests name the class. They do not contain a procedure. See section 9.
6. **Deletion is a job with three stores.** Primary rows, the search table, and the cache table are deleted in one transaction. A following check reads all three. Backups are a separate clock, section 6.
7. **Identity stays out of the card.** The card carries a handle, never the registration name, never an email. Institution is the workspace's public name, and only when that workspace has allowed public posting.

Proposed decisions, recorded as ADRs in phase 1 after the ones in PLAN-07 and PLAN-09:

| ADR | Decision | Proposal |
| --- | --- | --- |
| 022 | Run authority | Server-opened run, append-only schedule, replay, HMAC over canonical JSON with `BX_HMAC_KEY` and a key id |
| 023 | Month clock | `Europe/Berlin`, tested with a fixed clock. The job is idempotent per month |
| 024 | Public name | New `handle`, unique, chosen by the user, separate from `display_name` |
| 025 | Pre-publication | Rules first. No model that returns free text. Outcomes: publish, publish with label, hold, block |
| 026 | Stores to delete | Three tables in PostgreSQL, not an external search vendor, so the deletion test can see them |

## 4. Data model

New tables. No existing account table is altered except a nullable handle column, or a `handles` table if that keeps `users` free of public-profile fields. Proposal: a `handles` table, so the registration name stays where PLAN-07 put it.

| Table | Purpose | Notes |
| --- | --- | --- |
| `handles` | user, handle, created | Unique, 3 to 24 characters, letters and digits. Not the registration name |
| `workspaces` | id, name, public_results | Phase 5. `public_results` defaults to false. Admin membership required to turn it on |
| `workspace_members` | workspace, user, role | `member` or `admin` |
| `months` | year, month, scenario id, scenario version, seed, opens_at, closes_at, purge_at | One row per month. Seed is the featured seed |
| `runs` | id, user, month, scenario, version, seed, opened_at, finished_at, workspace_id nullable | Unique on user and month for the featured seed. A second run does not create a second card |
| `run_events` | run, seq, day, policy json, server time | Append-only. No update |
| `run_cards` | run, canonical json, signature, key id, score, difficulty, objectives, duration | Rebuilt only by the server. Signature checked on every read |
| `posts` | id, run card, author, state, label, month | Results have no body. A Conclusions post points at the same card |
| `post_fields` | post, field, text | `decided`, `happened`, `change`. Length checked in the database and in the schema |
| `comments` | post, author, state, text | 40 to 800 characters. See decision D4 |
| `useful` | user, post, created | One per user per post. No downvotes. No count stored on the author |
| `reputation` | user, points, updated | Derived, rebuilt by a tested function, not edited by hand |
| `reports` | reporter, target, reason, created | Three distinct reporters at or above the report threshold hide the target |
| `moderation_items` | target, severity, state, assignee | Queue. Hidden and blocked rows live here until a human decides |
| `moderation_decisions` | item, moderator, template, outcome, reason, appeal_of | Append-only. An appeal row must have a different moderator |
| `summaries` | month, participants, score histogram, top three | The only row that survives purge. Top three include a handle only when `summary_opt_in` is set |
| `board_search` | month, target, document | The index the purge must empty |
| `board_cache` | month, key, payload, expires | The cache the purge must empty |
| `summary_opt_in` | user, opted_in_at | Off until the user turns it on |

`posts.state` is `held`, `published`, `labelled`, `hidden`, `blocked`, `removed`. Board queries accept `published` and `labelled` only.

Retention columns follow section 6. Account audit events stay on the PLAN-07 clock (12 months, then pseudonymised). CIC content does not.

## 5. Quality bar

| Gate | Rule |
| --- | --- |
| Run | The run id exists, belongs to the caller, is finished, and matches the open month's scenario and seed. Otherwise the API returns 403 and the after-action screen does not offer a share that will succeed. The button can show, and the server still refuses |
| Numbers | The client does not post a score. The stored card is the replay output. A test flips one byte and expects the signature check to fail |
| Shape | Three fields, 80 to 1,500 characters each, trimmed. A field of 79 fails. A field of 1,501 fails. Results accepts no body |
| New account | Posting requires 1 server-finished run. Commenting requires 3. The localStorage finished flag does not count |
| Rate | 3 posts and 20 comments per user per calendar day in Europe/Berlin, on top of the existing rate-limit table. Keys are HMACed, as in `src/server/abuse/rate-limit.ts` |
| Links and images | Allowed only when reputation is at least 3. Before that, a URL or an image is a validation error, not a stripped silent publish |
| Reputation | +1 for a finished featured run, +1 when another user marks the post Useful, +1 when a report the user filed is accepted. -5 when the user's own post or comment is removed. Useful is a mark on a post. The interface shows no tally on a person |
| Topic | The check looks for a relation to the month's scenario, the response, or the decisions. Off-topic is not given a public side room. It is held or removed, with the reason shown to the author |
| Institution | A workspace run is absent from public queries unless `public_results` is true. The institution filter lists public workspace names only |

Comments are not in the three-field template. A floor of 40 characters stops a one-word comment from being the way low-effort text gets in. That floor is decision D4.

## 6. Month cycle and deletion

Clock: Europe/Berlin. All boundaries are tested with an injected clock, not the machine clock.

| Moment | What happens |
| --- | --- |
| 1st, 00:00 | The new month opens: one scenario, one seed. The previous month becomes read-only. Closing week starts. Authors of that month are mailed that their posts will be deleted in 7 days, with a link to export |
| During the 7 days | No new posts, comments, or votes on the closing month. Export still works for the author. The new month is the only writable board |
| 8th, 00:00 | Purge. Posts, comments, votes, reports, attachments, search rows, and cache rows for that month are deleted in one transaction. Cards and run events for that month go with them. The anonymous `summaries` row is written first, inside the same transaction, then the content goes |
| Backups | Primary is already gone. Backup copies age out 30 days after the purge. That 30 days is the backup retention window, not a second public board. The privacy policy states both clocks |

The live content window is the calendar month plus 7 days. The 30-day figure in the mandate is the backup age-out after primary deletion, and it is the retention period named in the privacy policy for those copies. It is not a promise that a post stays readable for 30 days.

What survives in `summaries`: participant count, the score distribution, and the top three scores. A handle is stored on a top-three entry only if that user had opted in before purge. Everyone else contributes a score and no name.

Export before deletion uses the existing export job shape: step-up, one request, a single-use link, JSON plus a PDF. The PDF is produced by a maintained library chosen in phase 5 against the dependency gate. It is not hand-built. Until that library is chosen, phase 5 does not claim a PDF.

Account deletion (PLAN-07, 14-day grace) also removes that user's CIC rows from the open month and strips their handle from any summary that has not been purged yet. A purged summary that already omitted them has nothing to change.

## 7. Moderation

The check runs before visibility, on every post and every comment.

| Class | Automated outcome |
| --- | --- |
| Spam, harassment, hate, someone else's personal data, off-topic, health misinformation | publish, publish with label, hold, or block, each with a reason code the author can read |
| Practical instructions for creating, enhancing, or spreading a pathogen, or for causing harm | No automated publish and no automated appeal. State becomes `blocked`, the item enters the human queue at the highest severity, and the audit log records the class. The author sees that it was blocked and why, in one sentence that does not repeat a procedure |

Community reports carry a reason. Three reports from three users, each with reputation at least 1, and none of them the author, set the item to `hidden` until a human decides. The item leaves the public query at that moment.

The human queue is ordered by severity, then age. Decisions use templates: allow, label, remove, reject report. Every decision writes `moderation_decisions` and an account audit event. The statement of reasons is the template text plus the specific sentence stored on the decision. It is shown to the author and kept for the transparency record.

Appeals: the author may appeal a removal once. The appeal is a new queue item. The moderator who decided the removal cannot decide the appeal. The schema enforces the difference. The clock is 72 hours from the appeal, measured by a test with an injected clock. A missed clock is a visible overdue row, not a silent publish.

Moderation actions require step-up, the same 5-minute window as PLAN-07. The first moderators are the user ids in `BX_MODERATOR_IDS`. There is no public "become a moderator" path. Who is on that list is decision D3.

Health misinformation, for this product, means a claim that the exercise is medical advice or a real forecast, or a correction of the scenario that states a real-world treatment instruction. Discussion of the abstract levers (distancing, schools, travel, campaign rate) is on-topic and is not this class. The wargame has to be discussable.

## 8. Prompt 07 and prompt 09, applied

Kept from prompt 07:

- DAL is the only writer. Route handlers parse a schema and call it.
- CSRF on every change. Session cookie unchanged.
- Rate-limit keys are HMACed. No raw email or IP in the CIC tables.
- Append-only audit for openings, publishes, blocks, reports, decisions, appeals, exports, purges.
- Export links are single-use and expire, and requesting one needs step-up.
- No hand-written signature scheme. HMAC from `src/server/crypto.ts`.
- CIC pages do not import MapLibre. The console does not import the board UI.
- Enumeration: a missing run and a run owned by someone else return the same 404.

Kept from prompt 09:

- The three fields draft into `user_state` every 2 seconds. Credential fields stay unregisterable.
- Create uses an idempotency key.
- The last route can be `/conclusions`.

Conflicts:

| # | Continuity | Security or mandate | Resolution |
| --- | --- | --- | --- |
| C1 | Optimistic UI | A post must not be public before the check | The composer shows "Held" until the server returns publish or a reason. It never inserts a public row on the client |
| C2 | 10-second undo | A purge is permanent. A block must not flicker public | Undo applies to an unsent draft only. It does not restore a blocked, removed, or purged item |
| C3 | Remember the run locally | The local run is not evidence | The console opens a server run at start. `localStorage` may cache the id. The card is loaded from the server |

## 9. Legal record

Phase 5 writes `docs/legal/DSA.md` and updates the privacy policy and the terms. This section is the engineering scope of that record. It is not a legal opinion. A lawyer confirms it before a public launch (decision D8).

The DSA record will list, for each relevant duty, one of: implemented, not applicable, or needs counsel. It will not mark a duty "not applicable" without the reason and the company fact it depends on.

Duties the build has to be able to meet:

- Notice-and-action for illegal content: the report form, a path that does not require an account for a notice of illegal content, and a human decision.
- A statement of reasons for every removal, including the appeal path and the 72-hour internal complaint.
- Terms of use and community rules that match the gates in section 5.
- A transparency note whose size follows the company's actual size. That size is not in the repository. Decision D9. Until you state it, the record treats Bastion as below the thresholds for the extra duties on very large platforms, and it says that this is an assumption, not a finding.

GDPR, as the build will implement it:

- Data minimisation: handle, card, three fields, comments. No address book, no contact graph, no public registration name.
- The retention clocks in section 6 are the ones the privacy policy will state.
- Export of the user's own posts before purge, and the existing account export gains a CIC section.
- Institution runs stay off the public boards unless a workspace admin enables `public_results`.

Open legal questions, left open on purpose:

| # | Question |
| --- | --- |
| Q1 | Who is the controller, and what address and contact go on the notice? |
| Q2 | Is there a data protection officer? |
| Q3 | Company size and country of establishment, for which DSA duties apply |
| Q4 | Minimum age. The mandate names students and does not give an age. This plan does not invent one |
| Q5 | Whether a workspace admin's act of making results public needs a recorded basis beyond the admin control |
| Q6 | Backup location, given PLAN-07 constraint C1 |

## 10. Interface

The visual language already on the command dashboard: 4 px corners, hairline borders, sentence case, dense type, no badges shouting counts. CIC does not introduce a new theme.

- A run card shows the score, the objectives met, a sparkline of the decision schedule, the seed, and "Run this seed".
- The countdown sits in the header.
- Results have no composer. Conclusions open from a card.
- "Share this run" is on the after-action screen and is absent when the run is not the month's seed or is not finished.
- The phone layout adds one tab, CIC, to the bottom bar. It does not add a feed, a profile grid, or a follower count.
- Empty, held, blocked, closing week, and purged are each a state with a sentence, not a blank page.

## 11. Test strategy

No phase is reported complete with a failing or skipped test. A check that did not run is reported as not run.

| Acceptance | How it is proved |
| --- | --- |
| No post without a finished server run | API test and a browser test from the after-action screen |
| Edited numbers fail verification | Flip one field in the stored canonical JSON, expect the signature check to fail. Replay a known schedule and expect a known score |
| Purge removes everything | A fixture month is purged. Queries on the primary tables, `board_search`, and `board_cache` return no row for that month. The summary row remains, without a handle that had not opted in |
| Every block has a reason | The author response includes a reason code. A block with an empty reason fails the test |
| Appeal by a different moderator | The same moderator id on an appeal is rejected by the database and by the service |
| Harm class | Fixtures name the class and use inert tokens, not procedures. Each token is blocked, queued, and absent from the public query. The suite asserts 100 percent of those tokens. It does not store operational instructions |
| Other classes | A small labelled set for spam, harassment, personal data, off-topic, and on-topic lever discussion. On-topic lever discussion must publish. The phase report gives the hit rate on that set and does not call it a field accuracy |
| Load | 10,000 concurrent readers and 200 posts per minute. The harness is in the repository. The number is whatever the run measured, on the stated machine. A laptop run that does not reach 10,000 is reported as not met, not scaled into a pass |
| Clock | Month open, notice, and purge are run against a fixed Europe/Berlin calendar, including a date that crosses summer time |
| Regression | PLAN-07 and PLAN-09 negative tests still pass. A CIC change may not loosen them |

The harm-class fixtures are tokens the classifier is required to treat as the hard class, plus category labels. Writing real procedures into the repository would put the thing the board exists to refuse into the source tree. The accuracy number in the phase report is the token hit rate.

## 12. Risks

| # | Risk | What the plan does |
| --- | --- | --- |
| R1 | A client invents a score | The server replays. The client has no score field |
| R2 | A client invents a flattering decision log | Events append only while the run is open, in order, with the server's clock. A log posted in one request at the end is rejected |
| R3 | Today's integrator ignores mid-run lever changes | Phase 1 adds a pure replay. The hologram random path is not part of the card |
| R4 | Two scores for one run, console versus card | The card is the replay. The after-action screen shows the card once the server has finished it. If they ever differ, the card is the one that can be shared, and the difference is a bug |
| R5 | Purge missed a store | One transaction, three tables, one test. An external cache we cannot query is not added |
| R6 | Backups keep content after the policy says it is gone | 30-day age-out is documented and is a restore test: a backup older than the window is not the copy a restore uses |
| R7 | The harm rule swallows ordinary scenario talk | On-topic fixtures must publish. A failure of that fixture blocks the phase |
| R8 | Over-claiming a classifier | Rules and a human queue. No accuracy claim beyond the fixture set |
| R9 | No moderators on day one | `BX_MODERATOR_IDS`. An empty list means the queue exists and nothing is published out of `held` for the hard class, and ordinary holds wait |
| R10 | Institutions do not exist yet | Phase 5 adds the smallest workspace tables. Public stays off. This is not the prompt 09 organisation register |
| R11 | Load target needs a staging host | The harness ships in phase 6. Meeting 10,000 is a measured result, and it may be "not met" |
| R12 | Legal questions Q1 to Q6 | The record lists them. Public launch waits on D8 |
| R13 | The PDF had no text layer | This plan follows the written mandate. If the scan says something the mandate does not, the scan wins only after you point at it |

## 13. Phases and estimates

Working days for one engineer, excluding review. Each phase ends in a report: what works, what is stubbed, tests, fixture hit rate, open legal questions, risks. The next phase does not start until you accept the report.

| Phase | Delivered | Estimate |
| --- | --- | --- |
| 1 | Migration, handle, server runs, append-only events, pure replay, signed card, month row, notice and purge jobs, deletion test against the three stores. No public pages beyond a closed stub | 5 to 6 |
| 2 | Results and Conclusions, the three fields, "Share this run", "Run this seed", countdown, difficulty filter. Institution filter hidden until phase 5 | 4 to 5 |
| 3 | Finished-run gates, daily limits, reputation, Useful, link and image gate | 3 to 4 |
| 4 | Pre-publication check, reports, hide-on-three, human queue, templates, appeals, audit. Fixture hit rate in the report | 6 to 8 |
| 5 | `docs/legal/DSA.md`, privacy policy, terms, community rules, export JSON and PDF, workspace privacy, surviving summary | 4 to 6 |
| 6 | Visual pass, phone tab, load harness and a real run, the full acceptance list in section 11 | 5 to 7 |

Total: 27 to 36 working days.

Phase 1 does not publish a board. Phase 4 does not publish the hard class under any fixture. Phase 5 does not assert that a lawyer has signed the DSA note.

## 14. Decisions needed before phase 1

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | Approve this plan | Approve, or mark the rows to change. No code until then |
| D2 | The name | CIC, Come Into Conclusions. Say if you want CICC instead |
| D3 | First moderators | You name the accounts. I will not put a personal address in the repository. The list is `BX_MODERATOR_IDS` |
| D4 | Comment length | 40 to 800 characters |
| D5 | Reputation for links and images | 3 |
| D6 | Workspaces | Build the small tables in phase 5. Do not build the full organisation register |
| D7 | Where the 10,000-reader run happens | Staging, when it exists. A local run is reported separately and cannot pass that row by itself |
| D8 | Lawyer | You commission the review of `docs/legal/DSA.md` before a public launch |
| D9 | Company size and establishment | You tell me. Until then the DSA note marks the assumption in section 9 |
| D10 | Who picks the month's scenario | An operator row in `months`, written by a moderator. If a month has no row, the job does not invent a public topic. It opens no board |
