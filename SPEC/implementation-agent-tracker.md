# Collega Implementation Agent Tracker

## Purpose
Track what's true right now: current implementation status and what's next. **This file is kept short and current-only on purpose** — full narrative history (per-slice build write-ups, judgment calls, UI comp sign-off history, the original T001-T052 backlog) lives in `SPEC/archive/implementation-agent-tracker-archive.md` up to 2026-09-28, and that file is no longer added to; from 2026-09-28, finished rows, finished narratives and recorded reversals go to `SPEC/tracker-history.md`. Read this file for "what's true right now"; read those two for "how did we get here" or "what did slice X actually build."

## Ground-Truth Verification — read this before trusting anything below
Before making any status, planning, or scope claim about this project — in this session or any future one — re-read the Current Status section below AND run `git log --oneline -10` fresh in that same turn. Never answer from recollection, even within the same conversation. This file was split from a 291-line narrative log on 2026-08-10 specifically because an agent answered a planning question from stale in-context memory while ~2 weeks of real parallel-agent work had landed without that memory being refreshed. A large date jump, an unfamiliar recent commit, or "it's been a while since I checked" are signals to verify more, not less. See also `CLAUDE.md`'s "Ground-Truth Verification" section.

## Pre-Feature Triage Gate
- Before starting or resuming implementation, read `SPEC/Bug Triage.md`.
- Unresolved items in its `TODO` section take priority over new feature work. Do not start a new feature until those items are cleared unless the user explicitly approves an exception.
- After a fix is complete and focused validation passes, move the item out of `TODO` into `SPEC/archive/bug-triage-completed.md` with its completion date and verification note; do not retain it in both places.
- When an item is promoted into a canonical spec or a sprint plan, **delete it from the queue** — the spec or sprint file becomes its only home. Feature ideas live in `SPEC/ideas-inbox.md` and do not gate work.

## Current Status

Verified 2026-12-07 against `26e14a90` (tip of `dev`; `main` at `b8c11a4c`, released 2026-11-09).
Every earlier row moved verbatim to `SPEC/tracker-history/2026-12-07-rows-part-5.md` and `-part-6.md`;
read those for what each slice built. Bug Triage `TODO` is empty.

**Shipped since the last verification:** the cutover (released 2026-10-21), task backlog and sprint
planning (322–342), allowed idea types (318–321), Restricted boards and groups (348–355, with 356 QA
and creator access editing merged 2026-12-07), sign-in messages (357–369), usage analytics (364–367,
373), the `apps/public` marketing site, user and admin guides, and Item labels (decision 2026-11-09).
Also merged 2026-12-07: Add New Task on `/tasks` (343).

### Open work

| Area | Owed | Authority |
|---|---|---|
| **First-tenant blockers** | Email delivery (incl. mentions and notifications), self-service password reset, verify-by-email registration. Not specified; the email provider needs dependency approval. Lockout DoS stays a known risk. | `SPEC/decisions.md` 2026-12-07 |
| **Release close-out** (Sprint 13) | Owner: smoke 9.4–9.9 and the smoke-data decision (runbook step 10); confirm analytics events and View As in production. Runbook §4 says `COLLEGA_ALLOW_DEMO_SEED` unset; decision 2026-10-21 keeps it set: align the runbook. Then close Sprint 13. | `SPEC/50-cutover-runbook.md` |
| **Restricted boards** | Browser check of 356; `e2e/tests/restricted-board.spec.ts` not run since the merge; idea-scoped mention and assignee candidates (BAG 4e); the Access picker and head count read one page of users. | `SPEC/20-feature-board-access-and-groups.md` |
| **Usage analytics** | QA 368; browser check of the screen; privacy wording signed off before `COLLEGA_USAGE_TRACKING=on`; Org Admin totals view. | `SPEC/20-feature-analytics.md` Part 3 |
| **Outcomes** | Write UI (create, edit, delete, reorder, grouping); `outcomeId` on delivery cards. | `SPEC/contracts/outcomes.md` |
| **QA and browser debt** | QA for 283, 293, 301; confirm 297–300 QA landed; browser checks of quick-add rows, Backlog add drawer, task checkbox, Move-anyway lane picker; sign-in messages reload check; fresh golden replay. | part-5/6 rows |
| **Copy pass** (345) | Branch predates Item labels and conflicts in 18 files: redo on current `dev`. | `feature/345-copy-pass` |
| **Owner contract reviews** | "Proposed" sections in `contracts/sprints.md`, `ideas.md`, `delivery.md` (283, 298, Sprint 17). | `SPEC/decisions.md` 2026-10-22 |
| **MCP server** | Specified, not built; Auth0 plan, DNS, comps, privacy and terms first. | `SPEC/20-feature-mcp-server.md` |
| **Toolchain** | `fieldsets.integration` demo reset fails on a seeded database; demo-reset and seed-rerun tests race in parallel. | |

### Locked decisions (current only — reversals are deleted, not struck through)
- Outcome ↔ Issue cardinality = **single-parent**: an Issue sits under at most one Outcome (`Idea.OutcomeId`, nullable FK, `ON DELETE SET NULL`); no join table. Decided 2026-09-02 → `SPEC/decisions.md`.
- Site Admin org-content mutation = **View As act-as only** (Sprint 6, full act-as + dual attribution); no direct create/edit paths, no org dropdowns. Org + user admin stay direct as the bootstrap exception. → `20-feature-client-ui.md`.
- AI idea drafting: single platform-level key (per-org keys stay unbuilt), dedupe deferred to v2, `Anthropic` package approved. The system prompt is a Site-Admin-managed versioned setting. → `20-feature-ai-idea-assist.md`.
- AI assist UI = Direction **C "Draft Strip"** (`mockups/comp-c-review-11-ai-assist-c-draftstrip.html`), teal suggestion indicator, scope statement on its own Settings page, ghost-then-drop for refused turns. Canonical in `20-feature-ai-idea-assist.md` → "UI Decisions". The read-only strip is load-bearing: making it editable brings back a per-field suggested-vs-edited state machine v1 deliberately does not have.
- AI cost controls (user decisions, 2026-08-16): model **`claude-sonnet-5`** at **`low` effort**, **500,000 tokens per UTC day** as one **global** pool, degrade at the cap rather than error, usage tracked **per organization** so per-org keys (rule 30) can be metered without a backfill. The cap is a runaway stop, not a $50 guarantee — saturated daily it allows roughly $99/month, and the usage page is what makes real spend visible. → `20-feature-ai-idea-assist.md` rules 28a–28e.
- New page/flow UI is **comp-first**.
- **List endpoints need a total order.** The golden capture found four places where one was missing or was only total by generated id, which is stable inside a deployment but not between two seeded from the same data. Under paging an arbitrary tie-break does not merely reorder a page, it decides what is on it.
  - Tie-break on something stable and meaningful — email, not id, where the two differ.
  - **And assert the concrete order**: the InMemory provider makes "no duplicates across pages" pass with the tie-break removed, which is how one such test sat green and worthless (`tests/CLAUDE.md`).
- TypeScript conversion, decided 2026-09-03 → `SPEC/decisions.md`:
  - the .NET test suite is **discarded** (golden contract corpus plus per-slice Vitest, written by a QA agent);
  - deployment is **Vercel + Prisma Postgres**, so Nest runs serverless and keeps no in-process state;
  - net-new scope is **Wave G** — Loop, decision records, commitment strip, Triage Mode — with momentum, duplicate clustering and vote budget out. Wave G is revisited after cutover (2026-09-08), and F1 is not a gate (2026-09-11).
- Judgment calls resolved 2026-08-11, no code change needed: fixed-window lockout for MVP; `Status` name stays `nvarchar(100)`; status defaults final. → `sprints/archive/sprint-04-qa-review-debt.md`.

### Known open risks (recorded, deliberately unscheduled — do not read as "handled")

- **Corpus-scale prompt evaluation had no tool** (2026-09-13, slice F6, to 2026-09-30, slice 116: the TypeScript runner and its committed v1 baseline replace it; kept for the record, no longer open). `tools/Collega.AiPlayground` scored the AI-assist system prompt across nine cases with repeats, a spend ceiling and a cache guard; it was a .NET console application and was deleted with the stack. The corpus survived as `tools/prompt-eval/` and the interactive `tools/prompt-lab.html` still works, but nothing can now answer "is this prompt better than that one, across the corpus?" That matters because the scope gate it measured is a security control (`SPEC/20-feature-ai-idea-assist.md` rules 7-10, 25) and requirement 37c measured that a handful of interactive probes proves almost nothing. **Treat any prompt edit as unmeasured until a replacement runner exists.**
- **Account-lockout denial of service.** Five failed sign-ins lock an account for 15 minutes, and five is below any per-IP rate limit that lets real people sign in — so five anonymous requests deny sign-in to any user whose email is known, repeatably. Fixing it needs a per-IP failure counter, which needs state outliving a request: either a schema change (frozen at S0.2) or a shared store. **Schedule it with the Redis/Vercel KV work the rate limiter already needs** to be a real ceiling rather than a per-warm-instance speed bump — one dependency, two problems. Not fixed now; no production users yet, and the first real tenant is what changes that.
- **Registration is a cross-tenant account-enumeration oracle.** A valid invite code plus `201`-vs-`409` tells an anonymous caller whether any address has an account, in any organization, because `users.normalized_email` is globally unique. Hiding the status was tried on 2026-09-10 and reverted — it changed nothing, because the fork is the oracle. The real fix is asynchronous verify-by-email registration. The per-IP rate limit is the only bound today.

The last two — both on the anonymous auth surface, both confirmed against running code, and both in `SPEC/decisions.md` 2026-09-11 with the reasoning — are named here so a planning pass meets them.

### Out of sprint scope — leave intact
User-owned, landed on `dev`: the `e2e/` Playwright suite (`7a92dda`). The AI-brainstorm WIP that used to sit here shipped in Sprint 7 and is no longer out of scope.

## Notes For Next Agent
- Read `SPEC/95-next-sprints.md` for current sprint scope, not the archive's original backlog.
- Behavior authority is the numbered canonical specs — `SPEC/README.MD` indexes them; `SPEC/30-Contracts.md` is authoritative for endpoints and payloads. **`Specs Overview.md` is a derived summary, not an entrypoint to trust** — see its own header.
- **On the macOS machine only, this repo sits in iCloud-synced `~/Documents` and file contents get evicted.** It does not apply to the Windows checkout at `C:\code\Collega`, where none of the following has been observed — check which machine you are on before acting on it. A `dataless` file (check `stat -f '%Sf'`) reads as empty or times out, and shows as ` M` in `git status` without anyone having edited it. Currently ~21 files under `SPEC/`, 44 under `tests/`, 175 of 188 under `e2e/`; `src/` is clean. To restore one, `rm` the placeholder then `git show <ref>:<path> >` it — unlinking is instant, overwriting in place hangs for minutes. Avoid commands that walk the whole object store (`git fetch`, `git push`, `git worktree add`); they time out. A fast-forward you are not standing on is safest as `git update-ref` after `git merge-base --is-ancestor`.

## Maintenance Rule
This file answers **"what is true right now"** and nothing else. When updating it:

0. **Verify wave status by merge commit, never by memory or by this file's previous state.** This row
   has now gone stale twice, and the second time it under-reported by four Wave B partitions and all of
   Wave C — six merged slices that a reader would have rebuilt. Under-reporting is the dangerous
   direction. The check takes one command and settles it:

   ```bash
   git log --date=short --format='%h %ad %s' origin/dev | grep -iE 'Merge Wave'
   ```

   Cross-check against the tree rather than trusting the message — a merge commit says a branch landed,
   not that it did anything. `ls packages/application/src` and `ls packages/domain/src` show which
   feature areas exist; `find apps/api/src -name '*.controller.ts'` shows how much of Wave D is real;
   `apps/api/src/app.modules.generated.ts` lists every feature module the host has actually registered.


1. **Edit state in place; do not append history.** Change the table cell or decision line. Anything that reads "earlier the same day", "previously", or "was X, now Y" belongs in `SPEC/tracker-history.md`.
2. **Delete reversed decisions — never strike them through.** A struck-through decision leaves both the old and new readings in context, and that is how agents answer wrong. Record the reversal in `SPEC/tracker-history.md`; leave only the live decision here.
3. **Update the `Verified <date> against <commit>` line** whenever this section changes, and re-derive the state you are asserting rather than editing around it.
4. **Point, don't restate.** If detail lives in a sprint file, `Bug Triage.md`, or a canonical spec, link it in one clause instead of summarizing it here. Duplicated summaries go stale independently of their source, which produces exactly the contradictions this file exists to prevent.
5. **Budget: keep Current Status under ~450 words** (it was 427 at the 2026-08-11 compaction, down from ~1,300). It is re-read on every turn by the Ground-Truth Verification rule, so length here is paid continuously. Crossing the budget is the signal to move detail to `SPEC/tracker-history.md` — not to raise the budget.
6. **Finished items move to `SPEC/tracker-history.md`, verbatim.** When a row's work is merged and
   nothing on it is still open, move the row to the end of the table in the newest rows file under
   `SPEC/tracker-history/`; a finished narrative section moves under the "Narratives" heading of the
   newest narratives file. Each file stays at or under 40,000 bytes; that file's rotation rule says
   when to start the next. Only active and next work stays here. Rows moved on 2026-09-28 that still
   carry open work stay listed in the Current Status intro until they close.
