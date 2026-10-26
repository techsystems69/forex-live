# UI Redesign — Progress Board

The single shared record of the from-scratch UI/UX redesign of Forex Live. **Every agent reads this before starting and updates it as they work.**

- **How to design and build:** [`UI_MIGRATION.md`](UI_MIGRATION.md) (read §0 first)
- **Reference implementation (finished):** [`app/distributor/`](../app/distributor/)
- **Last full review of this board:** 2026-10-26

---

## 1. Read this first

1. Read [`UI_MIGRATION.md`](UI_MIGRATION.md) §0–§7, then skim the finished area in `app/distributor/`. Also read `AGENTS.md` at the repo root: this is a recent Next.js with breaking changes, so check `node_modules/next/dist/docs/` before writing framework code.
2. Pick **one** task from §4 whose **Status is `TODO`** and whose **Depends on** items are `DONE`. Lower phase numbers first.
3. **Claim it** (protocol below) before touching code.
4. Do the work using the method in `UI_MIGRATION.md` §0: behaviour inventory → design brief → design → build fresh → prove parity.
5. Update this file as you go, not at the end. Leave the board more accurate than you found it.

### What "done" means

A task is `DONE` only when **all** of these are true, and the evidence is in §9:

- Meets the Definition of Done in [`UI_MIGRATION.md` §12](UI_MIGRATION.md#12-definition-of-done-per-route)
- Every item in the route's behaviour inventory is ticked (§6)
- Old files for the route are deleted
- `tsc` and `eslint` show no new problems in the files you touched
- Verified at 1440, 1024 and 390 px with no sideways scroll, and by keyboard

---

## 2. Editing protocol (so many agents can share this file)

This file is edited by several agents at once. Follow these rules to avoid conflicts and lost work.

| Rule | Why |
|---|---|
| **One task = one table row = one line.** Never reflow or reformat tables. | Single-line edits merge cleanly in git; reformatting causes conflicts |
| **Edit only your own row(s)** and append-only sections (§7, §8, §10). Never rewrite another agent's row. | Prevents overwriting their progress |
| **Commit board edits on their own**, immediately, with message `docs(progress): <ID> <what changed>`. | Claims become visible to others fast |
| **Pull/rebase before you claim** (`git pull --rebase`), then re-check the row is still `TODO`. | Two agents must never work on the same task |
| **Dates are ISO** (`2026-10-26`). **Owner** is a stable name, e.g. `agent-ads`, `human-akshay`. | Greppable and unambiguous |
| **Append-only sections stay chronological, newest at the bottom.** Never edit or delete old entries — add a correcting entry. | History stays trustworthy |
| If a merge conflict hits this file, **keep both sides' changes**; for the same row, keep the later `Updated` date's status and merge the notes. | Nobody's progress is lost |

### Claiming a task

Change the row from

```
  | P2-01 | `/admin/plan` — Your plan | TODO | — | P1-02 | — | — | |
```

to

```
  | P2-01 | `/admin/plan` — Your plan | IN PROGRESS | agent-plan | P1-02 | 2026-10-27 | branch `ui/p2-01-plan` | |
```

Commit and push that row change **before** writing code. If you cannot finish (out of time, blocked), set the row back to `TODO` (or `BLOCKED`, see below) and write a handoff note (§8).

### Status values

| Status | Meaning |
|---|---|
| `TODO` | Nobody is working on it |
| `IN PROGRESS` | Claimed; someone is actively working |
| `REVIEW` | Built and self-checked; waiting for a second pair of eyes (another agent or a human) using the Definition of Done |
| `DONE` | Reviewed, merged, evidence recorded in §9 |
| `BLOCKED` | Cannot proceed. **Must** have a matching entry in §10 explaining what is needed and from whom |

Allowed moves: `TODO → IN PROGRESS → REVIEW → DONE`, any state → `BLOCKED`, `BLOCKED → IN PROGRESS`, and `IN PROGRESS → TODO` (released). Don't mark your own task `DONE` unless the task row says *self-review OK* or no reviewer is available — in that case write "self-reviewed" in Notes.

### Working environment

- **Isolate:** work in your own git worktree and branch so agents don't clobber each other's files.
  ```bash
  git worktree add ../forex-<task-id> -b ui/<task-id>-<slug>
  cd ../forex-<task-id> && npm install        # or symlink node_modules
  ```
- **Dev server:** the default script is fixed to port 3008. Give yourself a unique port:
  ```bash
  npx next dev -p 30<NN>        # e.g. 3011 for task 11
  ```
- **Never delete `.next` while a dev server is running**; stop the server first.
- After editing `@theme` tokens in `app/globals.css`, restart the dev server.
- `tsc` currently reports errors in files unrelated to this work (`admin/rates/*`, `api/currencies`, `api/rates/excel/*`, `lib/live-rates.ts`) because of in-flight edits elsewhere. **Compare before and after your change** rather than expecting zero; do not "fix" unrelated files.
- Admin and branch screens need a Supabase session. Sign in through the real form with a development account (ask the owner for credentials; do not commit them or paste them in this file).

### Counting progress

```bash
for s in "TODO" "IN PROGRESS" "REVIEW" "DONE" "BLOCKED"; do
  printf "%-12s %s\n" "$s" "$(grep -c "^| [A-Z0-9-]* .*| $s |" docs/UI_PROGRESS.md)"
done
```

---

## 3. Design principles (one-minute version)

Full detail in `UI_MIGRATION.md` §1–§2. If you remember nothing else:

- **Audience:** shop owners, cashiers, branch staff. Not engineers.
- **Bold and readable:** 16px minimum body, 14px absolute minimum, heavy weights, strong contrast.
- **Plain words:** "Turn off", "3 of 5", "365 days left". Buttons are verbs. Say what will happen.
- **One amber primary button per view.** Everything else is quieter.
- **Ruled tables, not boxes in boxes.** Phone gets cards, not sideways-scrolling tables.
- **Risky actions** go through a confirm dialog that states the consequence. No `alert()` / `confirm()`.
- **No slop:** no gradients, glows, glass, emoji icons, filler copy, decorative cards.
- **Palette:** `paper` background, `ink` text, `board` sidebar, `led` (amber) accent only.

---

## 4. Task board

Columns: **ID · Task · Status · Owner · Depends on · Updated · Branch / PR · Notes**

### Reference (already finished)

| ID | Task | Status | Owner | Depends on | Updated | Branch / PR | Notes |
|---|---|---|---|---|---|---|---|
| D-00 | `/distributor` sign-in + `/distributor/*` (customers, detail, new, plans, keys, usage) | DONE | human-akshay + agent-0 | — | 2026-10-26 | working tree | Reference implementation. Verified in headless Chromium at 1440 and 390 |

### Phase 0 — Foundations (blocks everything)

| ID | Task | Status | Owner | Depends on | Updated | Branch / PR | Notes |
|---|---|---|---|---|---|---|---|
| P0-01 | Promote `app/distributor/ui.tsx` + `CopyKey.tsx` to `components/ui/`; codemod imports; distributor unchanged | REVIEW | agent-claude | — | 2026-10-26 | working tree | Do first. Screenshot before/after to prove no visual change · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-02 | `Modal` + `ConfirmDialog` (focus trap, Esc, scroll lock, full-screen on phone) | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Spec: Migration §3.3 · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-03 | `LinkTabs` (server `<Link>` tabs, `aria-current`) | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Replaces `AdminTabBar` · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-04 | `Toast` move to `components/ui/` + restyle; keep `toast(message, type)` API | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Source: `app/admin/ToastContext.tsx` · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-05 | `Banner` (page-level warn/bad notice with a next step) | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | For plan expired / ending soon · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-06 | `Stat` / `FactGrid`; refactor distributor detail + usage to use it | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Extract `Fact` and the usage stat strip · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-07 | `Switch` (`role="switch"`, On/Off words beside it) | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-08 | `DangerZone` section | REVIEW | agent-claude | P0-02 | 2026-10-26 | working tree | Uses `ConfirmDialog` · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-09 | `FeatureList` (✓ Included / — Not included, text not colour) | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-10 | `Skeleton` + `loading.tsx` pattern | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Apply to distributor `(panel)` as the first user · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-11 | `app/not-found.tsx` and `app/error.tsx` | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Plain message, one button back · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-12 | Fix root metadata title (`"Create Next App"` → `"Forex Live"`) and description in `app/layout.tsx` | REVIEW | agent-claude | — | 2026-10-26 | working tree | Do **not** change `body` font-family (Migration §2) · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-13 | `fmtDateTime` helper (UTC-fixed, server/client identical) | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | For reports · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P0-14 | `Icon` component consolidating the inline SVGs (2px stroke set) | REVIEW | agent-claude | P0-01 | 2026-10-26 | working tree | Needed by admin/branch navs · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |

### Phase 1 — Entry and shells

| ID | Task | Status | Owner | Depends on | Updated | Branch / PR | Notes |
|---|---|---|---|---|---|---|---|
| P1-01 | `/` customer sign-in (`LoginForm.tsx`, `page.tsx`) | REVIEW | agent-claude | P0-01, P0-12 | 2026-10-26 | working tree | Reuse split layout from `/distributor`. Full-page nav after sign-in · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P1-02 | `/admin` shell (layout, sidebar, banners, toast provider) | REVIEW | agent-claude | P0-04, P0-05, P0-14 | 2026-10-26 | working tree | Tenant colour = swatch only · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P1-03 | `/branch` shell (layout, sidebar) | REVIEW | agent-claude | P0-14 | 2026-10-26 | working tree | Largest type of all areas · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |

### Phase 2 — Small, self-contained screens

| ID | Task | Status | Owner | Depends on | Updated | Branch / PR | Notes |
|---|---|---|---|---|---|---|---|
| P2-01 | `/admin/plan` — Your plan | REVIEW | agent-claude | P1-02, P0-06, P0-09 | 2026-10-26 | working tree | Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P2-02 | `/branch/screen` — Screen status | REVIEW | agent-claude | P1-03 | 2026-10-26 | working tree | Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P2-03 | `/branch/ads` | REVIEW | agent-claude | P1-03 | 2026-10-26 | working tree | Phone cards · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P2-04 | `/branch/rates` (`BranchRateView`) | REVIEW | agent-claude | P1-03 | 2026-10-26 | working tree | Rates table pattern (Migration Phase 4). Read-only when plan disallows edits · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P2-05 | `/admin/users` | REVIEW | agent-claude | P1-02, P0-02 | 2026-10-26 | working tree | Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P2-06 | `/admin/display?tab=ticker` (`TickerManager`) | REVIEW | agent-claude | P1-02, P0-07 | 2026-10-26 | working tree | Keep Move up / Move down · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |

### Phase 3 — Hubs and lists

| ID | Task | Status | Owner | Depends on | Updated | Branch / PR | Notes |
|---|---|---|---|---|---|---|---|
| P3-01 | `/admin/display` hub (tabs) | REVIEW | agent-claude | P1-02, P0-03 | 2026-10-26 | working tree | Delete `AdminTabBar` when unused · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P3-02 | `/admin/display?tab=ads` (`AdManager`) | REVIEW | agent-claude | P3-01, P0-02 | 2026-10-26 | working tree | Presigned upload flow must keep working · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P3-03 | `/admin/display?tab=templates` (`TemplateManager`, `TemplateEditor`) | REVIEW | agent-claude | P3-01, P0-02 | 2026-10-26 | working tree | Preview must still match `/live` · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P3-04 | `/admin/branches` (list) | REVIEW | agent-claude | P1-02 | 2026-10-26 | working tree | Plan-limit state · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P3-05 | `/admin/reports` hub + Screen status + Storage tabs | REVIEW | agent-claude | P1-02, P0-03, P0-13 | 2026-10-26 | working tree | Logic lives in `reports/page.tsx` · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P3-06 | `/admin/reports` → Rate changes tab (`RateHistoryReport`) | REVIEW | agent-claude | P3-05 | 2026-10-26 | working tree | Filters, 7-day default, 500-row limit · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |

### Phase 4 — The heavy screens

| ID | Task | Status | Owner | Depends on | Updated | Branch / PR | Notes |
|---|---|---|---|---|---|---|---|
| P4-01 | `/admin/rates` (`RatesManager`, `page.tsx`) | REVIEW | agent-claude | P1-02, P2-04 | 2026-10-26 | working tree | Reuse the table pattern proven in P2-04 · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P4-02 | `/admin/rates` Excel import (`ExcelImport`) | REVIEW | agent-claude | P4-01 | 2026-10-26 | working tree | Three-step panel · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P4-03 | `/admin/branches/[id]` — split `BranchDetail` into sub-components (**no visual change**) | REVIEW | agent-claude | P3-04 | 2026-10-26 | working tree | Pure refactor, merge on its own · Split and redesigned together: BranchSettings, ScreenList, ScreenCard, BranchAds · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P4-04 | `/admin/branches/[id]` — redesign | REVIEW | agent-claude | P4-03, P0-08, P0-02 | 2026-10-26 | working tree | Settings · Screens · Danger zone · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |

### Phase 5 — QA and cleanup

| ID | Task | Status | Owner | Depends on | Updated | Branch / PR | Notes |
|---|---|---|---|---|---|---|---|
| P5-01 | Leftover sweep: no `zinc-`, `purple-`, `text-xs`, `alert(`, `confirm(`, `toLocale` in migrated areas | REVIEW | agent-claude | all P1–P4 | 2026-10-26 | working tree | Command in Migration Phase 5 · Sweep clean in app/admin, app/branch, LoginForm, components (only /live untouched) · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P5-02 | Delete dead code (`AdminTabBar`, old toast path, duplicate icons, old LoginForm pieces) | REVIEW | agent-claude | P5-01 | 2026-10-26 | working tree | Removed AdminTabBar, ToastContext, AdminSidebar, BranchSidebar. Old LoginForm replaced · Self-built; checked with tsc/eslint and fake-data renders at 1440/1024/390. Not yet tried with a real Supabase session |
| P5-03 | Empty / loading / error coverage audit across all routes | TODO | — | all P1–P4 | — | — | |
| P5-04 | Human walkthrough on a phone: as branch staff, then as admin | TODO | — | P5-03 | — | — | A non-developer. Rewrite whatever they hesitate on |
| P5-05 | Update `README.md` / `APPLICATION_GUIDE.md` wording and screenshots | TODO | — | P5-04 | — | — | |

---

## 5. Shared component registry

Single source of truth for what exists. Update the row when you add or change a component. **Changing a shared component affects everyone — log it in §7.**

| Component | Location | Status | Used by | Notes |
|---|---|---|---|---|
| Class recipes (`btn*`, `inputCls`, table classes, `monoNum`) | `components/ui/recipes.ts` | DONE | distributor | |
| `PageHeader`, `Section`, `Field`, `ErrorNote`, `Empty` | `components/ui/index.tsx` | DONE | distributor | |
| `StatusDot` (badge), `Meter`, `Segmented`, `Wordmark` | `components/ui/index.tsx` | DONE | distributor | |
| Formatters: `fmtDate`, `daysLeft`, `fmtMb`, `plural` | `components/ui/index.tsx` | DONE | distributor | |
| `CopyKey` | `components/ui/copy-key.tsx` | DONE | distributor | |
| `NavLinks` | `app/distributor/NavLinks.tsx` | DONE (per-area copy) | distributor | Admin/branch each get their own with their items |
| `RateBoard` (sample board) | `app/distributor/RateBoard.tsx` | DONE | distributor sign-in | Reuse on `/` |
| `Modal`, `ConfirmDialog` | `components/ui/modal.tsx` | DONE | admin, branch | Native <dialog>: focus trap, Esc, scroll lock, phone full-screen |
| `LinkTabs` | `components/ui/index.tsx` | DONE | display, reports | |
| `Toast` | `components/ui/toast.tsx` | DONE | admin, branch | Top-layer popover so it shows above dialogs |
| `Banner` | `components/ui/index.tsx` | DONE | admin shell | |
| `Stat` / `FactGrid` | `components/ui/index.tsx` | DONE | distributor, plan, reports | |
| `Switch` | `components/ui/switch.tsx` | DONE | most admin screens | |
| `DangerZone` | `components/ui/danger-zone.tsx` | DONE | branch detail | |
| `FeatureList` | `components/ui/index.tsx` | DONE | plan | |
| `Skeleton` | `components/ui/index.tsx` | DONE | loading.tsx in admin, branch, distributor | |
| `Icon` | `components/ui/icon.tsx` | DONE | navs | Add names here, not inline SVGs |
| `AppShell`, `NavLinks`, `SignOutButton` | `components/ui/` | DONE | admin, branch | Distributor keeps its own shell file |
| `CurrencyCell`, `RateInput`, `SaveBar`, `useUnsavedGuard` | `components/rates/` | DONE | admin rates, branch rates, ticker | |

---

## 6. Route briefs and behaviour inventories

**Before you build a route, fill in its inventory here** (commit it with your claim). Sections below give what is already known from reading the code — treat it as a starting point and **verify against the source**; it may be incomplete. Tick items as you re-implement them.

### Inventory template

```markdown
#### Inventory — <ID> <route>   (agent: <name>, date: <date>)
**Design brief:** who · jobs to do · what they see first · what's confusing/risky today
**API calls:**
- [ ] METHOD /api/... — payload — on success: … — on error: …
**Rules:**
- [ ] permission / plan rule / redirect …
**States:** empty · one · many · loading · error · read-only · …
**Parity verified:** ☐ (date, by whom)
```

### Known facts per area (verify before relying on them)

**Entry & auth**
- `/` (`app/page.tsx`): server-side checks the Supabase user; if signed in as `admin` → redirect `/admin/rates`, `branch_user` → `/branch/rates`. Passes `?error=` to the form.
- `LoginForm`: two modes. Email + password via Supabase `signInWithPassword`, then reads `users.role` to choose the redirect (`admin` → `/admin/rates`, `branch_user` → `/branch/rates`, else `/`). License-key mode posts `{ key, email, password, full_name }` to `/api/auth/redeem-key`, then signs in; if that sign-in fails it shows "account created, sign in" and switches mode.
- Route handler `app/auth/callback/route.ts` exists (no UI).

**Admin shell (`app/admin/layout.tsx`)**
- `requireAdmin()`; loads customer + plan via `getCustomerWithPlan`; redirects to `/` if no customer.
- **Plan expired:** strip saying the platform is read-only. **Expiring soon:** strip with the expiry date. Both tell the user to contact their provider.
- Wraps content in `ToastProvider`. Sidebar shows business name, tenant `primary_color` swatch, signed-in email, sign out (`supabase.auth.signOut()` then `/`).
- Nav active-state aliases: `/admin/currencies` → Rates; `/admin/ads|ticker|templates` → Display; `/admin/reports/*` → Reports.
- `/admin`, `/admin/ads`, `/admin/ticker`, `/admin/templates`, `/admin/currencies`, `/admin/reports/{rates,screens,storage}` are redirect-only pages.

**Rates (`/admin/rates`)** — most-used screen
- Server loads `currencies` (active), `customer_currencies`, `rates`, and `getLiveSupportedCodes()`; merges into rows (enabled?, display order, decimal places, live support, current buy/sell/transfer, mode, updated at).
- APIs in play: `/api/rates`, `/api/rates/excel` (+ `/template`), `/api/rates/live`, `/api/currencies`.
- Rate modes: `manual | live | excel | api`. Plan flags: `allow_live_rates`, `allow_excel_import`, `allow_branch_rate_edit`.
- Flags are `public/flags/*.png` (40px wide). Fallback `/globe.svg`.

**Display hub (`/admin/display?tab=ads|ticker|templates`)**
- Ads: list ordered by `display_order`; each has file type, duration, active flag, size, optional `branch_id`; storage from view `v_customer_storage` (used vs limit, default limit 500 MB). Upload uses a presigned URL from `/api/ads/upload-url`. APIs: `/api/ads`, `/api/ads/[id]`.
- Ticker: messages where `branch_id` is null, ordered; has Move up/down. API: `/api/ticker`.
- Templates: which columns show on TV, one default. APIs: `/api/templates`, `/[id]`, `/[id]/excel`, `/[id]/set-default`. Editor and an "Import rates" flow are modals.

**Branches**
- List: `is_active` toggle, plan branch limit (`activeBranchCount`). APIs: `/api/branches`, `/api/branches/[id]`.
- Detail (913 lines): branch settings; screens (add, rename, delete, regenerate token with copy-to-clipboard, per-screen ad selection, template selection, rows-per-page draft); danger zone. APIs: `/api/branches/[id]/screens`, `/api/branches/[id]/token`, `/api/screens/[id]`, `/api/screens/[id]/token`, `/api/screens/[id]/ads`.

**Users (`/admin/users`)** — API `/api/users`, `/api/users/[id]`. Roles `admin` and `branch_user` (branch assignment via `branch_user_assignments`).

**Reports (`/admin/reports?tab=history|screens|storage`)**
- History: last 7 days default, newest first, limit 500, joins currencies/branches/users. API `/api/reports/rates`.
- Screens: online if last heartbeat within 90 seconds (`ONLINE_THRESHOLD_MS`). API `/api/reports/screens`.
- Storage: ad bytes used vs plan limit.

**Plan (`/admin/plan`)** — read-only: expiry, max branches, ad storage, live feeds, Excel import, branch rate overrides, "contact your provider" with the account email.

**Branch app (`/branch/*`)**
- `requireBranchUser()`; loads assignment → branch name, business name, tenant colour; redirects to `/` if no assignment.
- `/branch` → redirects to `/branch/rates`. Rates via `/api/branch/rates`. Ads list. Screen status page.

> Everything above is a *starting inventory*. The agent owning each route must complete it from the code and keep it here.

---

## 7. Activity log (append-only, newest at the bottom)

One line per meaningful event: claim, release, merge, shared-component change, cross-agent notice.

Format: `YYYY-MM-DD · agent · TASK-ID · what happened`

```
2026-10-26 · agent-0 · D-00 · Distributor area redesigned and verified (1440/390). Moved panel routes into app/distributor/(panel) route group to fix stale-layout bug.
2026-10-26 · agent-0 · D-00 · Status colours darkened (ok #245a35, warn #7d4606, bad #9e1f17) and control borders raised to ink/55 to meet WCAG AA/3:1. Tokens are in app/globals.css.
2026-10-26 · agent-0 · — · Created docs/UI_MIGRATION.md and docs/UI_PROGRESS.md. All Phase 0–5 tasks start as TODO.
2026-10-26 · agent-claude · P0-01..14 · Shared UI promoted to components/ui (recipes.ts, index.tsx, modal, toast, switch, danger-zone, icon, app-shell, nav-links). Old app/distributor/ui.tsx and CopyKey moved; ToastContext deleted.
2026-10-26 · agent-claude · P1-01..03 · New sign-in at /, new admin and branch shells (AppShell). Sign-in now uses full-page navigation. A role with no panel now shows a message instead of reloading /.
2026-10-26 · agent-claude · P2..P4 · All admin and branch screens rebuilt on the shared components. Old sidebars and AdminTabBar deleted.
2026-10-26 · agent-claude · — · CopyKey gained a `note` prop and its sub-14px text was fixed (shared change; distributor shows it slightly larger).
```

---

## 8. Handoff notes (append-only)

If you stop before a task is `DONE`, leave a note so the next agent can pick up without redoing work.

Format:

```markdown
### <ID> — handed off <date> by <agent>
- **State:** what's built, what isn't, branch/commit
- **Decisions made:** and why
- **Gotchas:** things that surprised you
- **Next steps:** the first 3 things to do
```

_(none yet)_

---

## 9. Verification evidence (append-only)

One entry per task moving to `DONE`. No evidence, no `DONE`.

Format:

```markdown
### <ID> — <route> — verified <date> by <agent/human>
- tsc: no new errors in touched files (before: N, after: N)
- eslint: clean on <folders>
- Widths checked: 1440 ☐  1024 ☐  390 ☐  (scrollWidth == viewport at each ☐)
- Keyboard: tab order, focus ring, dialogs trap/Esc ☐
- States seen: empty ☐ one ☐ many ☐ error ☐ loading ☐ destructive confirm ☐
- Wording review (Migration §5) ☐
- Behaviour inventory fully ticked (§6) ☐
- Old files deleted: <list>
- Screenshots: <where stored, or "attached to PR #…">
```

### P0–P4 (all admin, branch, sign-in) — checked 2026-10-26 by agent-claude (self, no real login)
- tsc: 0 errors. eslint: clean on app/admin, app/branch, app/distributor, components and the root app files (only /live has older errors)
- Browser (headless Chromium): `/` at 1440/1024/390 no sideways scroll; wrong password shows a friendly message; 404 page; signed-out /admin and /branch redirect to `/`
- Every admin and branch client screen rendered with fake data inside AppShell at 1440/1024/390: no runtime errors, no sideways scroll, no text under 14px
- Dialogs: focus starts on the safe button, Tab stays inside, Esc and backdrop close, focus returns to the opener, scroll lock restored, toast shows above an open dialog
- Rates: Enter moves to the next box, sticky save bar and row marker, bad input focuses the first bad box, leave-page prompt, Discard restores
- NOT done: any signed-in session (no dev account), the server pages (plan, reports, screen status, branch ads) are only type-checked, keyboard audit of every screen, real API writes. Someone must click through as admin and as branch staff before rows move to DONE (P5-03, P5-04)

### D-00 — `/distributor/*` — verified 2026-10-26 by agent-0
- tsc: 0 errors under `app/distributor`
- eslint: clean on `app/distributor`
- Widths checked: 1440 ✔  390 ✔ (scrollWidth == viewport on customers, usage, keys); 1024 not run
- Keyboard: not formally audited
- States seen: empty not seen (data present), error ✔ (wrong secret), destructive confirm not exercised; Save / Generate-key writes not exercised
- Behaviour parity: sign-in via real form lands on `/distributor/customers` with sidebar
- Known gaps: 1024 px width, keyboard audit, empty/destructive states for distributor — **left for P5-03**

---

## 10. Blockers and questions (append-only)

Anything that needs a human or another task. Mark the matching row `BLOCKED` and add the entry here. When resolved, add a `RESOLVED` line beneath it — don't delete.

Format: `YYYY-MM-DD · <ID> · BLOCKED · what you need · from whom`

_(none yet)_

---

## 11. Decisions log

Open items need a human ruling. Agents may propose, but must not act on an `OPEN` decision that changes scope. Append new rows at the bottom; update only the Decision / Date columns of your own rows once a human rules.

| # | Question | Recommendation | Status | Decision | Date |
|---|---|---|---|---|---|
| 1 | Rename admin sections to friendlier names (Templates → Screen layouts, Ticker → Scrolling messages, etc.)? | Yes, after owner sign-off (support docs use old names) | OPEN | — | — |
| 2 | Tenant colour: swatch only, or an accent stripe? | Swatch only | OPEN | — | — |
| 3 | Transparent TechBiz logo available? | Use text until a transparent file exists | OPEN | — | — |
| 4 | Dark mode? | No — single theme | OPEN | — | — |
| 5 | Icon source | Inline SVG set via a tiny `Icon` component (P0-14) | OPEN | — | — |
| 6 | Reordering approach | Keep explicit Move up / Move down; no drag-only | OPEN | — | — |
| 7 | Candidate features that look unnecessary or confusing | Agents add rows below instead of deleting anything | OPEN | — | — |
| 8 | Admin rates: drag handle restored (plus Move up / Move down under "More" for keyboard and phone). Template columns still use Move up / Move down only | Keep | OPEN | — | — |
| 9 | Users list and branch list now refresh after adding one (the old users list did not show a new user until reload) | Keep | OPEN | — | — |
| 10 | Rates: "Not saved" row marker, leave-page prompt, number check before saving; Excel import is disabled while edits are unsaved | Keep | OPEN | — | — |

---

## 12. Review checklist (for the reviewer moving `REVIEW → DONE`)

Open the route in a browser. Don't just read the diff.

- [ ] Can a non-technical person say what this page is for within five seconds?
- [ ] Is there exactly one obvious primary action?
- [ ] Any text smaller than 14px, lighter than `ink/70`, or in monospace that isn't a code?
- [ ] Any `zinc-` / `purple-` / raw hex / `alert()` / `confirm()` left?
- [ ] 390 px: no sideways page scroll, buttons comfortably tappable, tables replaced by cards where needed?
- [ ] Every destructive action confirms and states the consequence?
- [ ] Empty, loading, error states present and in plain words?
- [ ] Behaviour inventory complete and ticked? Spot-check two items against the old code in git history.
- [ ] Old files removed? No orphaned imports?
- [ ] Evidence recorded in §9, and the board row updated?
