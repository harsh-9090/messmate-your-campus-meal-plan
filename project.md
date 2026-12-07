# MessMate — Mom's Kitchen (Campus Meal Plan Management)

> **Comprehensive Technical Reference (`project.md`)**
> Full-stack hostel/campus mess management platform with daily QR-based meal attendance, offline-capable staff scanning, subscription & payment ledgers, meal skip/vacation forecasting, guest passes, dish ratings, and multi-channel notifications (Brevo email, Web Push VAPID, Android FCM).

---

## 1. Repository & Workspace Overview

Monorepo managed via npm workspaces (`package.json`):
- **`frontend/`**: TanStack Start (React 19 + TypeScript + Vite + Tailwind CSS v4) web app, PWA, and Capacitor Android wrapper (`com.momskitchen.messmate`).
- **`backend/`**: Node.js ESM + Express API (`messmate-server`), PostgreSQL (`pg`), Redis (`redis` & `ioredis`), and BullMQ background worker.
- **`scratch/`**: Utility/maintenance scripts (`generate_brand_assets.py`, `migrate_and_seed.js`).

### Root Scripts (`package.json`)
- `npm run install:all` — Install dependencies across root, `frontend`, and `backend`.
- `npm run dev` — Run `dev:frontend` and `dev:backend` concurrently.
- `npm run dev:frontend` / `npm run dev:backend` — Start individual dev servers.
- `npm run build:frontend` — Build frontend (`vite build`).

---

## 2. Tech Stack

### Backend (`backend/package.json`)
- **Runtime & Framework**: Node.js (ESM), Express `^4.21.2`
- **Database**: PostgreSQL (`pg` `^8.13.1`) with session timezone forced to `Asia/Kolkata`
- **Cache & Queues**: Redis (`redis` `^5.12.1` for caching/rate-limiting/token blacklisting, `ioredis` `^5.10.1` + `bullmq` `^5.77.0` for `notifications` queue)
- **Auth & Security**: `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `express-validator`
- **Notifications**: Brevo REST API (emails), `web-push` (VAPID Web Push), `firebase-admin` (Android FCM)
- **Media & Scheduling**: `cloudinary` (profile photos), `node-cron` (dev daily jobs), `date-fns`, `compression`, `morgan`

### Frontend (`frontend/package.json`)
- **Framework & Routing**: React `^19.2.0`, TanStack Start (`@tanstack/react-start`), TanStack Router (`@tanstack/react-router`), TanStack Query (`@tanstack/react-query`)
- **State & Storage**: Zustand (`^5.0.13`, persisted to `localStorage` under `messmate-auth-v1`), `idb-keyval` (IndexedDB for offline scanner sync)
- **UI & Styling**: Tailwind CSS `^4.2.1`, Radix UI primitives + shadcn-style components (`components/ui/*`), `lucide-react`, `sonner` (toasts), `framer-motion`, `@react-three/fiber` + `@react-three/drei` + `three` (3D `GhostLoader`), `canvas-confetti`
- **QR, Media & Exports**: `html5-qrcode` (camera scanner), `qrcode` (canvas QR generation), `react-webcam`, `browser-image-compression`, `recharts` (charts), `jspdf` + `jspdf-autotable` (dues PDF export)
- **Mobile / PWA**: Capacitor `^8.4.2` (`@capacitor/android`, `@capacitor/push-notifications`), `public/sw.js`, `public/site.webmanifest`
- **Deployment**: Vercel (`frontend/vercel.json` + `frontend/api/index.js`) or Cloudflare/Node (`frontend/src/server.ts`, `wrangler.jsonc`)

---

## 3. Backend Architecture (`backend/`)

### 3.1 Entrypoints & Process Model
- **`src/index.js`**: Validates env (`src/config/validateEnv.js`), connects PostgreSQL, connects Redis, runs `migrate()` (`src/db/migrate.js` executing `src/db/schema.sql`), starts `node-cron` (`startCron()`), optionally starts the BullMQ worker in-process (`NODE_ENV !== "production"` or `RUN_WORKER === "true"`), and listens on `PORT` (default `4000`).
- **`src/app.js`**: Configures `helmet`, `compression`, `cors` (`CLIENT_ORIGIN`, credentials enabled), `express.json({ limit: "1mb" })`, `cookieParser`, `morgan`, `GET /health`, mounts all 18 route modules under `/api/v1`, and attaches `errorHandler`.
- **`src/worker.js`**: BullMQ `Worker` consuming the `"notifications"` queue (concurrency `5`). Supports standalone execution (`RUN_STANDALONE_WORKER === "true"`).
  - `send-email` job types: `expiring_soon`, `expired`, `password_reset`, `registration_received`, `activation`, `otp`, `guest_pass`, `daily_summary`, `birthday_wish`.
  - `send-push` job types: `member`, `admins_staff`, `admins`, `all_members`.

### 3.2 Environment Variables (`backend/.env.example`)
- **Required** (enforced by `validateEnv.js`): `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- **Recommended** (required in production): `REDIS_URL`, `BREVO_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- **Other**: `PORT`, `NODE_ENV`, `CLIENT_ORIGIN`, `PG_POOL_MAX`, `JWT_QR_SECRET`, `ACCESS_TOKEN_TTL` (`15m`), `REFRESH_TOKEN_TTL` (`7d`), `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL`, `FIREBASE_SERVICE_ACCOUNT_BASE64`, `FRONTEND_URL`, `CRON_SECRET_TOKEN`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `RUN_WORKER`, `RUN_STANDALONE_WORKER`.

### 3.3 Middleware (`backend/src/middleware/`)
- **`authMiddleware.js`**:
  - `verifyToken`: Checks `Authorization: Bearer <token>`, verifies against `JWT_ACCESS_SECRET`, and checks Redis token blacklist (`isTokenBlacklisted`). Sets `req.user` (`{ sub, role, name }`).
  - `requireRole(...roles)`: Enforces `req.user.role` membership (`"admin"`, `"staff"`, `"member"`).
- **`rateLimiter.js`**: In-memory `express-rate-limit` instances:
  - `scanLimiter`: 30 req / 60s
  - `qrLimiter`: 30 req / 60s
  - `authLimiter`: 30 req / 15m
- **`errorHandler.js`**: Masks internal/PostgreSQL errors in production; maps PG `23505` unique violation to `409`/friendly message; exposes stack/details in `development`.

### 3.4 Database Schema (`backend/src/db/schema.sql` & `src/db/index.js`)
PostgreSQL pool (`src/db/index.js`) exports `pool`, `query`, `withTx`, `rowToMember` (reshapes flat `sub_*` columns into nested `subscription` object with computed `dueAmount`), and `stripPassword`.

#### Tables (15 total)
1. **`plans`**: `plan_id` (PK), `label`, `meals` (`TEXT[]`), `price_per_month`, `duration_months` (default 1), `is_active`, `diet_type` (`Veg` | `Non-Veg` | `Both`).
2. **`meal_windows`**: `meal` (PK: `Breakfast` | `Lunch` | `Dinner`), `start_time` (`HH:MM`), `end_time`, `is_active`, `guest_price` (default 120, Breakfast updated to 80).
3. **`members`**: `member_id` (PK, e.g. `MK001`), `name`, `email` (UNIQUE), `mobile`, `college`, `dob`, `password_hash`, `photo_url`, `role` (`admin` | `staff` | `member`), `is_active`, `email_verified`, `is_left`, `left_at`, `left_reason`, `reset_password_token`, `reset_password_expires`, plus denormalized `sub_*` columns (`sub_plan_id`, `sub_plan_label`, `sub_meals`, `sub_start_date`, `sub_end_date`, `sub_is_paid`, `sub_paid_at`, `sub_price_per_month`, `sub_amount_paid`, `sub_renewed_at`, `sub_renewal_count`, `sub_diet_type`).
4. **`subscriptions`** (Option B Ledger): `id` (UUID PK), `member_id` (FK), `plan_id` (FK), `plan_label`, `meals`, `start_date`, `end_date`, `price_per_month`, `amount_paid`, `is_paid`, `paid_at`, `renewed_at`, `status` (`active` | `expired` | `cancelled` | `pending`), `diet_type`.
   - **Trigger**: `trg_sync_member_subscription` (`AFTER INSERT OR UPDATE ON subscriptions`) calls `sync_member_subscription()` to automatically keep `members.sub_*` columns in sync with the latest active/pending/expired subscription.
5. **`renewal_requests`**: `id`, `member_id` (FK), `plan_id` (FK), `start_date`, `status` (`pending` | `approved` | `rejected`), `created_at`, `resolved_at`.
6. **`meal_usage`**: `id`, `member_id` (FK), `date`, `used_breakfast`, `used_lunch`, `used_dinner`, `used_count`, `UNIQUE (member_id, date)`.
7. **`scan_logs`**: `id`, `member_id` (FK `ON DELETE SET NULL`), `member_name`, `meal`, `date`, `ts`, `status` (`allowed` | `denied`), `denial_code`, `denial_reason`, `scanned_by`, `device_info`, `diet_served` (`Veg` | `Non-Veg` | `Both`).
8. **`payments`**: `id`, `member_id` (FK `ON DELETE SET NULL`), `member_name`, `member_mobile`, `plan_id`, `amount`, `method` (`Cash` | `Online` | `UPI` | `Card`), `type` (`initial` | `renewal` | `topup` / `top-up`).
9. **`menus`**: `id`, `date`, `meal`, `diet_type` (`Veg` | `Non-Veg`), `items` (`TEXT[]`), `notes`, `UNIQUE (date, meal, diet_type)`.
10. **`dashboard_notifications`**: `id`, `title`, `content`, `type` (`general` | `holiday`), `holiday_date`, `start_time`, `end_time`, `is_active`, `block_breakfast`, `block_lunch`, `block_dinner`.
11. **`meal_skips`**: `id`, `member_id` (FK), `skip_date`, `meal`, `UNIQUE (member_id, skip_date, meal)`.
12. **`menu_item_ratings`**: `id`, `member_id` (FK `ON DELETE SET NULL`), `date`, `meal`, `dish_name`, `rating` (1–5), `comments`, `is_anonymous`, `UNIQUE (member_id, date, meal, dish_name)`.
13. **`guest_passes`**: `id` (UUID PK), `member_id` (FK `ON DELETE SET NULL`), `guest_name`, `guest_mobile`, `date`, `meal`, `qr_token` (UNIQUE, `gp_*`), `status` (`pending_approval` | `active` | `used` | `expired`), `price`.
14. **`push_subscriptions`**: `id`, `member_id` (FK), `endpoint` (UNIQUE; stores Web Push URL or Android FCM token), `p256dh`, `auth`, `client_type` (`web` | `android`).
15. **`system_settings`**: `key` (PK), `value` (`JSONB`). Stores `brand_config`.

### 3.5 Redis Caching & Security Keys (`backend/src/db/redis.js`)
Gracefully degrades if Redis is offline. Uses Redis Sets (`messmate:group:<group>`) for pattern invalidation without `SCAN` (Upstash compatible):
- `messmate:member:<id>` (10m), `messmate:member:<id>:subscription` (5m)
- `messmate:member:list:*` (2m, group `member:list`)
- `messmate:plan:list` (30m), `messmate:window:list` (30m), `messmate:window:<meal>` (30m), `messmate:brand:config` (1h)
- `messmate:usage:summary:<date>` (1m), `messmate:scan:log:<date>[:<memberId>]` (2m), `messmate:scan:denials:<date>` (2m)
- `messmate:report:daily:<date>` (5m today / 24h past), `messmate:report:daily-trend:<days>` (5m), `messmate:report:weekly` (10m), `messmate:report:monthly:<month>` (24h), `messmate:report:yearly:<year>` (24h), `messmate:report:expiring:<days>` (10m, group `report:expiring`)
- `messmate:blacklist:<token>` (revoked JWTs)
- `messmate:member:<id>:email-otp` (5m), `email-otp-attempts`, `email-otp-cooldown` (60s), `email-otp-daily-resends` (24h), `messmate:email-change-otp:<email>` (5m)

### 3.6 Core Services (`backend/src/services/`)
- **`qrService.js`**: `generateQRToken(memberId, meal)` signs a JWT (`{ userId, date, meal, ts, tsHash }`) using `JWT_QR_SECRET` where `tsHash` is HMAC-SHA256 of `ts`. `verifyQRToken(token, expectedMeal)` verifies signature, HMAC integrity, IST date match, and meal match (returning `{ isMismatch: true, tokenMeal, userId }` on meal mismatch).
- **`scanValidator.js`**: `validateAndRecord({ member, meal, scannedBy, deviceInfo })` runs strict validation in IST:
  1. Member existence (`NOT_FOUND`).
  2. Payment check with **3-day grace period** from `sub.startDate` / `createdAt` (`UNPAID`).
  3. Subscription date window `startDate <= today <= endDate` (`EXPIRED`).
  4. Meal included in `sub.meals` (`NOT_IN_PLAN`).
  5. Pre-registered skip check in `meal_skips` (`MEAL_SKIPPED`).
  6. Active `meal_windows` time check (`WRONG_TIME`).
  7. Atomic `WITH` transaction upsert + conditional `UPDATE meal_usage ... WHERE used_<meal> = FALSE` (`ALREADY_USED`).
  Logs every attempt to `scan_logs` and invalidates usage/report caches.
- **`absenceService.js`**: `calculateAbsenceCredits(memberId, startDate, endDate)` scans `meal_skips` across the subscription period. A day counts as absent only if **all** `sub_meals` were skipped. Consecutive absent streaks of **≥ 2 days** earn full streak-length credit days (capped at `duration_months * 30`).
- **`memberIdService.js`**: `nextMemberId()` generates sequential IDs (`MK001`, `MK002`, ...).
- **`sseService.js`**: In-memory `Set` of SSE response streams broadcasting `member_created` events.
- **`notificationService.js`** & **`pushNotificationService.js`**: Brevo transactional HTML emails; Web Push (`web-push`) + Android FCM (`firebase-admin`) with automatic cleanup of expired/unregistered push tokens (`410`/`404` or FCM registration errors).
- **`reportService.js`**: `toCsv(rows)` helper.

### 3.7 Cron & Scheduled Jobs (`backend/src/cron/dailyJobs.js`)
- In development: `node-cron` runs `runDailyTasks()` daily at `00:01`.
- In production: triggered externally via `POST /api/v1/cron/daily` and `POST /api/v1/cron/daily-summary` (protected by `x-cron-token` header matching `CRON_SECRET_TOKEN`).
- `runDailyTasks()`: Clears daily caches, queues `expiring_soon` emails & push notifications for members expiring in 2–3 days, and queues `expired` emails for members who expired yesterday.
- `sendDailySummaryEmail()`: Aggregates today's allowed `scan_logs` by meal & diet (`Veg`/`Non-Veg`) and emails all active admins.
- `sendBirthdayEmails()`: Queries active members whose `dob` month/day matches `CURRENT_DATE` and queues `birthday_wish` emails.

### 3.8 Backend API Endpoints (`/api/v1`)

| Prefix | File | Key Endpoints & Auth |
|---|---|---|
| `/auth` | `routes/auth.js` | `POST /login` (rate-limited, sets `rt` HttpOnly cookie), `POST /register` (creates inactive member `MK*`, pending subscription, SSE broadcast, email/push), `POST /refresh`, `POST /logout` (blacklists RT & AT), `GET /me`, `POST /forgot-password`, `POST /reset-password`, `POST /verify-email`, `POST /resend-verification`, `POST /request-email-change-otp` (admin) |
| `/members` | `routes/members.js` | Admin: `GET /` (paginated, search, status `all\|active\|pending\|expired\|unpaid\|left`, planId, sort), `GET /birthdays/today`, `GET /export` (CSV), `POST /`, `PUT /bulk-left`, `PUT /:id` (OTP required for email change), `DELETE /:id` (also deletes Cloudinary photo), `PUT /:id/left`, `PUT /:id/reactivate`, `PUT /:id/renew` (supports `applyAbsenceCredits`, blocks early renewal >2 days before expiry), `PUT /:id/payment`, `PUT /:id/plan`, `GET /:id/absence-credits`, `GET /:id/history`. Member/Admin: `GET /:id`, `GET /:id/wrapped` |
| `/qr` | `routes/qr.js` | Member: `GET /token` (returns daily meal tokens for allowed, non-blocked, non-skipped meals; `403 MESS_CLOSED` if all meals blocked by holiday) |
| `/scan` | `routes/scan.js` | Staff/Admin: `GET /lookup`, `POST /manual`, `POST /validate` (handles holidays, `gp_*` guest passes, and member QR JWTs), `GET /sync-data` (offline bundle), `POST /bulk-sync` (offline logs upload). Authenticated: `GET /logs` (members see own only) |
| `/usage` | `routes/usage.js` | Admin: `GET /today`. Staff/Admin: `GET /summary/today`. Member/Admin: `GET /:memberId` |
| `/reports` | `routes/reports.js` | Admin: `GET /stats`, `GET /daily`, `GET /daily-trend`, `GET /weekly`, `GET /monthly`, `GET /yearly`, `GET /expiring`, `POST /expiring/remind-bulk`, `GET /denials`, `GET /export` (CSV/JSON), `GET /finance` |
| `/config` | `routes/config.js` | Public: `GET /plans`, `GET /windows`, `GET /brand`. Admin: `PUT /brand`, `POST /plans`, `PUT /plans/:planId`, `DELETE /plans/:planId`, `PUT /windows/:meal`, `POST /factory-reset` (truncates operational tables, deletes non-admin Cloudinary photos, flushes Redis) |
| `/payments` | `routes/payments.js` | Admin: `GET /`, `DELETE /:id` |
| `/staff` | `routes/staff.js` | Admin: `GET /`, `POST /`, `PUT /:id`, `DELETE /:id` (cannot delete self) |
| `/menus` | `routes/menus.js` | Authenticated: `GET /`. Admin: `POST /` (upsert by date+meal+dietType), `DELETE /:id` |
| `/notifications` | `routes/notifications.js` | Authenticated: `GET /` (active within `start_time..end_time`). Admin: `GET /all`, `POST /` (holiday auto-sets display 2 days prior; triggers push to all members), `PUT /:id`, `DELETE /:id` |
| `/skips` | `routes/skips.js` | Member: `GET /`, `POST /toggle` (enforces 12-hour cut-off before meal start in IST), `POST /vacation` (min 2 days, starts >= tomorrow, within plan validity). Staff/Admin: `GET /headcount` |
| `/ratings` | `routes/ratings.js` | Member: `GET /status` (eaten & unrated meals today/yesterday), `POST /` (dish ratings + optional anonymous comment; pushes to admins/staff). Staff/Admin: `GET /analytics` |
| `/guest-passes` | `routes/guestPasses.js` | Public: `GET /public/:token`. Member: `POST /`, `GET /my-passes`. Admin: `GET /pending`, `GET /`, `PATCH /:id/approve`, `POST /walk-in`, `DELETE /:id` |
| `/push` | `routes/push.js` | Authenticated: `GET /vapid-key`, `POST /subscribe` (`web` or `android`), `POST /unsubscribe` |
| `/stream` | `routes/sse.js` | Public: `GET /` (SSE stream for `member_created`) |
| `/renewals` | `routes/renewals.js` | Member: `GET /my`, `POST /my`. Admin: `GET /pending-count`, `GET /`, `POST /:id/approve`, `POST /:id/reject` |
| `/cron` | `routes/cron.js` | Webhook (`x-cron-token`): `POST /daily`, `POST /daily-summary` |

---

## 4. Frontend Architecture (`frontend/`)

### 4.1 Core Setup, Auth & Libraries (`frontend/src/`)
- **`router.tsx` & `routes/__root.tsx`**: TanStack Router with `QueryClientProvider`, `PullToRefresh`, `Toaster` (`sonner`), PWA splash screen (`#pwa-splash`), service worker registration (`/sw.js`), theme initialization (`localStorage.theme`), and auto push registration (`checkAndRegisterPush`) on login.
- **`lib/messmate/auth.ts`**: Zustand store (`useAuth`) persisted to `localStorage` (`messmate-auth-v1`) storing `accessToken` and `user` (`id`, `name`, `role`, `emailVerified`). Wires `configureApi` for automatic Bearer injection and silent `POST /auth/refresh` retry on `401`.
- **`lib/messmate/api.ts`**: Typed `fetch` wrapper (`BASE_URL` from `VITE_API_URL` or `http://localhost:4000/api/v1`) exporting `authApi`, `membersApi`, `paymentsApi`, `configApi`, `qrApi`, `scanApi`, `usageApi`, `reportsApi`, `staffApi`, `menusApi`, `notificationsApi`, `skipsApi`, `ratingsApi`, `guestPassesApi`, `pushApi`, `renewalsApi`.
- **`lib/messmate/offlineSync.ts`**: IndexedDB (`idb-keyval`) offline scanner engine (`downloadSyncData`, `validateOffline`, `logAndReturn`, `uploadOfflineLogs`).
- **`lib/messmate/pushHelper.ts`**: Registers Capacitor native FCM (`@capacitor/push-notifications`) on native platforms or Service Worker Web Push (`VAPID`) on browsers.
- **`lib/messmate/useSSE.ts`**: Connects `EventSource` to `/stream`, listens for `member_created`, invalidates `["members"]`, and shows a toast.
- **`lib/messmate/exportDuesPdf.ts`**: Generates A4 PDF report of expired/unpaid non-left members using `jspdf` + `jspdf-autotable`.
- **`lib/messmate/dateHelpers.ts` & `constants.ts` & `types.ts`**: IST/date formatting, `getActiveMeal`, `isWithinWindow`, `formatINR`, TypeScript domain interfaces.

### 4.2 Public & Auth Routes
- **`/` (`routes/index.tsx`)**: Marketing & informational landing page with SSR loader fetching `configApi.listWindows()` and `configApi.getBrandConfig()`. Displays live meal window status, plans/features, and dynamic footer contact details.
- **`/login` (`routes/login.tsx`)**: Split-screen login supporting Member ID, Email, or Mobile + Password + "Remember me". Redirects by role (`/admin`, `/staff/scanner`, `/member`).
- **`/register` (`routes/register.tsx`)**: 3-step student registration wizard:
  1. Personal Details + mandatory Profile Photo (`ImageUploadDialog` -> Cloudinary).
  2. Plan selection + Start Date.
  3. Password creation (8+ chars, upper, lower, number, special char).
- **`/forgot-password` (`routes/forgot-password.tsx`)** & **`/reset-password` (`routes/reset-password.tsx`)**: Password reset request and token-validated reset flow.
- **`/guest-pass/$token` (`routes/guest-pass.$token.tsx`)**: Public guest pass ticket page. Polls every 5s when `pending_approval`; renders QR canvas (`qrcode`) when `active`.
- **`/privacy`, `/terms`, `/refunds`**: Static legal policy pages.

### 4.3 Member Portal (`/member` — `routes/member/index.tsx`)
Student self-service dashboard containing:
- **Email Verification Panel** (`EmailVerificationPanel`): 6-digit OTP verification & resend with cooldown.
- **Dashboard Notifications & Holiday Banners**: Displays active general notices and upcoming/today holiday meal blocks.
- **Daily QR Pass (`QRCanvas`)**: Meal selector pills, auto-selects active meal, caches daily tokens in `localStorage` for offline display, handles holiday/skip states.
- **Today's Meal Status & Windows**: `MealChip` status indicators and `SubscriptionBar` progress tracker.
- **Today's Menu & Diet View**: Shows Veg/Non-Veg menu items for today.
- **Meal Skips & Vacation Planner**: Toggle individual meal skips (respecting 12h cut-off) and schedule/cancel multi-day vacations.
- **Post-Meal Feedback (`FeedbackWidget`)**: Prompts for star ratings (1–5) per dish and optional anonymous comments for eaten, unrated meals from today/yesterday.
- **Guest Passes**: Request a guest pass for a date/meal and view/share existing passes (`/guest-pass/$token`).
- **Plan Renewal Request**: Submit a renewal request (`renewalsApi.create`) when eligible and track pending status.
- **Mess Wrapped (`WrappedStatsDialog`)**: Fun stats modal (total meals, favorite meal, estimated savings, unique days).

### 4.4 Staff Scanner (`/staff/scanner` — `routes/staff/scanner.tsx`)
Accessible to `staff` and `admin` (wrapped in `AdminSidebar` when viewed by admin, standalone mobile-friendly layout for staff):
- **Live Camera QR Scanner (`CameraScanner`)**: Uses `html5-qrcode` with torch/flashlight toggle if supported, 3s scan cooldown, Web Audio beep + vibration feedback via `ScanResultScreen`.
- **Offline Mode & Sync**: Automatically detects `online`/`offline` events and network timeouts (`3s` timeout on `/scan/validate`), falls back to `offlineSync.validateOffline` using IndexedDB, queues offline scan logs, and auto/manually syncs via `/scan/bulk-sync`.
- **Manual Lookup & Check-in**: Search active member by ID or mobile (`/scan/lookup`) and record manual check-in (`/scan/manual`).
- **Shift View**: Meal window selector (`Breakfast`, `Lunch`, `Dinner`) and live-polling today's scan logs (`5s` interval).

### 4.5 Admin Console (`/admin/*` — `routes/admin.tsx` + `AdminSidebar.tsx`)
Protected layout requiring `user.role === "admin"`, with desktop sidebar, mobile drawer, and mobile bottom nav:
- **`/admin/` (`admin.index.tsx`)**: Operations dashboard — Web Push opt-in banner, Today's Summary (New Joins, Renewals, Expired Today, Pending Requests, Collection) with `StatsDetailDialog`, Expiring Soon (3-day buckets + quick renew), and live Meal Windows status.
- **`/admin/menu` (`admin.menu.tsx`)**: 14-day horizontal date slider, "Copy Yesterday", and 5 meal/diet panels (`Breakfast Veg`, `Lunch Veg`, `Lunch Non-Veg`, `Dinner Veg`, `Dinner Non-Veg`) with tag-based dish entry and special notes.
- **`/admin/headcount` (`admin.headcount.tsx`)**: Kitchen forecast over a selectable date range showing Expected Plates, Registered Skips, Portions Saved %, and expandable daily meal breakdowns.
- **`/admin/scan-logs` (`admin.scan-logs.tsx`)**: Live-polling (10s) Logs Feed and Shift Statistics (allowed/denied counts and denial code breakdown).
- **`/admin/members` (`admin.members.tsx`)**: Full member directory with SSE real-time updates (`useSSE`), Birthday banner, search/status/plan/sort filters, 50/page pagination, Dues PDF & CSV exports, 3-step `AddMemberDialog`, `EditMemberDialog` (with email-change OTP flow and subscription history/LTV), `ViewMemberDialog`, `RenewMemberDialog` (with absence credits), `RecordPaymentDialog`, single/bulk "Left Mess" workflows, and Reactivate/Delete actions.
- **`/admin/expiring` (`admin.expiring.tsx`)**: Members expiring within 7 days with multi-select bulk email reminders (`reportsApi.remindBulk`), view, and renew actions.
- **`/admin/renewals` (`admin.renewals.tsx`)**: Pending member renewal requests queue with Approve (amount paid input) and Reject actions.
- **`/admin/guest-passes` (`admin.guest-passes.tsx`)**: Pending approvals and full pass history, `WalkInPassDialog` (issues active pass + QR + WhatsApp share link), and `ViewPassDialog`.
- **`/admin/staff` (`admin.staff.tsx`)**: CRUD for `staff` and `admin` accounts (`StaffDialog`, prevents self-deletion).
- **`/admin/notifications` (`admin.notifications.tsx`)**: CRUD for `general` notices and `holiday` closures (with per-meal QR blocking toggles) + active toggle.
- **`/admin/analytics` (`admin.analytics.tsx`)**: Summary `StatCard`s, 7-day meal trend Recharts `BarChart`, and Members by Plan `BarChart`.
- **`/admin/payments` (`admin.payments.tsx`)**: Payment ledger search & delete with `ConfirmDialog`.
- **`/admin/finance` (`admin.finance.tsx`)**: Period-filtered (`all`/`day`/`month`/`year`) financial analytics with Renewal Trend `AreaChart`, Monthly Revenue `BarChart`, Payment Methods donut `PieChart`, Revenue by Plan horizontal `BarChart`, and Dues PDF export.
- **`/admin/reports` (`admin.reports.tsx`)**: Daywise/Monthwise/Yearwise meal consumption analytics, Meal Distribution `PieChart`, Weekly Check-in `BarChart`, Revenue summary, and daily scan logs CSV export.
- **`/admin/feedback` (`admin.feedback.tsx`)**: Dish performance leaderboard (average ratings + 1★–5★ stacked breakdown) and filterable student review feed.
- **`/admin/plan-config` (`admin.plan-config.tsx`)**: Create/edit/activate/deactivate/delete subscription plans (`Veg`/`Non-Veg`/`Both`) and edit meal window times & guest prices (`onBlur` auto-save).
- **`/admin/settings` (`admin.settings.tsx`)**: Brand configuration form (contact, address, hours, social links) and Danger Zone Factory Reset (requires typing `"FACTORY RESET"`).

### 4.6 Shared Components (`frontend/src/components/messmate/`)
- `AdminSidebar.tsx` — Desktop sidebar (with pending renewals badge), mobile sheet nav, and bottom nav.
- `ConfirmDialog.tsx` — Reusable confirmation modal.
- `GhostLoader.tsx` — Three.js (`@react-three/fiber`) 3D plate loading indicator.
- `ImagePreview.tsx` — Click-to-enlarge image modal.
- `ImageUploadDialog.tsx` — Webcam + file picker with `browser-image-compression` (<=150KB) and Cloudinary upload.
- `MealChip.tsx` — Meal status card (`used`, `available`, `window-closed`, `not-in-plan`).
- `MemberAdminDialogs.tsx` — `RenewMemberDialog`, `RecordPaymentDialog`, `ViewMemberDialog`.
- `PlanBadge.tsx` — `PlanBadge` (with diet badge) & `PlanIcons`.
- `PullToRefresh.tsx` — Mobile pull-to-refresh gesture wrapper.
- `PwaSplashLoader.tsx` — Branded crest splash loader.
- `QRCanvas.tsx` — Member daily QR pass generator & offline cache viewer.
- `ScanResult.tsx` — Fullscreen emerald/rose scan result overlay with Web Audio beep & vibration.
- `StatCard.tsx` — KPI metric card.
- `SubscriptionBar.tsx` — Subscription days elapsed/remaining progress bar.
- `ThemeToggle.tsx` — Light/dark mode switcher with View Transitions API animation.
