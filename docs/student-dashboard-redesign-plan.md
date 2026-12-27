# Mom's Kitchen Student Portal Redesign Plan

**Status:** Proposal — awaiting review and approval (no application code modified)  
**Date:** 27 December 2026  
**Scope:** Complete redesign of the Student Dashboard (`/member`), Student Profile & Account experience, Shared Guest Pass (`/guest-pass/$token`), and all associated student-facing components and workflows.  
**Fixed Primary Brand Colour:** Deep Green `#123D29`  
**Prior Phases Reviewed:**
- Landing Page — [`docs/landing-page-redesign-final-report.md`](landing-page-redesign-final-report.md), `frontend/src/components/landing/`
- Authentication — [`docs/authentication-redesign-report.md`](authentication-redesign-report.md), `frontend/src/components/auth/`
- Admin Dashboard — [`docs/admin-dashboard-redesign-final-report.md`](admin-dashboard-redesign-final-report.md), `frontend/src/components/admin/`
- Shared Tokens — `frontend/src/components/brand-tokens.css`, `frontend/src/components/landing/brand.css`

> **Strict Constraints & Non-Negotiables**
> - **No backend API, schema, auth, permission, QR token, or payment logic changes** are part of this redesign phase.
> - **No fabricated data.** Where the backend does not expose a student-accessible endpoint (notably payment history, past subscriptions, self-service profile editing, and absence credits), the plan states the limitation explicitly and designs honest, accurate UI states instead of inventing data or calling admin-only endpoints.
> - **Consumer-first, not mini-admin.** The student experience uses a warm, mobile-first food-and-lifestyle app shell (bottom navigation bar, digital wallet meal pass, concise bento overview, swipeable day chips) — never an admin sidebar, dense table console, or CRUD dashboard.
> - **All work awaits approval.** Application source files have not been touched.

---

## 1. Existing Student Interface UI/UX Audit

The audit combined a complete source review of `frontend/src/routes/member/index.tsx` (1,579 lines), `frontend/src/routes/guest-pass.$token.tsx` (243 lines), shared `components/messmate/` modules, and relevant Express route handlers, plus a **live headless Chrome inspection** (Node CDP against `vite dev` with a local mock API — zero repo or DB changes) across `320 × 640`, `390 × 844` (light & dark), and `1440 × 900`.

### 1.1 Measured Visual & Technical Findings (Chrome Inspection)

| Metric | Observed on `/member` (Current) | Observed on `/guest-pass/$token` | Target |
| --- | --- | --- | --- |
| Document `<h1>` count | **0** across all tabs & widths | **0** | Exactly **1** meaningful `<h1>` per view |
| Computed body font | `Inter, system-ui` (fallback; `MK Plus Jakarta Sans` not loaded) | `Inter, system-ui` | `MK Plus Jakarta Sans` |
| Computed display font | `Georgia, "Times New Roman", serif` | `Georgia, "Times New Roman", serif` | `MK Space Grotesk` |
| Computed primary colour | `oklch(0.36 0.08 160)` (light) / `oklch(0.78 0.08 150)` (dark) | Unbound fallback | **`#123D29`** (Deep Green) |
| Interactive targets `< 44 px` | **8/8** (Today), **13/13** (Pass), **10/10** (Account) | **2/2** (`Back` `34 px`, theme `40 px`) | **0** below `44 × 44 px` (or expanded hit box) |
| Tab bar button size at `320 px` | `61 × 36 px` (cramped) | N/A | Bottom nav ≥ `64 × 48 px` per item |
| Horizontal page overflow | None at `320`, `390`, `1440` | None at `390` | `0` across `320–1920 px` |
| Missing accessible names | Theme toggle, Logout icon button (`title` only / empty) | Theme toggle (`title` only) | 100% labelled |

### 1.2 Visual & UX Problems Identified

1. **Brand disconnect from Phases 1–3.** `frontend/src/components/brand-tokens.css` (line 22) scopes tokens to `:is(.mk-landing, .mk-auth, .mk-auth-dialog, body:has(.mk-admin))`. Neither `/member` nor `/guest-pass/$token` opts in, so the student app renders generic serif headings, off-brand `oklch` greens, bright purple plan badges (`PLAN_COLORS.full = "from-indigo-500 to-purple-600"`), indigo QR modules (`#1e1b4b`), raw `emerald-600` / `blue-600` / `indigo-600` / `pink-500` / `red-600` cards, and a `#0e4b3c` splash screen.
2. **Severe banner stacking pushes core tasks below the fold.** On every tab, Push Notification prompt + Birthday banner + Active Announcements/Holidays + Food Feedback card all stack above the tab content. In the mobile `390 × 844` Pass screenshot, the QR card begins roughly 40% down the viewport even without a push or birthday banner.
3. **Header clutter and privacy leak.** The sticky header renders the student's phone number (`MK042 · 📞 9876543210`) on every single screen, offers no Mom's Kitchen brand mark, and uses cramped icon-only actions (`40×40` theme toggle, `40×32` logout with no confirmation or label).
4. **Wasted desktop space & confusing naming on Today.** Desktop (`1440 × 900`) shows two side-by-side cards titled `"Today's Menu"` and `"Today's Meals"`. The right column contains only three tiny status chips and ~70% empty white space underneath.
5. **Hidden/buried value & dead feature code.**
   - `toggleSkipM`, `upcomingDays`, and `getIsLocked` are fully coded (`member/index.tsx:526–543, 608–622`) against the live `POST /skips/toggle` endpoint, **yet never rendered anywhere** in the UI.
   - `configApi.getBrandConfig()` (support phone, address, opening hours, social links) is public and ready, yet completely unused on the student portal.
   - `usageApi.forMember()` (date-range attendance history) works for self, yet students only see the latest 14 raw scan logs.
   - `menusApi.list({ startDate, endDate })` supports weekly menus, yet the portal only fetches today.
6. **Guest pass branding & UX drift.** `/guest-pass/$token` displays `"POWERED BY MESSMATE CORE"`, uses an undefined CSS class (`animate-spin-slow`), prints raw ISO dates (`2026-12-27`), and hardcodes `window.location.href = "/member"` instead of router navigation.
7. **Inconsistent tone & copy.** Mixes operational labels (`"Your Pass / Scan at counter"`, `"Historical Check-in Scan logs"`, `"My Plan / Account"`) with playful emojis and unstyled alerts (`"Contact admin to renew before it expires."` with no action link or contact number).
8. **Auto-tab flash on mount.** `hasAutoRedirected` (`member/index.tsx:490–500`) waits for `windowsQ` to resolve and abruptly jumps from Today to Pass when a meal window is active — jarring when the student already began reading the menu.

### 1.3 Functional & Code Bugs Found During Audit (Must Fix in Redesign)

| Bug | Location | Impact | Fix Strategy |
| --- | --- | --- | --- |
| **Single-day vacation cancel fails with HTTP 400** | `member/index.tsx:1398` → `backend/src/routes/skips.js:141` | Clicking Cancel on a single row calls `setVacation(date, date, true)`, which fails `if (end <= start)` validation! | Group contiguous skipped days as cancellable vacation blocks (`end > start`) **or** cancel individual days via `toggleSkip` per meal (honouring the 12h cut-off). |
| **Perpetual spinner on pending renewal** | `member/index.tsx:1463` | `"Renewal Requested"` displays `<Loader2 className="animate-spin" />` forever, looking frozen. | Replace with a calm `Clock` status chip showing requested plan label & start date. |
| **Last-day expiry off-by-one** | `SubscriptionBar.tsx:13` vs `member/index.tsx:676` | On the final valid day (`left === 0`), `SubscriptionBar` reads `"Expired"` while QR pass is still valid (`expired = left < 0`). | Align both to `left < 0` (`"Ends today"` when `left === 0`). |
| **Hardcoded "30-day plan" text** | `member/index.tsx:976` | Misleading for multi-month plans (e.g. 2-month plans supported by admin Plan Config). | Use neutral copy: `"Your current plan has ended."` |
| **Hardcoded QR auto-select hours** | `QRCanvas.tsx:14–25` | Ignores actual `MealWindow` timings from `/config/windows`. | Pass `windows` into `QRCanvas` and use `getActiveMeal(windows)` / next upcoming meal. |
| **Incorrect skip row label** | `member/index.tsx:1392` | Labels every date with any skip as `"All Meals"`, even if only 1 meal was skipped. | Display the actual skipped meals for each date (`Breakfast`, `Lunch`, `Dinner`, or `All meals`). |
| **Duplicate React key risk** | `member/index.tsx:1279` | Menu dishes use `key={item}`; repeated dish names collide. | Key by `${m.id}-${idx}-${item}`. |
| **Missing Radix dialog titles/descriptions** | `member/index.tsx:1471`, `MemberExtras.tsx:14` | Screen-reader / console accessibility errors on Renewal & Wrapped dialogs. | Add proper `<DialogHeader>`, `<DialogTitle>`, and `<DialogDescription>`. |
| **Non-button clickable avatar** | `ImagePreview.tsx:15–20` | Plain `<img>` with `onClick` is unreachable by keyboard. | Wrap in a semantic `<button>` with `aria-label`. |
| **Unbounded `isBirthday` confetti** | `member/index.tsx:466–479` | Fires confetti every mount and ignores `prefers-reduced-motion`. | Fire once per session per date and skip entirely under reduced motion. |
| **Redundant polling on inactive views** | `member/index.tsx:505` | Polls `scanApi.logs` every 15 s on all tabs, even Vacation. | Poll only on Home / Pass / History views when visible, with backoff on offline. |
| **Veg / Non-Veg rating menu quirk (Backend)** | `backend/src/routes/ratings.js:36–47` | If both Veg & Non-Veg menus exist for a date+meal, `menusMap` overwrites one with the other. | Document as backend follow-up; render returned `items` cleanly without inventing dishes. |

---

## 2. Inventory of All Student-Facing Routes & Modules

### 2.1 Existing Routes (`frontend/src/routeTree.gen.ts`)

| Route | File | Auth / Role | Purpose |
| --- | --- | --- | --- |
| `/member/` | `routes/member/index.tsx` | Authenticated `member` | Single-route monolith containing Today, Pass, Vacation, Account tabs, feedback widget, banners, guest pass request, renewal request, Wrapped stats, and email verification gate. |
| `/guest-pass/$token` | `routes/guest-pass.$token.tsx` | Public | Shareable digital guest ticket QR viewer (auto-polls every 5 s while `pending_approval`). |
| `/member` (unverified gate) | `components/auth/EmailVerificationPanel.tsx` | Authenticated `member`, `!emailVerified` | Lazy-loaded OTP gate (already redesigned in Phase 2 — preserve as-is). |

### 2.2 Associated Public / Entry / Policy Routes (Already Exist — Link Only, No Redesign)

| Route | Status | Student Touchpoint |
| --- | --- | --- |
| `/` | Redesigned (Phase 1) | Brand home / marketing |
| `/login` | Redesigned (Phase 2) | Sign-in destination & logout redirect |
| `/register` | Redesigned (Phase 2) | New student onboarding |
| `/forgot-password`, `/reset-password` | Redesigned (Phase 2) | **Only** existing self-service password change flow |
| `/privacy`, `/terms`, `/refunds` | Existing static routes | Link cleanly from Profile / Support |

### 2.3 Existing Student-Facing Components

| Component | Path | Used By | Notes |
| --- | --- | --- | --- |
| `QRCanvas` | `components/messmate/QRCanvas.tsx` | `/member` Pass | Fetches `/qr/token`, caches in `localStorage` for offline use, renders QR canvas. |
| `SubscriptionBar` | `components/messmate/SubscriptionBar.tsx` | `/member` Account | Progress bar with off-by-one bug at `left === 0`. |
| `MealChip` | `components/messmate/MealChip.tsx` | `/member` Today | Displays meal status; uses hardcoded hover/scale + emoji. |
| `PlanBadge`, `PlanIcons` | `components/messmate/PlanBadge.tsx` | `/member` Today (and admin) | Shared with admin — preserve admin appearance or gate student variant carefully. |
| `WrappedStatsDialog` | `components/messmate/MemberExtras.tsx` | `/member` Account | Lazy-loaded "Food Journey" stats modal. |
| `ImagePreview` | `components/messmate/ImagePreview.tsx` | `/member` header | Enlarged avatar dialog; needs keyboard `<button>` trigger. |
| `ThemeToggle` | `components/messmate/ThemeToggle.tsx` | `/member`, `/guest-pass` (and admin) | Shared — add `aria-label` without breaking admin. |
| `GhostLoader` / `PwaSplashLoader` | `components/messmate/` | `/member` loading, `__root.tsx` | Fullscreen `#0e4b3c` splash; replace in-app student loading with content-shaped skeletons. |
| `PullToRefresh` | `components/messmate/PullToRefresh.tsx` | Global (`__root.tsx`) | Refetches active React Query queries on pull-down. |
| `EmailVerificationPanel` | `components/auth/EmailVerificationPanel.tsx` | `/member` when `!emailVerified` | Already matches design system; keep unchanged. |

### 2.4 Proposed Route Structure (Backward-Compatible, Zero Breaking URLs)

Keeping **`/member`** as the canonical home keeps every bookmark, push notification URL, login redirect, and Capacitor deep link working 100%. Sub-views can be cleanly organized as either **nested TanStack Router routes under `/member`** (recommended for browser Back, deep links, code splitting, and clean architecture) or URL-synced views:

| Proposed Route | Purpose | Redirect / Compatibility |
| --- | --- | --- |
| `/member` (`routes/member/index.tsx`) | **Home** overview — greeting, live meal hero, wallet pass preview, today's menu, pending feedback nudge, active alerts. | Canonical post-login route (unchanged). |
| `/member/pass` | **Dining Pass** — full digital wallet QR card, meal switcher, offline readiness, guest passes & request form. | Direct deep link from Home & bottom nav. |
| `/member/menu` | **Meals & Schedule** — 7-day menu browser, individual meal skip toggles (`POST /skips/toggle`), Vacation Mode planner (`POST /skips/vacation`), and attendance/scan history. | Consolidates menu, skips, vacation & history. |
| `/member/plan` | **Plan & Renew** — membership wallet summary, remaining days, renewal request workflow, payment/dues status & honest transaction-history boundary, Food Journey (Wrapped). | Keeps billing & renewal one tap away. |
| `/member/profile` | **Profile & Settings** — student identity card, appearance toggle, push notification preferences, announcements archive/alerts drawer, kitchen contact/support (`configApi.getBrandConfig()`), policy links, sign out. | New dedicated profile destination. |
| `/guest-pass/$token` | **Public Guest Pass** — redesigned to match wallet ticket aesthetic, Mom's Kitchen branding, live pending polling, shareable layout. | Unchanged URL & API. |

> **Routing Note:** Adding child routes requires a parent layout route (`frontend/src/routes/member.tsx` wrapping `<Outlet />` with the student shell and auth/verification guard) and moving the current `routes/member/index.tsx` to Home. Verify `routeTree.gen.ts` regenerates cleanly via Vite / TanStack Router plugin. If we prefer minimal diff to the generated route tree, we can alternatively start with a single `/member` route using `?view=` search params — **nested routes are recommended** so each view lazy-loads cleanly and native Back works intuitively on Android/PWA.

---

## 3. Existing Functionality & User Journeys (Backend-Verified)

### 3.1 Student-Accessible API Capability Matrix

Every API call below was verified directly in `backend/src/routes/`:

| Capability | Endpoint | Auth / Role | Currently Used? | Redesign Usage |
| --- | --- | --- | --- | --- |
| Student profile & current subscription | `GET /members/:id` | Self or `admin` | Yes | Home, Plan, Profile |
| Wrapped / Food Journey stats | `GET /members/:id/wrapped` | Self or `admin` | Yes | Home teaser + Plan card / modal |
| Daily signed QR tokens | `GET /qr/token` | `member` | Yes | Pass screen + offline cache |
| Personal scan logs (allowed & denied) | `GET /scan/logs` | Self-scoped for `member` | Yes (`limit: 14`) | Meals & History (`limit: 30–100`) |
| Daily meal-usage matrix | `GET /usage/:memberId?from=&to=` | Self or `admin` | **No** | Monthly/weekly meal history calendar |
| Daily & multi-day menus | `GET /menus?date=` or `startDate&endDate` | Authenticated | Today only | Today + 7-day Meals schedule |
| Meal timings & guest prices | `GET /config/windows` | Public | Yes | Live meal clock, QR selector, guest pass prices |
| Active meal plans | `GET /config/plans` | Public | Yes (in dialog) | Plan comparison & renewal sheet |
| Kitchen contact, hours & socials | `GET /config/brand` | Public | **No** | Profile / Support card & Help links |
| Active announcements & holidays | `GET /notifications` | Authenticated | Yes | Dismissible/compact alerts strip + Alerts sheet |
| Student skips list | `GET /skips?startDate=&endDate=` | `member` | Yes | Meals schedule + Vacation planner |
| Toggle single meal skip | `POST /skips/toggle` | `member` | **Dead code** | Expose per-meal skip switches (12 h IST cut-off) |
| Schedule/cancel vacation (≥ 2 days) | `POST /skips/vacation` | `member` | Yes (cancel bug) | Multi-day Vacation planner with fixed cancel |
| Unrated eaten meals | `GET /ratings/status` | Authenticated | Yes | Compact feedback prompt & inline rating drawer |
| Submit dish ratings & comment | `POST /ratings` | Authenticated | Yes | Dish star ratings + anonymous toggle |
| Request guest pass | `POST /guest-passes` | `member` | Yes | Guest Pass sheet |
| List my guest passes | `GET /guest-passes/my-passes` | `member` | Yes | Pass screen list + status chips |
| Public guest pass ticket | `GET /guest-passes/public/:token` | Public | Yes | `/guest-pass/$token` |
| Pending renewal request | `GET /renewals/my` | Authenticated | Yes | Renewal status card |
| Submit renewal request | `POST /renewals/my` | Authenticated | Yes | Renewal bottom sheet / dialog |
| Verify email OTP / resend | `POST /auth/verify-email`, `/resend-verification` | Authenticated | Yes | Unverified gate (preserved) |
| Forgot / reset password | `POST /auth/forgot-password`, `/reset-password` | Public | Via login | Link from Profile Security section |
| Web/native push notifications | `GET /push/vapid-key`, `POST /push/subscribe`, `/unsubscribe` | Authenticated | Partial (no unsubscribe UI) | Notification toggle in Profile |

### 3.2 Explicit Backend Permission Boundaries (Do NOT Call or Fabricate)

| Admin-Only Endpoint | Role Guard | Consequence for Student UI |
| --- | --- | --- |
| `GET /payments` | `requireRole("admin")` | **No student payment-receipt ledger exists.** Do not invent past payment rows or call `/payments`. Show current cycle paid/due/price summary from `me.subscription` and explain that receipts/ledger details are managed at the mess office. |
| `GET /members/:id/history` | `requireRole("admin")` | **No past-subscriptions history exists.** Show current cycle + `renewalCount` accurately. |
| `PUT /members/:id` | `requireRole("admin")` | **No self-service profile edit, avatar change, or email change exists.** Display read-only profile details with a clear `"Need to update your details?"` action pointing to the mess office contact (`configApi.getBrandConfig()`). |
| `GET /members/:id/absence-credits` | `requireRole("admin")` | **No student-readable credit day calculation exists.** Do not display fabricated credit rupee amounts or credit days. Keep copy factual: `"Planned pauses help the kitchen cut food waste; credit adjustments are confirmed at renewal by the mess office."` |

### 3.3 Core Daily Student User Journeys

1. **Walk into the mess → Scan QR (< 2 taps):** Open app → tap prominent **Show QR Pass** CTA (or centre Pass tab) → active meal QR auto-selected from real `MealWindow` timings, bright white high-contrast QR module frame, works offline with cached token.
2. **Check what's cooking right now / later today:** Open Home → immediately see active/next meal status, live countdown window, and today's dishes filtered to `sub.dietType` (`Veg` / `Non-Veg` / `Both`).
3. **Rate a meal just eaten:** Single compact nudge on Home (not plastered on Pass/Vacation/Profile) → tap **Rate** → bottom sheet / expandable card with accessible 1–5 star ratings per dish, optional note, anonymous toggle → calm confirmation toast.
4. **Skip a single upcoming meal (new surfaced existing API):** Open Meals → pick upcoming day chip → toggle Breakfast/Lunch/Dinner off if ≥ 12 h before start time (locked meals clearly explain the 12 h cut-off).
5. **Plan or cancel a vacation:** Open Meals → Vacation Mode → choose start (tomorrow+) & end (≥ 2 days, within `sub.endDate`) → see upcoming paused blocks → cancel an entire block (≥ 2 days) via `setVacation(..., cancel: true)` or an individual day via per-meal `toggleSkip`.
6. **Invite a friend (Guest Pass):** Open Pass → Guest Passes → request ticket with live configured meal price → track status (`Pending cash` / `Active` / `Used` / `Expired`) → open `/guest-pass/$token` or share via WhatsApp link once active.
7. **Check expiry & request renewal:** Home & Plan highlight days left accurately (`left < 0` expired, `left === 0` ends today, `left <= 5` expiring soon) → tap **Request Renewal** → choose plan & start date → calm pending status card (no spinning loader) showing office payment reminder.
8. **View past meals & scan attempts:** Open Meals → History → see daily meal-usage calendar/list (`usageApi.forMember`) alongside recent allowed/denied scan logs (`scanApi.logs`) with human-readable reasons.
9. **Check account details, dark mode, push alerts, or get help:** Open Profile → view digital student ID summary, switch Light/Dark mode, manage push notifications (subscribe/unsubscribe), reset password via existing recovery flow, view kitchen hours/address/phone from Brand Config, view policies, or sign out.

---

## 4. Proposed Student Application Design System

### 4.1 Token Scoping Strategy

Extend `frontend/src/components/brand-tokens.css` line 22 to include `.mk-student` and `body:has(.mk-student)` (and `.mk-guest-pass`):

```css
:is(.mk-landing, .mk-auth, .mk-auth-dialog, body:has(.mk-admin), body:has(.mk-student), .mk-guest-pass) {
  --mk-primary: #123d29;
  --mk-background: #faf8ef;
  --mk-secondary-background: #e4f2df;
  --mk-accent: #f5df83;
  --mk-surface: #ffffff;
  --mk-secondary-text: #64766a;
  --mk-primary-hover: #1b5038;
  --mk-border: #d8e4da;
}
```

Create `frontend/src/components/student/student.css` importing `../brand-tokens.css`. This keeps Radix portals (sheets, dialogs, selects, tooltips) automatically themed whenever `.mk-student` is mounted, with **zero spillover** into landing, auth, or admin.

### 4.2 Colour Palette (Aligned Across Light & Dark Modes)

| Role | Light Mode | Dark Mode | Usage & Contrast Note |
| --- | --- | --- | --- |
| Primary Brand (fixed) | **`#123D29`** | `#E4F2DF` (text/action fill) / `#123D29` (wallet hero card) | Signature Mom's Kitchen Deep Green |
| Primary Hover | `#1B5038` | `#F5DF83` or `#D2E9CA` | Button hover / pressed |
| App Canvas | `#FAF8EF` (Warm Cream) | `#0F1A14` (Deep Pine Night) | Soft food-brand warmth, never sterile grey |
| Elevated Card Surface | `#FFFFFF` | `#18271F` | Clean contrast above canvas |
| Soft Tint / Active Chip | `#E4F2DF` (Mint) | `#22382C` | Active nav pill, dietary/veg tags, soft cards |
| Warm Accent (Gen-Z Pop) | `#F5DF83` (Butter) | `#F5DF83` (with `#123D29` ink) | Active meal dot, subtle highlights, Wrapped badge, expiry nudge |
| Primary Text | `#123D29` | `#F2F6F0` | ≥ 11:1 contrast on light canvas / ≥ 12:1 on dark |
| Muted Text | `#526557` | `#B8CAB9` | ≥ 5.4:1 contrast on light, ≥ 7.5:1 on dark (matches admin contrast fix) |
| Border / Hairline | `#D8E4DA` | `#2E4436` | Subtle structure without heavy boxes |
| Success | `#1E6B42` (bg `#E6F4EC`) | `#8BD4A4` (bg `#1B3526`) | Used, Paid, Active, Verified |
| Warning | `#895600` (bg `#FDF3D1`) | `#F5DF83` (bg `#332B12`) | Grace period, Expiring soon, Offline, Pending |
| Destructive / Alert | `#9E3024` (bg `#FCEAE7`) | `#FFAC99` (bg `#3A1F1B`) | Expired, Holiday closed, Denied scan, Unpaid |
| Info / Announcement | `#1B5038` / `#E4F2DF` | `#22382C` / `#E4F2DF` | General notices stay on-brand (no jarring `#2563EB` blue bars!) |

> **Eliminate off-brand rainbow colours:** Retire `PLAN_COLORS` purple/indigo/blue/fuchsia gradients inside the student portal. Render plan pills cleanly in Deep Green, Mint, Butter, or neutral bordered pills.

### 4.3 Typography

- **Headings / Numbers / Wallet Card:** `MK Space Grotesk` (`font-display`), tight tracking (`-0.03em` to `-0.04em`), `tabular-nums` for times, counts, prices, and countdowns.
- **Body / Controls / Menus:** `MK Plus Jakarta Sans` (`font-sans`), generous `1.5` line height.
- **Occasional Gen-Z Brand Accent:** `MK Caveat` (`--mk-font-accent`) — used **sparingly** (e.g., handwritten-style micro-note on greeting like *"ready for dinner?"*, birthday card, or Wrapped card). Never for critical data, buttons, or forms.
- **Type Scale (Mobile-first `clamp()`):**
  - Page `<h1>`: `clamp(1.65rem, 4vw, 2.25rem)`, weight `700`
  - Section `<h2>`: `1.125rem–1.25rem`, weight `650`
  - Card title `<h3>`: `1rem`, weight `650`
  - Body: `0.9375rem` (15 px)
  - Meta / labels: `0.75rem–0.8125rem` (never smaller than `11 px` for badges; body text never below `13 px`)

### 4.4 Shape, Elevation & Subtle Motion

- **Radii:** Cards `1.125rem–1.25rem` (`18–20 px`), Wallet QR card `1.5rem–1.75rem` (`24–28 px`), buttons/filter chips `9999px` (pill, matching landing/auth!), inputs `0.75rem` (`12 px`).
- **Elevation:** Flat bordered surfaces + one soft tinted shadow (`0 10px 30px -12px rgb(18 61 41 / 14%)`) reserved strictly for the **Digital Meal Pass wallet card** and floating bottom bar.
- **Spacing:** `4 px` base scale; mobile horizontal gutter `16 px`, card padding `16–20 px`, vertical stack gap `16 px`, bottom clearance `calc(5.5rem + env(safe-area-inset-bottom))` so content never hides behind the bottom bar.
- **Motion:** Subtle, purposeful `160–280 ms` transitions with `cubic-bezier(0.2, 0.7, 0.2, 1)`. Press scale `0.98` on primary pills. Respect `prefers-reduced-motion: reduce` globally (no bounce, ping, confetti, or slide transitions).

### 4.5 Brand Voice (Subtle Gen-Z, Zero Cringe)

| Old Copy | Proposed Copy |
| --- | --- |
| `"Your Pass / Scan at counter"` | `"Tonight's Pass · Show at counter"` (dynamic meal name) |
| `"Fresh & Hygienic"` | `"Served hot today"` (or diet badge `Veg` / `Non-Veg`) |
| `"My Plan / Account"` | `"Plan"` & `"Profile"` |
| `"Historical Check-in Scan logs"` | `"Recent check-ins"` |
| `"Contact admin to renew before it expires."` | `"Renew before 29 Dec to keep meals uninterrupted."` + **Renew plan →** |
| `"No menu items added yet."` | `"Menu dropping soon — check back shortly."` |
| `"My Food Journey 🏆"` | `"Your Kitchen Wrapped"` |
| `"POWERED BY MESSMATE CORE"` | `"Mom's Kitchen · Guest Pass"` |

---

## 5. Navigation & Application Shell

Unlike the admin dashboard (which uses a 260 px deep-green sidebar with 18 operational links), the student app uses a **lightweight, thumb-friendly consumer app shell** (`StudentShell.tsx`):

```
MOBILE (< 1024 px)                   DESKTOP (≥ 1024 px)
┌─────────────────────────┐          ┌────────────────────────────────────────────┐
│ [Crest] Mom's Kitchen   │          │ [Crest] Mom's Kitchen   Home Pass Meals Plan│
│         [Bell] [Avatar] │          │                         [Theme] [Bell] [AV]│
├─────────────────────────┤          ├────────────────────────────────────────────┤
│                         │          │                                            │
│  Single-column content  │          │    Centred container (max-w-5xl / 64rem)   │
│  (comfortable gutters)  │          │    Clean 2-column bento layout where apt   │
│                         │          │                                            │
├─────────────────────────┤          └────────────────────────────────────────────┘
│ Home  Meals [QR] Plan Me│
└─────────────────────────┘
```

- **Top Bar (`StudentTopBar`, `56–60 px` sticky):**
  - Left: Compact circular Mom's Kitchen crest (`32 px`) + `"Mom's Kitchen"` wordmark on desktop / subtle page context on mobile.
  - Right: Alerts bell button (`44×44 px`, shows subtle butter dot when active announcements/holidays exist — opens clean Alerts Drawer/Sheet instead of pushing the page down!), Theme toggle (`44×44 px`), Student Avatar (`40×40 px` inside `44×44` target linking to `/member/profile` — **no phone number printed in the header!**).
  - Offline strip: Shown **only** when `!isOnline`, slim warm amber pill bar right under the header.
- **Mobile Bottom Navigation Bar (`< 1024 px`, 5 destinations max):**
  1. **Home** (`Home` icon) → `/member`
  2. **Meals** (`UtensilsCrossed` icon) → `/member/menu`
  3. **Pass** (elevated subtle Deep Green pill with `QrCode` icon, `52×44+ px`) → `/member/pass` — **always 1 thumb-tap away!**
  4. **Plan** (`CreditCard` icon) → `/member/plan`
  5. **Profile** (`User` icon) → `/member/profile`
  - Frosted surface (`backdrop-blur`), `border-top`, `padding-bottom: env(safe-area-inset-bottom)`, clear active pill + `aria-current="page"`.
- **Desktop Top Navigation (`≥ 1024 px`):**
  - Clean centred pill nav inside the top bar (no sidebar!). Content max-width `68rem` (`1088 px`) — spacious, editorial, and feels like a modern consumer web app (Linear/Swiggy/Apple-inspired restraint).
- **Skip Link:** `"Skip to main content"` visible on keyboard focus (matching admin shell).
- **No auto-redirect jump:** Keep `/member` on Home by default. Instead, when a meal window is currently live, elevate the **live Wallet Pass card right at the top of Home** with a `"Show QR →"` button so scanning takes 1 tap without surprising page jumps.

---

## 6. Student Dashboard Overview (`/member`)

Purpose: Answer the student's **three daily questions in 2 seconds**: *"Can I eat right now? What's on the menu? Is my plan okay?"*

### 6.1 Layout Hierarchy (Mobile Single-Column / Desktop Asymmetric Bento)

1. **Personal Greeting Header (`<h1>`):**
   - Time-aware greeting in `Space Grotesk` (`"Good morning, Aarav"`, `"Hey Aarav"`, `"Evening, Aarav"` — using first name from `me.name`).
   - Subtle `Caveat` micro-line beneath, driven strictly by real state (e.g., live meal open → *"Dinner is live till 10:00 PM"*; closed → *"Next up: Breakfast at 7:00 AM"*; on vacation → *"Meals paused today"*).
   - Right-aligned subtle date (`Sun, 27 Dec · IST`).
2. **Urgent / Priority Banner Slot (Max 1 compact card at a time):**
   - Precedence order:
     1. Today's active **Holiday Closure** (blocking meals)
     2. **Account locked / Expired / Payment pending** (`"Plan ended"` / `"Due ₹X"` + Renew CTA)
     3. **Expiring soon** (`left >= 0 && left <= 5`, `"Ends today"` or `"X days left"` + Renew CTA)
     4. **Birthday card** (only on real `me.dob` match, tasteful Butter + Deep Green brand styling, optional reduced-motion-safe confetti button)
     5. **General announcements** live inside the Bell Alerts sheet (plus a single slim pill `"1 kitchen notice · View"` if active, so they **never** bury the pass!).
3. **Hero Digital Wallet Pass Preview Card (Deep Green `#123D29`):**
   - Shows plan label (`Full Board`), status dot (`Active` / `Grace` / `Paused` / `Locked`), diet badge (`Veg`/`Non-Veg`/`Both`), live/next meal pill (`Dinner · Live now` or `Next · 7:00 AM`), compact inline today's meal dots (`B ✓`, `L ✓`, `D •`), and **one primary Butter `#F5DF83` pill CTA: `Open QR Pass`**.
   - On desktop, placed in the right column (4/12 width) sticky card alongside Today's Menu.
4. **Today's Menu Preview (Core Left Bento, 7–8/12 on desktop):**
   - Shows **active/next meal expanded by default** with crisp dish chips, kitchen note (if any), and serving window (`12:00 PM – 2:30 PM`).
   - Other meals of the day shown as clean compact expandable rows below — zero dead whitespace.
   - `"View 7-day menu →"` links to `/member/menu`.
   - Filtered accurately to `sub.dietType` (showing Veg/Non-Veg labels cleanly if `dietType === "Both"`).
5. **Contextual Rating Nudge (Only if `unratedQ.data.length > 0`):**
   - Compact Mint-tinted card: `"How was today's Lunch?"` + `"Rate"` & `"Skip"` pills (`44 px` tap height). Expanding opens the clean dish-rating drawer/sheet.
6. **Quick Actions Row (4 clean pill/tile shortcuts on mobile):**
   - `Skip a meal` → `/member/menu`
   - `Guest pass` → `/member/pass#guests`
   - `Plan pause` → `/member/menu#vacation`
   - `Kitchen wrapped` → opens `WrappedStatsDialog` (only when `wrappedQ.data?.totalMeals > 0`, otherwise subtle `"Log your first meal"` state!)
7. **Compact Membership Snapshot (Bottom card / desktop sidebar stack):**
   - Days remaining progress bar (`SubscriptionBar` fixed), renewal button when eligible (`left <= 5 || expired`), and link to **Plan details →**.

> **Zero fabrication:** No fake "streak counter", fake "calories", fake "points", or fake "crowd wait time" badges unless backed by real API data.

---

## 7. Digital QR Meal Pass Experience (`/member/pass` & `/guest-pass/$token`)

This is the **signature Apple-Wallet / Google-Wallet inspired moment** of the entire app.

### 7.1 Member Digital Meal Pass Card

- **Visual Structure:**
  - Deep Green `#123D29` outer wallet pass shell with rounded `28 px` corners, subtle notched ticket divider between identity header and QR body, and a crisp **pure white (`#FFFFFF`) QR container** (always white even in Dark Mode so scanners read reliably!).
  - Top header strip: circular Mom's Kitchen crest, `Mom's Kitchen`, student photo/initials, student name, monospace `memberId` (`MK042`), and crisp plan/diet pill (`Full Board · Veg`).
  - **Meal Switcher Segmented Control** (`role="tablist"`, `44 px` tall pills): renders only `sub.meals` (`Breakfast`, `Lunch`, `Dinner`), auto-selecting the **actual active meal from `windowsQ`** (or next upcoming meal today). Each tab shows a tiny status dot (`✓` used, `•` active, pause icon if skipped).
  - **QR Display States (all clearly styled & sized):**
    - *Valid:* High-contrast QR (`size = 220–240 px` scaled fluidly for `320 px` screens with quiet zone margin `2`), rendered in **`#0F2D1F` or `#123D29`** on `#FFFFFF` (note: **~12.4:1 contrast**; verify with physical scanner during QA, fallback `#000000` if needed).
    - *Already used today:* Clean Mint/Success check-in stamp showing scan time from `myLogs` (`"Checked in at 12:42 PM"`). Still lets user peek if needed, or shows clear redeemed card!
    - *Meal skipped:* Warm Butter/neutral card (`"You paused Lunch today"`).
    - *Holiday blocked:* Clear soft alert card showing `data.holidayReason`.
    - *Future plan:* Calendar card showing exact `formatDate(sub.startDate)` and countdown.
    - *Locked (expired / unpaid past grace):* Clear red-tinted lock card with exact reason (`"Plan ended"` or `"Due ₹X"`) and **Request Renewal →** / **Contact Mess Office** button.
    - *Grace period:* Subtle Butter pill badge above QR (`"Grace period · X day(s) left to pay"`).
    - *Offline:* Shows cached QR from `localStorage` with clear `"Offline mode · Cached pass ready"` pill (keeps exact existing caching key `messmate:today:qr_tokens:${userId}` intact!).
    - *Error / 403 MESS_CLOSED:* Clear retry or closure reason message (never silent blank box).
  - **Brightness & Scan Tip:** Helpful micro-note `"Turn brightness up for a quick scan"` (optional Screen Wake Lock / tap-to-enlarge modal — no invasive permissions required; pure frontend enhancement using `navigator.wakeLock` if supported with silent fallback).
  - **Status Footer Pill:** Live dot when online + `"Today's Pass · Valid DD MMM YYYY"` (replaces jargon `"Secure Static QR"` while preserving the static daily token architecture). Note honestly under a small info tooltip/text: *screenshots should not be shared*.

### 7.2 Guest Passes Section (On `/member/pass`)

- Clean tabbed or stacked card below the wallet pass (`id="guests"`).
- Header with **+ Request pass** primary pill CTA (opens a clean bottom sheet / dialog on mobile, inline/dialog on desktop — keeps the Pass screen calm!).
- Form preserves **100% existing fields & API**: Guest Name (optional, defaults `"Guest"`), Date (`min={todayStr}`), Meal selector displaying **live configured price** from `windowsQ` (`guestPrice`), submit button showing exact `₹{price}`, clear note: *"Pay at the mess office counter to activate."*
- **Passes List:** Expanded cleanly (no hidden accordion hiding active passes!) with **Active / Pending** first and **Used / Expired** neatly collapsed under `"Past passes"`. Each ticket card shows:
  - Guest name, formatted date (`27 Dec 2026`), meal window, price (`₹120`), status pill (`Pending payment` / `Active` / `Used` / `Expired`).
  - Actions (`44 px` touch height): **View Ticket** (`<Link to="/guest-pass/$token">`) and **Share on WhatsApp** (when `status === "active"`, using existing `api.whatsapp.com/send` text link).

### 7.3 Shared Public Guest Pass (`/guest-pass/$token`)

- Opts into `.mk-guest-pass` design tokens (`#123D29`, `#FAF8EF`, `MK Space Grotesk` + `MK Plus Jakarta Sans`).
- Adds proper `<h1>` (`"Guest Dining Pass"`), Mom's Kitchen crest header, working router-safe Back button (only when referrer/history exists, otherwise links to `/`), `44×44` theme toggle.
- Styled as a **standalone digital wallet ticket**:
  - Branded Deep Green top header + notched tear line + crisp white QR container (`active`), pulsing amber payment-pending panel (`pending_approval`, keeping exact 5 s auto-polling!), redeemed check stamp (`used`), or expired state (`expired`).
  - Formatted date (`27 Dec 2026` instead of `2026-12-27`), meal timing label, guest name, host member name, price pill.
  - Footer updated from `"POWERED BY MESSMATE CORE"` → **`"Mom's Kitchen · Campus Dining"`**.
  - Removes undefined `animate-spin-slow` class.

---

## 8. Membership & Renewal Experience (`/member/plan`)

- **Hero Membership Card (Deep Green `#123D29`):**
  - Displays real data from `me.subscription`: `planLabel`, `dietType`, included meals (`Breakfast`, `Lunch`, `Dinner`), `pricePerMonth` (`₹4,500 / month`), payment status pill (`Paid` / `Grace period` / `Unpaid`), `amountPaid`, `dueAmount` (when `> 0`), and `renewalCount` (if `> 0`).
  - Includes the **fixed `SubscriptionBar`** (`left < 0` expired, `left === 0` `"Ends today"`, day progress bar in Mint/Butter against Deep Green).
- **Renewal Workflow (`GET /renewals/my`, `POST /renewals/my`):**
  - **Fix perpetual spinner bug:** When `renewalReqQ.data` exists, render a calm **Pending Renewal Request card** showing the requested plan label, requested start date, created timestamp (if present), and `"Pay at the mess office to activate."`
  - **Make renewal reachable anytime near expiry (or expired):** Show `"Request renewal"` button when `expired || left <= 7` (currently `<= 3`; extending the UI threshold to 7 days gives students breathing room without changing backend validation!). Let students compare all active plans from `configApi.listPlans()` as selectable **visual plan cards** (label, meals, diet type, duration in months, `₹/mo`) instead of a cramped dropdown!
  - Preserves exact payload `{ planId, startDate }` and invalidates `["renewal-request"]`.
- **Kitchen Wrapped Teaser Card:**
  - Inline preview card powered by real `membersApi.getMyWrapped(me.memberId)` data (`totalMeals`, `favoriteMeal`, `uniqueDays`, estimated `savings`).
  - Clicking **Open Wrapped** launches the redesigned `WrappedStatsDialog` (Deep Green `#123D29` + Butter `#F5DF83` celebration aesthetic, proper `<DialogTitle>`, subtle `Caveat` accent, reduced-motion safe).
  - Add an honest micro-caption under Estimated Savings: *`Based on ₹120/meal estimate vs. your recorded plan payments.`* (Matches exact backend math `backend/src/routes/members.js:276`!)
  - If `totalMeals === 0`, show an inviting zero-state instead of blank zeros (`"Your stats will appear after your first scanned meal."`).
- **Subscription & Payment History Boundary:** See Section 10.

---

## 9. Meal Schedule & Meal History (`/member/menu`)

Uses **segmented sub-views** (`Menu` | `Vacation` | `History`) so students have one calm food-focused hub!

### 9.1 Weekly Menu & Single-Meal Skip Planner (`Menu`)

- **Horizontal 7-Day Date Strip** (today + next 6 days, `44 px+` snap-scrollable day pills showing weekday + date + dot indicator if any meal is skipped).
- Fetches real data via `menusApi.list({ startDate: todayStr, endDate: addDaysISO(todayStr, 6) })` and `skipsApi.listMySkips(todayStr, addDaysISO(todayStr, 30))`.
- For the selected day, renders **Breakfast, Lunch, Dinner cards**:
  - Serving time window (IST, from `windowsQ`) + live badge when active.
  - Dish chips filtered to `sub.dietType` (showing Veg / Non-Veg sub-groups cleanly when `Both`) + kitchen notes.
  - **Surfaces the existing dead-code `POST /skips/toggle` feature!** For meals included in `sub.meals` on upcoming slots:
    - Shows an accessible Switch / toggle (`"Going"` / `"Skipped"`).
    - Respects the **exact 12-hour IST cut-off** (`getIsLocked(date, meal)`): if locked, disables the toggle and displays a concise helper (`"Locked · <12h to meal"`).
    - If a holiday blocks that meal, clearly marks `"Kitchen closed"`.
    - Handles API errors (e.g., `CUT_OFF_EXPIRED`) gracefully with rollback + inline/toast feedback.

### 9.2 Vacation Mode (`Vacation`)

- Clean explainer card noting the exact backend rules: **minimum 2 days**, **starts tomorrow or later**, **cannot exceed current plan end date (`formatDate(sub.endDate)`)**.
- Date pickers with live client validation (day count preview pill, e.g., `"3 days · 9 meals paused"` calculated accurately from `sub.meals.length`).
- **Upcoming Paused Days list (Fixes existing bugs!):**
  - Groups contiguous multi-day skips into **Vacation blocks** (`"29 Dec – 31 Dec · 3 days"`) with a **Cancel vacation** confirmation dialog calling `setVacation(start, end, true)` (where `end > start`, satisfying backend validation!).
  - Renders single isolated skipped days with the **exact skipped meal names** (never hardcoded `"All Meals"`) and cancels individual unlocked meals via `toggleSkip(date, meal, false)`.

### 9.3 Meal Attendance & Scan History (`History`)

- **Uses existing self-accessible `usageApi.forMember(me.memberId, { from, to })`** (last 30 days) — **no backend changes needed!**
  - Shows a clean visual 30-day attendance grid / compact daily list (date + B / L / D filled dots for meals actually eaten). Zero fabricated totals — counts derived strictly from returned rows.
- **Recent Check-ins list (`scanApi.logs({ limit: 50 })`):**
  - Filter pills: `All` | `Allowed` | `Denied`.
  - Clean row layout: meal icon + name, formatted timestamp (`27 Dec, 12:42 PM`), status pill (`Allowed` in Mint/Green, `Denied` in Soft Red with clear human-readable `denialReason`).

---

## 10. Payment and Transaction History

**Critical Honesty Requirement (Verified in Backend):**
- `GET /payments` in `backend/src/routes/payments.js:8` has `router.use(requireRole("admin"))`.
- `GET /members/:id/history` in `backend/src/routes/members.js:229` has `requireRole("admin")`.
- **No student-facing transaction ledger or invoice endpoint exists in the current backend.**

**Proposed UI on `/member/plan` (Zero Fabrication, Zero 403 Requests):**
1. **Current Cycle Payment Summary Card** (100% real data from `me.subscription`):
   - Plan fee (`pricePerMonth`), Amount recorded as paid (`amountPaid`), Outstanding balance (`dueAmount`), Status (`Paid` / `Grace period` / `Unpaid`), Plan validity dates, and Renewals completed (`renewalCount`).
2. **Clear Transactions Info Panel:**
   - States plainly: *"Detailed payment receipts and past plan invoices are maintained at the mess office."*
   - Provides a direct **Contact Mess Office** button (using real `configApi.getBrandConfig().contactNumber` when configured) and link to `/refunds` (Refund Policy).
3. **Optional Future Backend Enhancement Note (Out of Scope for This Phase):**
   - When the backend team chooses to add a self-scoped `GET /payments/my` endpoint (filtering `WHERE member_id = req.user.sub`), a `PaymentLedgerCard` slot is already planned in `components/student/plan/`. It will **not** be implemented or mocked in this frontend-only phase.

---

## 11. Student Profile and Account Settings (`/member/profile`)

**Critical Honesty Requirement:** `PUT /members/:id` is `requireRole("admin")`, so students **cannot** self-edit name, email, mobile, college, DOB, or profile photo without backend changes.

### 11.1 Sections

1. **Student Identity Header:**
   - Large accessible avatar (`ImagePreview` upgraded with `<button>` trigger), full name, `memberId` badge (`MK042`) with 1-tap **Copy ID** button (helpful at the mess office!), email with `Verified` Mint badge, and current plan badge.
2. **Personal Details (Read-Only List):**
   - Clean label-value rows: `Full name`, `Member ID`, `Email`, `Mobile`, `College`, `Date of birth`, `Member since` (`formatDate(me.createdAt)`).
   - Footer note + action: *"Spotted a typo? Ask the mess office to update your details."* → dialable `tel:` link if `brandConfig.contactNumber` exists.
3. **App Preferences:**
   - **Appearance:** Clean Light / Dark segmented switch (persists via existing `localStorage.theme` + View Transition fade, respects reduced motion).
   - **Push Notifications:** Real status readout (`Enabled` / `Not enabled` / `Blocked in browser` / `Unsupported`) with working **Enable** (`checkAndRegisterPush`) and **Disable** (`pushApi.unsubscribe` + browser `subscription.unsubscribe()`) controls!
4. **Security:**
   - **Reset Password:** Direct link to existing `/forgot-password` flow with clear micro-copy (*"We'll email a reset link to your registered address"*). No fake inline password form calling an admin endpoint.
5. **Help, Support & Policies** (see Section 12).
6. **Sign Out:** Dedicated button at bottom opening a calm `ConfirmDialog` (prevents accidental tap-outs while standing in a meal queue!), calling existing `logout()` and redirecting to `/login`.

---

## 12. Existing Support and Notification Features

- **Active Notices & Holiday Alerts (`notificationsApi.list()`):**
  - Instead of dumping tall blue/red boxes above every tab, render:
    1. **Holiday closures affecting today** directly on Home & Pass (on-brand Deep Red tint, never harsh raw `#DC2626` banner bars) listing exact blocked meals.
    2. **General notices** in a dedicated **Alerts Drawer/Sheet** opened from the Top Bar bell icon (shows subtle Butter unread dot based on `localStorage` seen-IDs per member, client-side only), plus a single compact pill on Home when active notices exist.
- **Push Permission Banner (Non-Intrusive):**
  - Remove the loud purple/indigo `indigo-600` card from above every tab.
  - Surface a **single compact, dismissible Mint card** on Home (only if `Notification.permission === "default"` and not dismissed), and keep permanent control inside **Profile → Push Notifications**.
- **Kitchen Support & Info (`configApi.getBrandConfig()` — public, real!):**
  - Display configured **Opening hours**, **Location / Address**, **Phone number** (`tel:` link), **Instagram / Facebook links** (rendered strictly when non-empty in DB — matching landing-page honesty!).
  - If brand config fails or fields are blank, hide empty rows gracefully with no fabricated placeholders.
- **Legal / Policy Links:** Link directly to existing `/privacy`, `/terms`, and `/refunds`.

---

## 13. Light and Dark Mode

- **Persistence:** Reuse existing `localStorage.getItem("theme")` and `.dark` class on `<html>` (zero flash on load, already handled in `__root.tsx`).
- **Surface Discipline:**
  - Light: Cream `#FAF8EF` canvas, pure White `#FFFFFF` cards, Mint `#E4F2DF` tints, Deep Green `#123D29` text & wallet hero.
  - Dark: Deep Pine `#0F1A14` canvas, `#18271F` cards, `#2E4436` borders, `#F2F6F0` text, `#B8CAB9` muted text. **The Wallet Pass hero retains its signature rich `#123D29` brand card surface** with a subtle `#2E4436` hairline rim so it looks luminous and unmistakable in dark mode.
- **QR Scan Safety in Dark Mode:** The QR code box itself **always stays pure `#FFFFFF`** with a dark quiet zone inside, ensuring reliable optical scanning in dimly lit dining halls.
- **Theme Transition:** Reuse `ThemeToggle`'s `transition="fade"` mode (consistent with admin dashboard) and disable animations under `prefers-reduced-motion`.
- **Contrast Guarantee:** Every text/background pair verified ≥ `4.5:1` (`AA`) for normal text and ≥ `3:1` for large text and UI borders in both light and dark themes.

---

## 14. Mobile-First Responsive Design

| Breakpoint | Shell & Navigation | Layout Pattern | Key Safeguards |
| --- | --- | --- | --- |
| **`320–359 px`** (Small phone) | Top bar + fixed 5-item bottom nav (`Home`, `Meals`, `Pass`, `Plan`, `Me`) | Single-column stack; QR scales cleanly to `184–200 px` | No wrapping nav labels, no overflow, `44 px` tap height |
| **`360–639 px`** (Standard phone, primary target) | Top bar + fixed bottom nav + safe-area insets | Single-column; horizontal snap scroll for 7-day menu strip | Primary actions reachable with thumb in lower half |
| **`640–1023 px`** (Large phone / Tablet) | Top bar + bottom nav (compact centred max `600 px` bar) | Balanced 2-column grid for menu/quick-actions and guest passes | Avoid stretched full-width QR cards |
| **`1024–1279 px`** (Laptop / Desktop) | Sticky top bar with inline pill nav (no bottom bar, no sidebar) | Centred `max-w-5xl` container; 2-column Home bento (7/5 split) | Comfortable reading measure (`≤ 65 ch`) |
| **`1280–1920 px`** (Large desktop) | Same clean top nav | Centred `max-w-6xl` (`68–72rem`), generous Cream margins | Never sprawls edge-to-edge |
| **Short / Landscape (`844×390`)** | Compact header, scrollable body | QR card fits neatly without trapping scroll | Respects `100svh` & virtual keyboard scroll margin |

- **Safe areas:** Handle `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` for iOS PWA & Capacitor Android (`frontend/android`).
- **Pull-to-refresh compatibility:** Keep global `PullToRefresh` working cleanly without intercepting horizontal day-chip scrolling.

---

## 15. Reusable Component Architecture

All new student components live under **`frontend/src/components/student/`** (mirroring `components/landing/`, `components/auth/`, and `components/admin/`).

```
frontend/src/components/student/
├── student.css                  # Scoped .mk-student & .mk-guest-pass tokens/styles
├── StudentShell.tsx             # Auth/verification guard, top bar, bottom nav, offline bar, Alerts sheet
├── StudentNav.tsx               # Shared 5-item destination config (desktop pills + mobile bottom bar)
├── AlertsSheet.tsx              # Drawer/sheet for active announcements & holiday notices + unread tracking
├── StudentStatusPill.tsx        # Unified semantic status badge (Active, Grace, Paused, Locked, Used, Denied)
├── StudentSkeleton.tsx          # Content-shaped reduced-motion-safe skeletons (replaces fullscreen splash inside app)
├── QueryNotice.tsx              # Consistent inline error/retry state for individual queries
├── WalletPassCard.tsx           # Signature Deep Green digital pass card (compact preview + full QR modes)
├── MealQRView.tsx               # Upgraded QR presentation wrapping existing token/cache logic
├── GuestPassSection.tsx         # Guest pass request dialog/sheet + active/past ticket list
├── MenuDayStrip.tsx             # 7-day horizontal date selector with skip dots
├── MealScheduleCard.tsx         # Meal card with diet-filtered dishes, timings & 12h-locked skip switch
├── VacationPlanner.tsx          # Date-range vacation form + grouped block/single-day cancel fix
├── MealHistoryView.tsx          # 30-day usage grid (`usageApi.forMember`) + filterable scan log feed
├── FeedbackPrompt.tsx           # Refactored rating nudge & accessible dish-rating sheet/card
├── RenewalSheet.tsx             # Visual plan-card selector + renewal request form & pending card
├── WrappedDialog.tsx            # Re-skinned Mom's Kitchen Wrapped modal (proper DialogTitle/Description)
├── SupportCard.tsx              # Real contact/hours/social card fed by `configApi.getBrandConfig()`
└── utils.ts                     # Student helpers (IST greeting, next meal window, contiguous skip grouping, expiry state)
```

- **State & Data Hooks:**
  - Keep React Query keys consistent (`["member", id]`, `["windows"]`, `["plans"]`, `["brand-config"]`, `["menus", ...]`, `["my-skips"]`, `["my-logs"]`, `["my-usage", id]`, `["my-guest-passes"]`, `["renewal-request"]`, `["unrated-meals"]`, `["notifications-active"]`, `["my-wrapped", id]`, `["qr-token-daily", id]`).
  - Gate queries by active screen / enabled state where sensible (e.g., poll `scanApi.logs` only when viewing Home/Pass/History and tab is visible; fetch `plansQ` only on Plan / Renewal sheet).
  - Reuse shared `components/ui/` primitives (`Button`, `Dialog`, `Sheet`, `Drawer`, `Switch`, `Skeleton`, `Badge`, `Input`, `Label`) and `lucide-react` icons.

---

## 16. Loading, Empty, Error and Success States

| Surface | Loading | Empty | Error | Success / Action Feedback |
| --- | --- | --- | --- | --- |
| Whole student shell | Branded content-shaped skeleton (not repeated green splash after initial load) | N/A | Friendly card with **Retry** + **Sign out** escape | Immediate render of cached member data |
| Digital QR Pass | Fixed-size shimmer square (prevents CLS) | `"No active pass for {meal}"` | `MESS_CLOSED` holiday explanation or `"Couldn't refresh pass"` + **Retry** + offline cached fallback | Live dot + `"Pass ready"` (never noisy toast) |
| Today's / 7-Day Menu | 3 meal-card skeletons | `"Menu dropping soon — check back shortly."` | Inline retry card without breaking QR | Clear active meal highlight |
| Meal Skip Toggle | Subtle switch spinner (optimistic rollback on error) | N/A | Clear message (e.g., 12 h cut-off message) + revert | Crisp toast (`"Paused Dinner · 29 Dec"`) |
| Vacation Planner | Small list skeleton | `"No upcoming pauses planned."` | Inline validation (≥ 2 days, tomorrow+, ≤ plan end) | Toast + grouped block immediately appears |
| Guest Passes | Ticket card skeletons | `"No guest passes yet — invite a friend anytime."` | Inline error + Retry | Toast `"Request sent · Pay at counter"` + appears at top |
| Meal History & Logs | Row skeletons | `"No check-ins recorded yet."` | Inline error + Retry | Clear Allowed/Denied counts derived from loaded rows |
| Renewal Request | Plan card skeletons | Shows active plans | Inline error message inside sheet | Calm `"Renewal requested"` card with **Clock** icon (no spinner!) |
| Ratings Feedback | Hidden until loaded | Hidden when none unrated | Inline error; keeps entered stars/text | Toast `"Thanks for rating today's meal!"` & smoothly dismisses |
| Alerts / Brand Support | Subtle skeleton inside sheet | `"You're all caught up — no active notices."` | Hides unavailable rows gracefully | Unread dot clears after opening sheet |
| Push Notifications | Busy toggle state | Status `"Not enabled"` | Explains how to re-enable in browser settings | Toast `"Alerts turned on"` / `"Alerts turned off"` |
| Offline Banner | N/A | Hidden when online | Warm amber slim bar `"Offline · Showing saved pass"` | Clears silently when back online |

---

## 17. Files Requiring Modification

### New Files
- `docs/student-dashboard-redesign-plan.md` *(this document)*
- `frontend/src/components/student/*` *(all modular files listed in Section 15)*
- `frontend/src/routes/member.tsx` *(shared student layout route with auth & email-verification guards)*
- `frontend/src/routes/member/pass.tsx`
- `frontend/src/routes/member/menu.tsx`
- `frontend/src/routes/member/plan.tsx`
- `frontend/src/routes/member/profile.tsx`

### Modified Files
- `frontend/src/components/brand-tokens.css` — add `body:has(.mk-student), .mk-guest-pass` to token scope selector (single-line additive change, zero visual impact on landing/auth/admin).
- `frontend/src/routes/member/index.tsx` — replace 1,579-line monolith with clean Home overview composition.
- `frontend/src/routes/guest-pass.$token.tsx` — redesign public ticket page with `.mk-guest-pass` tokens, Mom's Kitchen branding, formatted date, `<h1>`, router navigation, accessible buttons.
- `frontend/src/components/messmate/QRCanvas.tsx` — accept optional `windows`, `variant`, and `meal` metadata props while preserving existing default behaviour & offline cache keys (keep fully backward-compatible if referenced elsewhere).
- `frontend/src/components/messmate/SubscriptionBar.tsx` — fix `left === 0` off-by-one (`expired = left < 0`, `"Ends today"`), support student token styling.
- `frontend/src/components/messmate/ImagePreview.tsx` — wrap clickable `<img>` in keyboard-accessible `<button>` with `aria-label`.
- `frontend/src/components/messmate/ThemeToggle.tsx` — add `aria-label` matching `title` (accessibility improvement across app).
- `frontend/src/components/messmate/MemberExtras.tsx` — re-export or update `WrappedStatsDialog` to fix missing `<DialogTitle>`/`<DialogDescription>` and match `#123D29` / `#F5DF83` palette.
- `frontend/src/components/messmate/PwaSplashLoader.tsx` — optionally align `#0e4b3c` → `#123D29` (confirm if desirable; `__root.tsx` inline splash left untouched or aligned identically).
- `frontend/src/routeTree.gen.ts` — auto-regenerated by TanStack Router plugin during dev/build.

### Strictly Untouched Files
- All `backend/**` files, migrations, schemas, cron jobs, queues, Redis caches.
- `frontend/src/lib/messmate/api.ts`, `auth.ts`, `types.ts`, `offlineSync.ts`, `useSSE.ts`.
- All `frontend/src/routes/admin*.tsx`, `components/admin/**`, `routes/staff/scanner.tsx`.
- All `frontend/src/routes/index.tsx`, `components/landing/**`, `routes/login.tsx`, `register.tsx`, `forgot-password.tsx`, `reset-password.tsx`, `components/auth/**`.
- `package.json`, `package-lock.json`, `vercel.json`, `capacitor.config.ts`, `android/**`, `.env*`.

---

## 18. Potential Regression Risks & Mitigations

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| **Offline QR token stops loading or changes cache key** | High impact | Preserve exact `localStorage` key `messmate:today:qr_tokens:${userId}`, `staleTime`, `visibilitychange` refresh, and fallback logic byte-for-byte. Test with browser offline mode enabled. |
| **QR contrast issue on physical scanner hardware** | Medium | `#123D29` on `#FFFFFF` gives ~12.4:1 contrast, but confirm on actual phone/scanner camera before production. Keep pure `#FFFFFF` QR background in both light & dark modes and provide a quick fallback flag to `#0F172A` / `#000000`. |
| **Shared `components/messmate/` changes affecting Admin or Staff** | Medium | Changes to `ThemeToggle`, `ImagePreview`, and `SubscriptionBar` are additive/accessibility fixes only. Verify Admin & Staff views visually in regression pass. |
| **Student route refactor breaks bookmarks / push URLs** | Low | Keep `/member` as canonical index route and `/guest-pass/$token` unchanged. All login redirects and push URLs remain valid. |
| **`body:has(.mk-student)` leaks styles to landing/auth/admin** | Low | Selector strictly scopes styles while `.mk-student` is mounted; Radix portals unmount cleanly on navigation. |
| **`toggleSkip` 12h cut-off mismatch with server clock** | Medium | Use server-returned error message (`CUT_OFF_EXPIRED`) authoritatively; treat client `getIsLocked` as a UX hint only. |
| **Single-day vacation cancel fails** | High (existing bug!) | Group contiguous ranges (`end > start`) for `setVacation(..., cancel: true)` and route single-day cancellations through `toggleSkip` per meal. Verify against real Express endpoint. |
| **Push unsubscribe fails if no SW subscription exists** | Low | Guard with `registration?.pushManager?.getSubscription()` null check and clear UX messaging. |
| **Route bundle size growth** | Low | Lazy-load `WrappedDialog`, `MealHistoryView`, `VacationPlanner`, and `EmailVerificationPanel`. No new npm dependencies required! |

---

## 19. Accessibility and Performance

### 19.1 Accessibility (WCAG 2.1 AA Target)
- Exactly **one `<h1>`** and logical `<h2>`/`<h3>` hierarchy on every student route and `/guest-pass/$token`.
- `<main>`, `<header>`, `<nav aria-label="...">`, skip-to-main link, and `aria-current="page"` on active navigation items.
- **Minimum `44 × 44 px` touch targets** across all buttons, tab pills, day chips, switches, rating stars, and icon controls.
- Full keyboard navigation: visible `3 px` focus rings, `role="tablist"`/`role="tab"`/`aria-selected` on segmented controls, Escape dismissal and focus return on all dialogs/sheets, accessible `<button>` trigger on `ImagePreview`.
- Explicit `aria-label` on Theme Toggle, Alerts Bell, Logout, Copy ID, and star rating controls (`"Rate Dal Tadka 4 out of 5"`).
- Every dialog/sheet includes `<DialogTitle>` and `<DialogDescription>` (using `sr-only` when visually redundant).
- Colour never carries meaning alone — statuses pair colour with crisp icons & text (`Used`, `Paused`, `Allowed`, `Denied`, `Paid`, `Grace`, `Locked`).
- `prefers-reduced-motion: reduce` disables confetti, pulses, bounces, and sheet/page transitions.

### 19.2 Performance
- **Zero new dependencies** — uses existing Lucide icons, Radix primitives, TanStack Query, Tailwind v4, `qrcode`, and self-hosted local fonts.
- **Route-level code splitting** via nested routes under `/member` + lazy `WrappedDialog` & `EmailVerificationPanel`.
- **Smart polling:** Only poll `scanApi.logs` when on Home/History (and `document.visibilityState === "visible"`). Keep `qr-token-daily` cached for 6 h + offline fallback.
- **Layout stability (CLS ≈ 0):** Reserve fixed dimensions for QR canvas container, avatar, skeleton rows, and bottom nav bar.
- **Image hygiene:** Lazy-load avatars with `object-cover` and crisp fallback initials; never download oversized images unnecessarily.

---

## 20. Testing Strategy and Acceptance Criteria

### 20.1 Implementation Verification Plan (After Approval)
1. **Static checks:** `npx tsc --noEmit`, ESLint on all created/modified student files, Prettier formatting, `git diff --check`, and `npm run build:frontend` (both client & SSR bundles).
2. **Real backend integration pass** (disposable local PostgreSQL + Redis + Express, mirroring Phase 3 QA):
   - Unverified student login → `EmailVerificationPanel` gate → OTP verify → lands on `/member`.
   - Active student → Home bento, live meal detection, diet-filtered menu, rating submit (including anonymous toggle).
   - QR Pass → auto-selected meal from real `windows`, meal switching, **offline mode cached QR**, `MESS_CLOSED` holiday blocking, skipped meal block, future plan state, unpaid grace period state, expired locked state.
   - Guest Pass → request new pass (live price), pending cash badge, admin approval, `/guest-pass/$token` 5 s live polling transition to QR, WhatsApp share link, used/expired states.
   - Meals & Vacation → 7-day menu browsing, single-meal `toggleSkip` (unlocked succeeds, < 12 h blocked), multi-day vacation booking, **cancel contiguous block AND cancel single isolated day** (fixing existing 400 bug!).
   - Meal History → 30-day `usageApi.forMember` view + `scanApi.logs` filtering (`All` / `Allowed` / `Denied`).
   - Plan & Renewal → accurate `left === 0` (`"Ends today"`), plan card selection, submit renewal request, calm pending card (no spinner!), Wrapped dialog (with zero-meal and populated states).
   - Profile → read-only identity rows, Copy ID, Light/Dark persistence, Push subscribe/unsubscribe states, Forgot Password link, Brand Config support contact (populated & empty states), Logout confirmation.
   - Cross-surface regression → verify Landing, Login, Admin Dashboard, and Staff Scanner have zero unexpected style leakage or breakage.
3. **Visual & responsive matrix (Playwright / headless Chrome):**
   - Viewports: `320 × 640`, `360 × 800`, `390 × 844`, `430 × 932`, `768 × 1024`, `1024 × 768`, `1280 × 800`, `1440 × 900`, `1920 × 1080`, plus `844 × 390` landscape.
   - Both **Light** and **Dark** themes on all 5 student views + `/guest-pass/$token`.
   - `200%` root font-size reflow check at `360 px` and `1440 px`.
   - Automated `axe-core` scan (`wcag2a`, `wcag2aa`, `wcag21aa`) on all views + open dialogs/sheets.
4. **Physical device / staging checks (before production release):**
   - Physical QR scanner camera readability test with `#123D29` vs `#000000` QR modules in light & dark mode.
   - iOS Safari PWA safe-area insets & pull-to-refresh gesture feel.
   - Capacitor Android WebView & native push permission flow.

### 20.2 Acceptance Criteria

- [ ] Computed primary brand colour is strictly **`#123D29`** on `.mk-student` & `.mk-guest-pass`, using `MK Space Grotesk` + `MK Plus Jakarta Sans` (+ tasteful `MK Caveat` accent).
- [ ] All 5 student destinations (`/member`, `/member/pass`, `/member/menu`, `/member/plan`, `/member/profile`) and `/guest-pass/$token` share one cohesive consumer-app design language — clearly distinct from the Admin Dashboard.
- [ ] Zero fabricated stats, payment records, past subscription histories, absence credits, or fake profile-editing forms.
- [ ] Every existing student API workflow (QR pass + offline cache, menu, ratings, skips, vacation, guest passes, renewals, wrapped, alerts, push, email verification, auth) functions identically or fixes a documented bug.
- [ ] Single-day skip cancellation, `Renewal Requested` spinner, `left === 0` expiry label, QR hardcoded hours, duplicate menu keys, and missing dialog titles are all resolved.
- [ ] Zero horizontal overflow across `320–1920 px`, zero `< 44 px` interactive tap targets, exactly one `<h1>` per page, and zero `axe-core` WCAG A/AA violations in Light & Dark modes.
- [ ] Clean `tsc --noEmit`, scoped ESLint/Prettier, and production `build:frontend` pass with zero new dependencies and zero backend/admin/landing/auth regressions.

---

## Decisions Needed Before Starting Implementation

1. **Nested routes vs. single-route query tabs?** Plan recommends nested routes (`/member`, `/member/pass`, `/member/menu`, `/member/plan`, `/member/profile`) for clean code splitting, shareable URLs, and native mobile Back button behaviour. Confirm you prefer nested routes.
2. **QR module colour:** Plan uses Deep Green **`#123D29`** on pure `#FFFFFF` (~12.4:1 contrast). Confirm whether to keep `#123D29` (recommended, verified on physical scanner in QA) or pure black `#000000` for maximum legacy scanner compatibility.
3. **Single-meal skip toggles:** Confirm you'd like us to surface the already-implemented backend endpoint `POST /skips/toggle` on `/member/menu` (replacing the dead code in `member/index.tsx`).
4. **Root PWA splash background:** Should `PwaSplashLoader.tsx` and `__root.tsx` `#0e4b3c` splash background also be aligned to `#123D29` in this phase, or kept untouched?

*Ready for your review and approval before any application code is modified.*
