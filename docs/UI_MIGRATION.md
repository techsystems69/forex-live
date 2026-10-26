# UI/UX Migration Guide

How to **redesign every remaining route of Forex Live from scratch**, to the same standard of look, wording and behaviour as the redesigned **Distributor** area.

> **Companion file:** [`UI_PROGRESS.md`](UI_PROGRESS.md) is the live task board. Claim work there, record evidence there, and keep it current. This guide is the *how*; that file is the *where we are*.

**Reference implementation:** everything under [`app/distributor/`](../app/distributor/). When this document and that code disagree, the code wins — then fix the document.

| | |
|---|---|
| **Done** | `/distributor` (sign-in) and `/distributor/*` (customers, customer detail, new customer, plans, license keys, usage) |
| **To migrate** | `/` (customer sign-in), `/admin/*`, `/branch/*` |
| **Out of scope** | `/live` (the TV display), `/api/*`, `/auth/callback` — see [§9](#9-out-of-scope) |

---

## 0. Approach: redesign from scratch, not reskin

This is **not** a find-and-replace of colours onto the old screens. The old markup was written for developers working fast; the new screens are designed for shop staff. Every route is rebuilt from a blank file, starting from what the person is trying to do.

### The method (do this for every route, in order)

1. **Behaviour inventory (read the old code, copy nothing).** Open the old files and list, in the route's block in [`UI_PROGRESS.md`](UI_PROGRESS.md), every:
   - API call (method, URL, payload, what the UI does with success and each error),
   - permission or plan rule (e.g. `allow_excel_import`, plan branch limit, expired plan = read-only),
   - redirect and query-param behaviour,
   - piece of state a user can change, and every state a list can be in.

   This list is the **parity contract**. Nothing on it may be lost.
2. **Write a design brief** (3–6 lines, same place): who uses this screen, the 2–3 jobs they come to do, what they must see first, what is confusing or risky today.
3. **Design the screen from the jobs, not from the old layout.** Decide the information order, what is one click away and what is behind a confirm. Reorganise freely: merge screens, split screens, change section order, change how a flow proceeds, move controls. Prefer one obvious path over every option at once.
4. **Build fresh.** New files, new component boundaries, class names from the tokens only. Do not paste old JSX and edit it. Old files are deleted once parity is verified.
5. **Prove parity and quality** with the checks in [§11](#11-verifying-a-migrated-route) and [§12](#12-definition-of-done-per-route), and record the evidence in [`UI_PROGRESS.md`](UI_PROGRESS.md).

### What may change, and what may not

| May change (that's the point) | Must not change without an explicit decision |
|---|---|
| Layout, grouping, order of sections, navigation labels | API routes, request/response shapes, database schema |
| Wording, hints, confirmations, empty/error states | Auth, roles, permissions, plan limits, read-only-when-expired rules |
| Interaction flow (e.g. one long form → steps; inline edit → dialog) | URLs people may have bookmarked, and existing redirects |
| Component boundaries, file names, splitting giant components | What data is saved, and when |
| Whether two screens should be one | The `/live` TV output |

If a feature looks unnecessary or confusing, **do not delete it** — keep it, make it better, and add a line to the Decisions log in [`UI_PROGRESS.md`](UI_PROGRESS.md) so a human can rule on removing it.

### Rules for working in parallel

- Each agent works on **one route at a time** and claims it first (see the protocol in [`UI_PROGRESS.md`](UI_PROGRESS.md)).
- Phase 0 (shared components) blocks everything else. After that, routes within a phase are independent.
- Use a separate git worktree and dev-server port per agent — see [`UI_PROGRESS.md`](UI_PROGRESS.md#working-environment).
- **Never edit shared components in place to suit your route.** If a shared component can't do what you need, add an option to it in a small, separate change, log it, and tell the others in the Activity log. Components in `components/ui/` are shared contracts.

---

## 1. Who we design for

The people using this product are **shop owners, cashiers and branch staff at currency-exchange businesses**, not engineers. Many are not comfortable with software. The distributor panel is used by one operator who sells access.

Every decision below follows from that:

1. **Bold and readable beats delicate.** Big type, heavy weights, strong contrast. Nothing should need squinting.
2. **Plain words.** Say what will happen, in the words a shopkeeper would use. No jargon, no abbreviations (`365d`), no internal names (`is_active`).
3. **One obvious next step per screen.** One amber primary button; everything else is quieter.
4. **Safe by default.** Anything that blocks people or can't be undone asks first, and says what will happen.
5. **Works on a phone.** Branch staff will use a phone at the counter.

### What "no AI slop" means here

Do not add any of these. If a screen seems to need one, the screen is probably wrong.

- Purple/blue gradients, glows, blurred blobs, glassmorphism, drop-shadow cards stacked on cards
- Emoji as icons or bullets, decorative illustrations, gradient text
- Identical three-box "feature card" rows, icon-in-a-rounded-square headers
- Pale grey-on-dark text, tiny all-caps mono labels, pills used for anything other than status
- Filler copy ("Welcome to your dashboard!", "Manage everything in one place")
- Marketing sentences where an instruction would do

---

## 2. Design tokens

Defined once in [`app/globals.css`](../app/globals.css) under `@theme`. Use the token names; never paste hex values into components.

| Token | Value | Tailwind | Use |
|---|---|---|---|
| `paper` | `#f1ede4` | `bg-paper` | Page background of every signed-in screen |
| `ink` | `#1b1915` | `text-ink`, `border-ink`, `bg-ink` | All text, rules, borders, dark buttons |
| `board` | `#0d0c0a` | `bg-board` | Sidebar / top bar, text on amber |
| `led` | `#ffb21e` | `bg-led`, `text-led` | The single accent: primary buttons, active nav item, focus ring (at 60%) |
| `ok` | `#245a35` | `text-ok`, `bg-ok/15` | Active / healthy / included |
| `warn` | `#7d4606` | `text-warn`, `bg-warn/15` | Ending soon / near a limit |
| `bad` | `#9e1f17` | `text-bad`, `bg-bad/15` | Expired / cancelled / errors / destructive |

White (`bg-white`) is used only inside **panels and form fields**, so they lift off the paper.

### Contrast (measured, WCAG 2.x)

| Pair | Ratio | Rule it supports |
|---|---|---|
| `ink` on `paper` | 15.0 | Body text |
| `ink/75` on `paper` | 7.1 | **Floor for secondary text.** Never go lighter than `ink/70` (6.0) |
| `ok` / `warn` / `bad` on `paper` | 6.9 / 6.5 / 6.8 | Coloured text |
| same, on their own 15% tint (badges) | 5.5 / 5.2 / 5.2 | Status badges pass AA |
| `board` on `led` | 10.8 | Text on amber buttons and active nav |
| `white/85` on `board` | 14.1 | Sidebar items. Floor on dark is `white/65` |
| `ink/55` border on white | 3.9 | **Floor for form-control borders** (needs ≥ 3:1) |

If you add a colour, compute its contrast first and add a row here. Decorative borders (empty-state dashed outline, row dividers) may be lighter.

### Typography

Font: **Geist Sans** (already loaded in [`app/layout.tsx`](../app/layout.tsx) as `--font-geist-sans`). Apply it with the `font-sans` class on the **shell root**, as `app/distributor/(panel)/layout.tsx` does.

> **Do not change `body { font-family }` globally.** `globals.css` currently sets Arial on `body`, which is why unstyled pages look wrong. The fix is to scope `font-sans` to each shell. `/live` brings its own fonts and must not be affected.

| Role | Classes |
|---|---|
| Page title (h1) | `text-4xl sm:text-5xl font-extrabold tracking-tight` |
| Section title (h2) | `text-2xl font-extrabold tracking-tight` |
| Page description | `text-lg leading-relaxed text-ink/80` |
| Body / table cell | `text-base` (16px) |
| Form label | `text-base font-bold` |
| Hint / secondary | `text-sm text-ink/75` |
| Table column header | `text-sm font-bold text-ink/75` |
| Numbers | `font-semibold tabular-nums whitespace-nowrap` (`monoNum`) |
| Big stat | `text-5xl font-extrabold tabular-nums` |

**Minimum text size is 14px (`text-sm`).** No `text-xs`, no `text-[11px]`. Monospace is only for secrets and codes (license keys, currency codes, hex colours) — never for labels.

### Shape and spacing

- Corners: `rounded-lg` for controls, `rounded-xl` for panels, `rounded-full` for badges and filter chips.
- Borders are **2px** on interactive controls and panels, **3px** on the rule above a table, **1–2px** `ink/10` for row dividers.
- Touch targets: primary buttons and inputs are `h-12`; row buttons `h-9` on desktop, `h-11` on phone cards.
- Page gutter: `px-5 sm:px-8 lg:px-14`, content `max-w-6xl`.
- Vertical rhythm: header `mb-10`, sections separated by `gap-12`.

### Focus

Every interactive element has `outline-none focus-visible:ring-4 focus-visible:ring-led/60`. On dark backgrounds the same amber ring is used. Never remove focus styles without replacing them.

---

## 3. Shared building blocks

Everything below exists today in [`app/distributor/ui.tsx`](../app/distributor/ui.tsx) unless marked **NEW**.

### 3.1 Class recipes (strings)

| Export | Looks like | Use for |
|---|---|---|
| `btnPrimary` | Amber, black text, solid border, `h-12` | The one main action on a screen |
| `btnSecondary` | Outlined, fills with ink on hover, `h-12` | Cancel, back, alternative actions |
| `btnSmall` | Outlined, `h-10` | Section-level actions ("+ Create new key") |
| `linkAction` | Outlined, `h-9` | Row actions inside tables ("Turn off") |
| `linkDanger` | Red outlined, `h-9` | Destructive row actions ("Delete", "Cancel key") |
| `inputCls` | White, `h-12`, 2px `ink/55` border | `<input>`, `<select>` |
| `tableCls` `thCls` `tdCls` `trCls` | Ruled table | All tables |
| `monoNum` | Bold tabular numerals | Any number in a column |

### 3.2 Components

| Component | Purpose | Notes |
|---|---|---|
| `PageHeader` | h1 + description + right-side actions + optional "← Back to …" | Every page starts with exactly one |
| `Section` | h2 + optional description + actions | Splits a page into named parts |
| `Field` | Label + control + hint, wrapped in a `<label>` | Gives correct label association for free |
| `ErrorNote` | Inline error with `role="alert"` | Put it next to the thing that failed |
| `Empty` | Dashed panel: what's missing + what to do | Required for every list |
| `StatusDot` | Coloured badge with a dot | Name is historical; it renders a badge. Takes `tone`: `ok` `warn` `bad` `mute` |
| `Meter` | Usage bar (turns amber > 70%, red > 90%) | Storage, branches, anything with a limit |
| `Segmented` | Filter chips with counts, `aria-pressed` | Client-side filtering |
| `Wordmark` | "FX Forex Live" | Sidebar and sign-in |
| `CopyKey` ([file](../app/distributor/CopyKey.tsx)) | Show-once secret with Copy button and fallback | Licence keys, screen tokens |
| `NavLinks` ([file](../app/distributor/NavLinks.tsx)) | Icon + label nav, `variant="side" \| "top"` | Make a copy per area with its own item list |
| `LogoutButton` ([file](../app/distributor/LogoutButton.tsx)) | Sign out | Uses a full page load — see [pitfall 1](#10-pitfalls-we-already-hit) |

Helpers: `fmtDate` (`10 Oct 2026`, UTC, identical on server and client), `daysLeft(iso, now)`, `fmtMb`, `plural`, `customerStatus`, `keyStatus`, `expiryTone`, `TONE_TEXT`.

### 3.3 Components that must be added (NEW)

Build these **before** migrating the screens that need them (see [Phase 0](#phase-0--foundations)).

| NEW component | Replaces | Spec |
|---|---|---|
| `Modal` | Hand-rolled `fixed inset-0` overlays in `AdManager`, `TemplateEditor`, `TemplateManager` | `role="dialog"` `aria-modal`, labelled by its title, **focus moves in and is trapped**, `Esc` and backdrop close, restores focus on close, scroll-locks body, `max-h-[90dvh]` scrolling body, becomes full-screen on phones |
| `ConfirmDialog` | Every `window.confirm()` / `alert()` and the inline "are you sure?" state in `BranchDetail` | Built on `Modal`. Title states the consequence ("Turn off access for Nova?"), body explains what happens, buttons are verbs ("Turn off", "Keep on") — never "OK / Cancel". Destructive confirm button uses the `bad` style |
| `LinkTabs` | `AdminTabBar` | Server-rendered `<Link>` tabs with `aria-current="page"`, same chip look as `Segmented` |
| `Toast` (restyle) | [`ToastContext`](../app/admin/ToastContext.tsx) | Keep the API (`toast(message, 'success' \| 'error')`). Restyle: `border-2`, `text-base font-bold`, `ok`/`bad` tint; bottom-centre on phone; `role="status"` (success) / `role="alert"` (error) |
| `Banner` | The red/amber strips in `admin/layout.tsx` | Full-width, `text-base`, bold lead sentence, `bad` or `warn` tint, with a plain next step |
| `Stat` / `FactGrid` | `Fact` in `CustomerDetail`, stats in `usage/page.tsx` | One label/value cell and a ruled grid of them (see Plan & Billing, branch overview) |
| `Switch` | Checkbox "toggles" | 44px-tall `role="switch"`, the on/off words written next to it ("On" / "Off") |
| `DangerZone` | `BranchDetail` bottom card | Red-ruled section, one `linkDanger`-style action, always through `ConfirmDialog` |
| `FeatureList` | Plan & Billing rows | `✓ Included` / `— Not included` with text (never colour alone) |
| `Skeleton` + `loading.tsx` | Nothing today | Three ruled grey rows; add to each shell's route group |
| `not-found.tsx`, `error.tsx` | Nothing today (Next defaults) | Same shell, plain message, one button back |

### 3.4 Where shared code lives

Today the primitives sit inside the distributor folder. **Promote them first** so all areas import one source:

```
components/ui/
  index.tsx        ← move app/distributor/ui.tsx here (class recipes + components)
  copy-key.tsx     ← app/distributor/CopyKey.tsx
  modal.tsx        ← NEW (Modal, ConfirmDialog)
  toast.tsx        ← app/admin/ToastContext.tsx, restyled
  …
```

`@/*` already maps to the repo root, so imports become `@/components/ui`. Leave a one-line re-export at `app/distributor/ui.tsx` for a release, or run a codemod:

```bash
grep -rl "@/app/distributor/ui" app | xargs sed -i "s#@/app/distributor/ui#@/components/ui#g"
```

---

## 4. Layout patterns

### 4.1 Application shell

Every signed-in area uses the same shell. Copy [`app/distributor/(panel)/layout.tsx`](../app/distributor/(panel)/layout.tsx):

```
┌──────────┬───────────────────────────────────┐
│ board    │ paper                             │
│ sidebar  │  PageHeader                       │
│ 17rem    │  content (max-w-6xl)              │
│          │                                   │
│ Sign out │                                   │
└──────────┴───────────────────────────────────┘
 < lg: board top bar (wordmark + Sign out) with horizontally scrolling nav chips
```

Rules:

- Root: `min-h-dvh bg-paper font-sans text-ink lg:grid lg:grid-cols-[17rem_1fr]`.
- Sidebar: `hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col bg-board`. Nav items are `text-base font-bold`, 20px stroke icons (`strokeWidth 2`, round caps), active item `bg-led text-board`.
- `<main>` has `min-w-0` (prevents wide tables stretching the page).
- Admin and Branch sidebars additionally show **who you are**: the business name (and branch name for branch staff), and the signed-in email.
- Keep "Powered by TechBiz Systems" from the current admin sidebar as a small footer line in `text-white/65` (the logo PNG has a grey backdrop; use text unless a transparent logo is supplied).

**Auth pages must not share a layout with the signed-in shell.** Put signed-in routes in a route group (`(panel)`) whose layout calls the auth guard and redirects. `/admin` and `/branch` already redirect via `requireAdmin()` / `requireBranchUser()`, so their layouts are safe as they are — but never add a sign-in page inside them.

### 4.2 Tenant brand colour

Admin and Branch users see their own business's `primary_color` (a swatch beside the business name in the sidebar today).

- **Keep it as a swatch only** (`size-9 rounded-md` filled with the colour, 2px `white/30` ring so dark colours stay visible on `board`).
- **Never theme the interface with it.** Arbitrary customer colours cannot be guaranteed to meet contrast. The product chrome stays ink / paper / amber for everyone.

### 4.3 Page anatomy

```tsx
<div>
  <PageHeader title="Branches" description="…" actions={<Link className={btnPrimary}>+ Add branch</Link>} />
  {/* optional: Segmented filters + search */}
  {/* content: ruled table / panels / FactGrid */}
</div>
```

- One `h1` per page, from `PageHeader`.
- Server component fetches data and requires auth; a small client component owns interaction (the `page.tsx` + `XManager.tsx` pattern already used everywhere).
- No overline labels ("DISTRIBUTOR"), no breadcrumbs beyond the "← Back to …" link.

### 4.4 Tables

- Ruled, no card around them: `border-t-[3px] border-ink`, rows `border-b-2 border-ink/10`, cell padding `px-4 py-5`.
- Primary column (name) `text-lg font-bold`; the secondary line beneath it `text-sm text-ink/70`.
- Left-align everything, including numbers (we write "3 of 5", not a right-aligned `3 / 5`).
- Row actions are `linkAction` / `linkDanger` buttons in the last column, right-aligned, `whitespace-nowrap`.
- Header cells use `thCls`, which includes `relative` — **required**: `sr-only` text in empty header cells otherwise escapes the scroll container and makes the whole page scroll sideways.
- Wrap in `overflow-x-auto`, give the table a `min-w-[…]`.

**On phones (`< md`) lists of people/things become cards**, not scrolling tables. Pattern in [`CustomerList.tsx`](../app/distributor/(panel)/customers/CustomerList.tsx): table wrapper `hidden md:block`, plus `<ul className="grid gap-4 md:hidden">` of `rounded-xl border-2 border-ink bg-white p-5` cards with name, status badge, a two-column facts grid, and full-width `h-11` buttons. Use this for any list staff will open on a phone (branches, users, ads, rates). Pure reporting tables (rate history, plans) may keep horizontal scroll.

### 4.5 Forms

- Single column, `max-w-2xl`. Group with `<fieldset>` + `<legend className="text-2xl font-extrabold border-b-[3px] border-ink pb-2">`.
- Every control sits in `Field` (label above, hint below). Labels are full words ("Main currency"), hints say what to type ("Three letters, like AED or USD").
- Placeholders are examples only — never the only label.
- Submit row: `btnPrimary` first, `btnSecondary` "Cancel" second. Cancel is a `Link` to the list, not `history.back()`.
- Disable the submit button while loading **and** change its text ("Adding…").
- Errors: `ErrorNote` above the buttons for request errors. Field-level problems go in the field's hint, in `text-bad`.
- Inline "create" panels (new plan) are `rounded-xl border-2 border-ink bg-white p-6`, opened by a `btnPrimary`.

### 4.6 Status, badges, filters

- A badge is for **state**, nothing else. Always icon-dot **plus a word**; never colour alone.
- Filters: `Segmented` chips with counts, then an optional search box. Filtering is client-side for lists under a few hundred rows.
- Time-based tone: `expiryTone(expired, days)` → expired = `bad`, under 30 days = `warn`, otherwise `ok`.

### 4.7 Destructive and risky actions

| Situation | Treatment |
|---|---|
| Reversible but blocks people (turn off a user, stop offering a plan) | `ConfirmDialog`, body says who is affected and that it can be turned back on |
| Irreversible (delete a branch, cancel a key, delete an ad) | `ConfirmDialog`, `bad` confirm button, body says "This cannot be undone." |
| Show-once secrets (licence key, screen token) | `CopyKey` — large, selectable, Copy button, explicit "shown once" note, clipboard-failure fallback |
| Branch/account deletion | Lives in a `DangerZone` at the very bottom of the page |

`window.confirm()` and `alert()` are not allowed in migrated screens.

### 4.8 Empty, loading, error

- **Empty:** `Empty` with a title that says what's missing ("You have no branches yet") and one sentence on the next step, ideally with a link/button.
- **Loading:** `loading.tsx` with `Skeleton` rows for server pages; disabled buttons with changed text for actions.
- **Error:** inline `ErrorNote` for failed actions; `error.tsx` for page crashes ("Something went wrong. Try again." + a button).
- **Success:** a toast for small saves; a state change in place for big ones (a new key appears in a `CopyKey`).

---

## 5. Writing style

Use short, concrete sentences. Prefer verbs the user would say aloud.

| Don't write | Write |
|---|---|
| Deactivate / Inactive | Turn off / Switched off |
| Activate | Turn on |
| Revoke key / Revoked | Cancel key / Cancelled |
| Unused / Redeemed | Not used yet / Used |
| Issued | Created |
| `365d` | 365 days |
| `3 / 5` | 3 of 5 |
| Expires | Plan ends on / Time left |
| Max branches | Branches allowed |
| Term / Duration | Plan length |
| Trading name | Name shown on TV screens |
| Base currency | Main currency |
| Features | What is included |
| Failed to fetch | Could not reach the server. Check your internet connection and try again. |
| Invalid secret | That secret is not right. Check it and try again. |

Rules of thumb:

- Buttons are verbs: **Add branch**, **Save changes**, **Turn off**. Not *Submit*, *OK*, *Confirm*.
- Say the consequence in confirmations: "Nobody at this business will be able to sign in until you turn it back on."
- Errors say what to do next, never an error code or an exception message. Map known API errors to friendly text; show the API's `error` string only if it's already written for humans.
- Domain words stay when the audience uses them: **Buy**, **Sell**, **Transfer**, **Branch**, **Screen**. Do not rename those.
- Suggested friendlier names for the admin area (confirm with the product owner before applying):

| Current | Suggested |
|---|---|
| Display → Templates | Screen layouts |
| Ticker | Scrolling messages |
| Reports → Rate History | Rate changes |
| Reports → Screen Uptime | Screen status |
| Plan & Billing | Your plan |
| Rate mode `manual / live / excel / api` | Typed in / Live feed / Excel file / Connected service |

---

## 6. Accessibility checklist

- [ ] Every input has a visible label (use `Field`); placeholders aren't labels.
- [ ] All controls reachable and operable by keyboard; visible amber focus ring.
- [ ] Status is never colour-only (text or icon accompanies it).
- [ ] Errors use `role="alert"`; inputs get `aria-invalid` and `aria-describedby` to the message.
- [ ] Icon-only buttons have `aria-label`.
- [ ] Toggle buttons use `aria-pressed`; switches use `role="switch"` + `aria-checked`.
- [ ] Meters use `role="meter"` with `aria-valuenow/min/max` and a label.
- [ ] Dialogs trap focus, close on `Esc`, restore focus.
- [ ] Page works zoomed to 200% and at 390px wide with **no horizontal page scroll**.
- [ ] Motion respects `prefers-reduced-motion` (the board flash does).
- [ ] Dates use `fmtDate`, never `toLocaleDateString()` in code that renders on both server and client (hydration mismatch).

---

## 7. Legacy → new class mapping

Use this as a find-and-replace guide. The right-hand column is the target, not necessarily a 1:1 swap.

| Legacy | New |
|---|---|
| `bg-zinc-950` (page) | `bg-paper` (content) / `bg-board` (sidebar) |
| `bg-zinc-900 border border-zinc-800 rounded-xl` (card around a table) | Remove the card; use the ruled table |
| same, around a form or fact block | `rounded-xl border-2 border-ink bg-white p-6` |
| `text-white` | `text-ink` |
| `text-zinc-400/500/600/700` | `text-ink/75` (minimum `text-ink/70`) |
| `text-xs`, `text-[11px]`, `text-[9px]` | `text-sm` |
| `text-sm font-medium` labels | `text-base font-bold` |
| `bg-purple-600 hover:bg-purple-500 text-white` | `btnPrimary` |
| `bg-zinc-800 hover:bg-zinc-700 text-white` | `btnSecondary` / `btnSmall` |
| `text-red-500/600` link buttons | `linkDanger` |
| `bg-zinc-800 border-zinc-700 … focus:ring-purple-500` (input) | `inputCls` |
| `text-purple-400`, `border-purple-500` (active/links) | `font-bold underline decoration-2 underline-offset-4` for links; `bg-led text-board` for active nav |
| `bg-green-900/40 text-green-400` pill | `<StatusDot tone="ok">` |
| `bg-red-950 border-red-800 text-red-300` box | `ErrorNote` (inline) or `Banner` (page level) |
| `bg-yellow-950 border-yellow-800` "shown once" box | `CopyKey` |
| `accent-purple-500` checkbox | `size-5 accent-ink` |
| `toLocaleDateString()` | `fmtDate()` |
| `Date.now()` in render | `const [now] = useState(() => Date.now())` |
| `alert()` / `confirm()` | `Toast` / `ConfirmDialog` |
| Hand-rolled `fixed inset-0` | `Modal` |
| `h-screen overflow-hidden` shell with nested scroll | `min-h-dvh` shell, page scrolls |

---

## 8. Migration plan

Sizes are relative effort: **S** small, **M** medium, **L** large. Line counts are from the current files.

### Phase 0 — Foundations

Do these first, in this order. Nothing else depends on anything outside this list.

1. **Promote shared UI.** Move `ui.tsx` and `CopyKey.tsx` to `components/ui/`, update imports (codemod in [§3.4](#34-where-shared-code-lives)). Distributor must still build and look identical. **S**
2. **Build the NEW components** from [§3.3](#33-components-that-must-be-added-new): `Modal`, `ConfirmDialog`, `LinkTabs`, `Banner`, `Stat`/`FactGrid`, `Switch`, `DangerZone`, `FeatureList`, `Skeleton`, restyled `Toast`. Extract `Fact` and the usage stat strip from the distributor code into `Stat`/`FactGrid` and re-use them there. **M**
3. **App-level files:** `app/not-found.tsx`, `app/error.tsx`, and fix the placeholder title in [`app/layout.tsx`](../app/layout.tsx) (`"Create Next App"` → `"Forex Live"`). **S**
4. **Do not** touch `body { font-family }` — see [§2](#typography). **—**

**Exit:** `npx tsc --noEmit` and `npx eslint app/distributor components` clean; distributor screens unchanged in a before/after screenshot.

### Phase 1 — Entry and shells

| Route | Files | Size | Notes |
|---|---|---|---|
| `/` customer sign-in | [`app/LoginForm.tsx`](../app/LoginForm.tsx) (219) + [`app/page.tsx`](../app/page.tsx) | **M** | Reuse the **split layout** of [`app/distributor/page.tsx`](../app/distributor/page.tsx): board on the left (lg+), form on the right. Replace the two text tabs with `Segmented` ("Sign in" / "I have a license key"). Keep `?error=` param handling, role-based redirects, and the license-key → sign-in fallback. Labels: "Email", "Password", "Your license key", "Your name", "Choose a password (at least 8 characters)". Full-page navigation after success (`window.location.assign`) so the correct shell loads. |
| `/admin` shell | [`admin/layout.tsx`](../app/admin/layout.tsx) (44), [`AdminSidebar.tsx`](../app/admin/AdminSidebar.tsx) (182) | **M** | New shell per [§4.1](#41-application-shell). Sidebar groups: Rates · Display · Branches · Users · Reports, then **Your plan** under a divider. Preserve the active-state aliases (`/admin/currencies` → Rates; `/admin/ads`, `/ticker`, `/templates` → Display; `/admin/reports/*` → Reports). Plan-expired and expiring-soon strips become `Banner`s above the page header. Keep `ToastProvider`. Tenant colour = swatch only. |
| `/branch` shell | [`branch/layout.tsx`](../app/branch/layout.tsx) (40), [`BranchSidebar.tsx`](../app/branch/BranchSidebar.tsx) (103) | **S** | Same shell. Items: Rates · Ads · Screen status. Show **branch name** prominently, business name beneath. Branch staff are the least technical users — use the largest type here. |

**Exit:** sign in as each role (admin, branch user) end to end; sidebar present after login (no stale-layout bug); mobile top bar works.

### Phase 2 — Small, self-contained screens

Good first conversions; they exercise the patterns without the heavy interaction.

| Route | Files | Size | Notes |
|---|---|---|---|
| `/admin/plan` | [`plan/page.tsx`](../app/admin/plan/page.tsx) (75) | **S** | `PageHeader` + `FactGrid` (plan name, plan ends on / days left, branches allowed, ad storage) + `FeatureList` (live rates, Excel import, branch rate edits, layout config) + a plain "To renew, contact your provider" panel with their email. |
| `/branch/screen` | [`screen/page.tsx`](../app/branch/screen/page.tsx) (94) | **S** | Each screen as a row/card: name, online/offline badge, last seen. State the rule in plain words ("Online means it checked in within the last 90 seconds"). |
| `/branch/ads` | [`ads/page.tsx`](../app/branch/ads/page.tsx) (112) | **S** | Read-only list of ads shown on this branch: thumbnail, name, length in seconds, On/Off. Card layout on phone. |
| `/branch/rates` | [`BranchRateView.tsx`](../app/branch/rates/BranchRateView.tsx) (194), [`page.tsx`](../app/branch/rates/page.tsx) | **M** | See the **rates table pattern** below. If branch editing is not allowed on the plan, show the rates read-only with a note explaining why. |
| `/admin/users` | [`UserManager.tsx`](../app/admin/users/UserManager.tsx) (289), [`page.tsx`](../app/admin/users/page.tsx) | **M** | Ruled table + phone cards. Role as plain words ("Owner/Admin", "Branch staff — Dubai Marina"). Add user = inline panel. Turn off / Delete via `ConfirmDialog`. |
| `/admin/display?tab=ticker` | [`TickerManager.tsx`](../app/admin/ticker/TickerManager.tsx) (267) | **M** | Messages as a list with On/Off `Switch`; keep the Move up / Move down capability (rebuilt as `linkAction` buttons); Add message panel. |

### Phase 3 — Hubs and lists

| Route | Files | Size | Notes |
|---|---|---|---|
| `/admin/display` hub | [`display/page.tsx`](../app/admin/display/page.tsx) (111) + [`AdminTabBar`](../app/admin/AdminTabBar.tsx) | **S** | Swap `AdminTabBar` for `LinkTabs`. Keep the per-tab title/description object — it is the right idea; move wording to [§5](#5-writing-style). Delete `AdminTabBar` when no longer imported. |
| `/admin/display?tab=ads` | [`AdManager.tsx`](../app/admin/ads/AdManager.tsx) (440) | **L** | Upload panel (big drop zone with a "Choose a file" button — drag-drop is optional, never the only way), storage `Meter` with "12 MB of 500 MB used", ad list with preview, duration, which branches, On/Off. Preview uses `Modal`. Delete via `ConfirmDialog`. |
| `/admin/display?tab=templates` | [`TemplateManager.tsx`](../app/admin/templates/TemplateManager.tsx) (488), [`TemplateEditor.tsx`](../app/admin/templates/TemplateEditor.tsx) (295) | **L** | Template list with "Default" badge and **Make default** button. Editor and "Import rates" become `Modal`s. Keep the live preview faithful to `/live` rendering. Explain each column choice in a sentence. |
| `/admin/branches` | [`BranchList.tsx`](../app/admin/branches/BranchList.tsx) (432), [`page.tsx`](../app/admin/branches/page.tsx) | **M** | Same list pattern as Customers: filter chips (All / Active / Switched off), search, ruled table, phone cards. (The list has no online/offline data; screen online status lives on the branch page and in Reports.) Show "3 of 5 branches used" with a `Meter` in the header and disable **+ Add branch** with an explanation when at the plan limit. |
| `/admin/reports` hub | [`reports/page.tsx`](../app/admin/reports/page.tsx) (363), [`RateHistoryReport.tsx`](../app/admin/reports/rates/RateHistoryReport.tsx) (207) | **L** | `LinkTabs`. *Rate changes:* filter row (branch, currency, who, date range) as `Field`s, ruled table, "Showing the last 7 days" stated in words. *Screen status:* table + `StatusDot`. *Storage:* `Meter` + number. Use `fmtDate` / a `fmtDateTime` helper (add it to `components/ui`, UTC-fixed). The long description strings in the page become `PageHeader` descriptions, shortened. |

### Phase 4 — The heavy screens

Do these last, once every pattern above is proven.

| Route | Files | Size | Notes |
|---|---|---|---|
| `/admin/rates` | [`RatesManager.tsx`](../app/admin/rates/RatesManager.tsx) (531), [`ExcelImport.tsx`](../app/admin/rates/ExcelImport.tsx) (216), [`page.tsx`](../app/admin/rates/page.tsx) (80) | **L** | The most-used screen — see **rates table pattern** below. Excel import becomes a clear three-step panel: 1 Download the template → 2 Fill it in → 3 Upload it, with results listed in plain words ("12 rates updated, 2 skipped: unknown currency XYZ"). |
| `/admin/branches/[id]` | [`BranchDetail.tsx`](../app/admin/branches/[id]/BranchDetail.tsx) (913), [`page.tsx`](../app/admin/branches/[id]/page.tsx) | **L** | Largest file, 148 legacy classes. **Split it** into `BranchSettings`, `ScreenList`, `ScreenCard`, `BranchAds` sub-components first (no visual change), then restyle each. Sections: Branch settings · Screens · (per-screen ads) · Danger zone. Screen tokens use `CopyKey`. Replace the inline `confirmDeleteScreen` / `deletingScreen` state with `ConfirmDialog`. "Rows per page" (`rppDraft`) gets a plain label: "Rows shown on this screen". |

#### The rates table pattern

Rates are typed all day, often by someone in a hurry. This table prioritises **speed and legibility** over decoration:

- Row height at least 64px; currency cell = flag (28px wide, keep the `public/flags/*.png`) + **code in bold** + country name beneath in `text-sm`.
- Number inputs: `inputCls font-semibold text-lg tabular-nums text-right`, `inputMode="decimal"`, width ~`9ch`. Buy, Sell, Transfer are column headers — keep those words.
- A row's mode shown as a word badge: **Typed in**, **Live feed**, **Excel file**. If a currency is on a live feed, say so in the row and disable the inputs with a hint ("Updates automatically — switch to typed to edit").
- Unsaved edits mark the row (`bg-led/15` + "Not saved") and a sticky bottom bar shows **Save N changes** (`btnPrimary`) and **Discard**. Leaving the page with unsaved changes asks first.
- Phone: one card per currency with the three inputs stacked two-up; keep the sticky save bar.
- Enter moves to the next field; the first invalid field gets focus and an inline message.

### Phase 5 — Cross-cutting QA and cleanup

(Tracked as P5-xx in [`UI_PROGRESS.md`](UI_PROGRESS.md).)

- [ ] Search for leftovers: `grep -rnE "zinc-|purple-|text-xs|text-\[1[0-3]px\]|alert\(|confirm\(|toLocale" app/admin app/branch app/LoginForm.tsx` returns nothing.
- [ ] Delete dead code (`AdminTabBar`, old `ToastContext` location, per-area duplicate icon SVGs once consolidated).
- [ ] Every list has an `Empty`; every server page has a `loading.tsx` in its group.
- [ ] Walk the app on a phone-sized viewport as a **branch user**, then as an **admin**, with someone who isn't a developer. Anything they hesitate on gets rewritten.
- [ ] Update [`README.md`](../README.md) / [`APPLICATION_GUIDE.md`](../APPLICATION_GUIDE.md) screenshots and wording if they reference old labels.

---

## 9. Out of scope

| Route | Why |
|---|---|
| `/live` ([`LiveDisplay.tsx`](../app/live/LiveDisplay.tsx), 941 lines) | The TV board. It is driven by each customer's template and brand colour, loads its own fonts (Barlow, Roboto Mono), and is sized for large screens. It has a different job and different rules. Do not apply the panel tokens to it. Only verify the template **preview** inside the admin still matches it. |
| `/api/*`, `/auth/callback` | No UI. Do not change response shapes during a visual migration. |
| `/admin`, `/admin/ads`, `/admin/ticker`, `/admin/templates`, `/admin/currencies`, `/admin/reports/{rates,screens,storage}`, `/branch` | 5-line redirect pages. Nothing to restyle; just keep the redirects working. |

---

## 10. Pitfalls we already hit

Each of these cost time on the distributor migration. Do not repeat them.

1. **A shared layout caches the signed-out render.** The sign-in page and the panel used one `layout.tsx` that returned no shell when unauthenticated. After a client-side `router.push()` to a panel page, Next kept the old layout, so the user saw an unstyled page with no sidebar. **Fix:** separate route group for the signed-in area with its own guarded layout, and use `window.location.assign()` after sign-in / sign-out so the layout is always fresh.
2. **`sr-only` inside a scroll container makes the page scroll sideways.** It is `position:absolute`; without a positioned ancestor it escapes `overflow-x-auto`. `thCls` includes `relative` for this reason — keep it.
3. **`Date.now()` during render fails the repo's lint rule** (`react-hooks/purity`). Use `const [now] = useState(() => Date.now())`.
4. **`toLocaleDateString()` differs between server and client** and causes hydration warnings. Use `fmtDate` (fixed locale, UTC).
5. **Tailwind v4 theme tokens need a dev-server restart.** After editing `@theme` in `globals.css`, if `bg-paper` etc. render as nothing, restart `next dev`.
6. **Do not delete `.next` while `next dev` is running** — it returns 500 until restarted. Stop the server first. Stale `.next/types/validator.ts` after moving route folders shows up as `tsc` errors; deleting `.next/types` clears it.
7. **Moving a route folder into a route group does not change URLs**, but every relative import (`../ui`) breaks. Use `@/…` absolute imports in moved files.
8. **A `role="alert"` selector matches Next's hidden route announcer** in tests. Select by text.
9. **Wide tables on a phone**: if a table has more than ~4 columns, build the card variant rather than shrinking text.

---

## 11. Verifying a migrated route

Per route, before it is considered done:

1. **Static checks**
   ```bash
   npx tsc --noEmit            # no new errors in the files you touched
   npx eslint <touched folders> # clean
   ```
   (`tsc` currently also reports errors in unrelated files being edited elsewhere — `admin/rates`, `api/currencies`, `lib/live-rates.ts`. Compare before/after rather than expecting zero.)
2. **Visual, three widths** — 1440, 1024 and 390 px. Check: no horizontal page scroll (`document.documentElement.scrollWidth === window.innerWidth`), nothing clipped, no text under 14px.
3. **Keyboard** — tab through the whole screen; focus ring always visible; dialogs trap focus and close on `Esc`.
4. **States** — empty, one item, many items, error (turn the network off), slow (throttle), and every destructive action's confirmation.
5. **Content** — read it aloud. Any word the shop owner wouldn't say gets rewritten using [§5](#5-writing-style).
6. **Console** — zero errors or hydration warnings.

Playwright with the cached Chromium works for the screenshots; sign in through the real form so layout behaviour is tested, not bypassed:

```js
import { chromium } from 'playwright-core'           // npm i playwright-core (outside the repo)
const browser = await chromium.launch({ executablePath: '<path to chrome-headless-shell>', args: ['--no-sandbox'] })
for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage()
  await page.goto('http://localhost:3008/…', { waitUntil: 'networkidle' })
  console.log(w, await page.evaluate(() => document.documentElement.scrollWidth))   // must equal w
  await page.screenshot({ path: `route-${w}.png`, fullPage: true })
}
```

Admin and branch screens need a real Supabase session, so sign in through the form with a development account. The distributor panel authenticates with its own cookie, which is why it could be checked with a signed token.

---

## 12. Definition of done (per route)

- [ ] Uses only shared primitives and tokens; no `zinc-*`, `purple-*`, raw hex, `text-xs`, `alert()`, `confirm()`
- [ ] `PageHeader` with a plain description; one `btnPrimary` at most per view
- [ ] Wording matches [§5](#5-writing-style)
- [ ] Has empty, loading and error states
- [ ] Destructive actions use `ConfirmDialog` and state the consequence
- [ ] Looks right and has no sideways scroll at 1440 / 1024 / 390
- [ ] Keyboard and screen-reader checklist ([§6](#6-accessibility-checklist)) passes
- [ ] `tsc` and `eslint` show no new problems in touched files
- [ ] Behaviour unchanged: same API calls, same permissions, same redirects — every line of the **behaviour inventory** in [`UI_PROGRESS.md`](UI_PROGRESS.md) is ticked
- [ ] Old files deleted; the route's row in [`UI_PROGRESS.md`](UI_PROGRESS.md) is `DONE` with evidence recorded

---

## 13. Decisions to confirm before starting

| # | Question | Recommendation |
|---|---|---|
| 1 | Rename admin sections to friendlier names ([§5](#5-writing-style) table)? | Yes — but get the product owner's sign-off, since support docs use the old names |
| 2 | Tenant colour: swatch only, or allow an accent stripe in the sidebar? | Swatch only ([§4.2](#42-tenant-brand-colour)) |
| 3 | Is there a transparent TechBiz logo? | The current PNG has a grey backdrop; use text until a transparent file exists |
| 4 | Dark mode? | No. One theme. `globals.css` still has a `prefers-color-scheme` rule for `body`; it does not affect the shells, which set their own backgrounds |
| 5 | Icon source | Keep the hand-written inline SVG set (2px stroke) for the ~15 icons needed; add a tiny `Icon` component rather than a library |
| 6 | Reordering (ads, ticker, templates) | Ticker already has Move up / Move down buttons — keep that approach everywhere; do not add drag-only reordering |

---

## Appendix A — Route inventory

| Route | Source | Lines | Legacy classes | Phase |
|---|---|---:|---:|---|
| `/` | `app/LoginForm.tsx` | 219 | 58 | 1 |
| `/admin` shell | `admin/layout.tsx`, `AdminSidebar.tsx`, `ToastContext.tsx` | 291 | 28 | 0–1 |
| `/admin/rates` | `rates/RatesManager.tsx`, `ExcelImport.tsx`, `page.tsx` | 827 | 100 | 4 |
| `/admin/display` | `display/page.tsx`, `AdminTabBar.tsx` | 148 | 6 | 3 |
| ↳ ads | `ads/AdManager.tsx` | 440 | 51 | 3 |
| ↳ ticker | `ticker/TickerManager.tsx` | 267 | 33 | 2 |
| ↳ templates | `templates/TemplateManager.tsx`, `TemplateEditor.tsx` | 783 | 110 | 3 |
| `/admin/branches` | `branches/BranchList.tsx`, `page.tsx` | 498 | 76 | 3 |
| `/admin/branches/[id]` | `branches/[id]/BranchDetail.tsx`, `page.tsx` | 944 | 148 | 4 |
| `/admin/users` | `users/UserManager.tsx`, `page.tsx` | 325 | 46 | 2 |
| `/admin/reports` | `reports/page.tsx`, `reports/rates/RateHistoryReport.tsx` | 570 | 118 | 3 |
| `/admin/plan` | `plan/page.tsx` | 75 | 19 | 2 |
| `/branch` shell | `branch/layout.tsx`, `BranchSidebar.tsx` | 143 | 16 | 1 |
| `/branch/rates` | `rates/BranchRateView.tsx`, `page.tsx` | 255 | 24 | 2 |
| `/branch/ads` | `ads/page.tsx` | 112 | 20 | 2 |
| `/branch/screen` | `screen/page.tsx` | 94 | 19 | 2 |
| `/distributor/*` | — | — | — | **Done** |

*"Legacy classes" = occurrences of `zinc-*` / `purple-*` in the file, a rough measure of restyling work.*

## Appendix B — Reference files in the finished area

| Pattern | Look at |
|---|---|
| Split sign-in with sample board | [`distributor/page.tsx`](../app/distributor/page.tsx), [`SecretForm.tsx`](../app/distributor/SecretForm.tsx), [`RateBoard.tsx`](../app/distributor/RateBoard.tsx) |
| Guarded shell in a route group | [`distributor/(panel)/layout.tsx`](../app/distributor/(panel)/layout.tsx) |
| Nav with icons, active state | [`NavLinks.tsx`](../app/distributor/NavLinks.tsx) |
| List with filters, search, table + phone cards, row actions | [`customers/CustomerList.tsx`](../app/distributor/(panel)/customers/CustomerList.tsx) |
| Fact grid + edit panel + keys table | [`customers/[id]/CustomerDetail.tsx`](../app/distributor/(panel)/customers/[id]/CustomerDetail.tsx) |
| Multi-section form + success state | [`customers/new/NewCustomerForm.tsx`](../app/distributor/(panel)/customers/new/NewCustomerForm.tsx) |
| Table + inline create panel | [`plans/PlanManager.tsx`](../app/distributor/(panel)/plans/PlanManager.tsx) |
| Filter chips on a plain table | [`keys/KeyManager.tsx`](../app/distributor/(panel)/keys/KeyManager.tsx) |
| Stat strip + usage meters | [`usage/page.tsx`](../app/distributor/(panel)/usage/page.tsx) |
| Show-once secret | [`CopyKey.tsx`](../app/distributor/CopyKey.tsx) |
