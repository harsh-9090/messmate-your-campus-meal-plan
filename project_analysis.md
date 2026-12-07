# MessMate / Mom's Kitchen — Complete Project Analysis

## Overview
**MessMate** (branded as **Mom's Kitchen**) is a full-stack **hostel/campus mess management platform** built as a freelancing project. It manages meal subscriptions, QR-based attendance scanning, payments, menus, guest passes, and more.

- **Live URL**: [momskitchenalandi.com](https://momskitchenalandi.com)
- **Capacitor App ID**: `com.momskitchen.messmate`

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19 + TypeScript, TanStack Router + TanStack Start, Vite 7, TailwindCSS 4 |
| **UI Components** | shadcn/ui (45 Radix-based components), Framer Motion, Recharts, Lucide icons |
| **State Management** | Zustand (auth), TanStack React Query (server state) |
| **Backend** | Node.js + Express 4 (ESM), JWT auth (access + refresh tokens) |
| **Database** | PostgreSQL (NeonDB), Redis (Upstash) for caching/queues |
| **Background Jobs** | BullMQ (Redis-backed), node-cron for scheduled tasks |
| **Email** | Brevo (Sendinblue) transactional emails via Nodemailer |
| **Push Notifications** | Web Push (VAPID) + Firebase Cloud Messaging (Android native) |
| **Image Uploads** | Cloudinary |
| **Mobile** | Capacitor (Android native wrapper — points to production URL) |
| **Deployment** | Frontend → Vercel (TanStack Start SSR), Backend → Render |
| **PWA** | Service Worker registered, splash screen, web manifest |

---

## Architecture

```mermaid
graph TB
    subgraph Frontend ["Frontend (Vercel)"]
        TSR["TanStack Start SSR"]
        REACT["React 19 SPA"]
        RQ["React Query"]
        ZUSTAND["Zustand Auth Store"]
    end

    subgraph Backend ["Backend (Render)"]
        EXPRESS["Express API v1"]
        CRON["node-cron (dev)"]
        WORKER["BullMQ Worker"]
    end

    subgraph Data ["Data Layer"]
        PG["PostgreSQL (NeonDB)"]
        REDIS["Redis (Upstash)"]
        CLOUD["Cloudinary"]
    end

    subgraph External ["External Services"]
        BREVO["Brevo Email"]
        FCM["Firebase FCM"]
        WEBPUSH["Web Push VAPID"]
    end

    REACT --> RQ --> EXPRESS
    EXPRESS --> PG
    EXPRESS --> REDIS
    EXPRESS --> CLOUD
    WORKER --> BREVO
    WORKER --> WEBPUSH
    WORKER --> FCM
    EXPRESS --> WORKER
    CRON --> EXPRESS
```

---

## Database Schema (13 Tables)

| Table | Purpose |
|-------|---------|
| `plans` | Meal plan definitions (label, meals, price, diet_type) |
| `members` | Users with denormalized subscription fields, roles (admin/staff/member) |
| `subscriptions` | Transactional ledger — syncs back to `members` via a trigger |
| `meal_usage` | Daily meal consumption tracking per member |
| `scan_logs` | Every QR scan attempt (allowed/denied with reason codes) |
| `meal_windows` | Configurable time windows per meal + guest pricing |
| `payments` | Payment records (Cash/Online/UPI/Card) |
| `menus` | Daily menu items per meal + Veg/Non-Veg diet type |
| `dashboard_notifications` | Admin-created notifications/holiday announcements |
| `meal_skips` | Member meal skip records (vacation support) |
| `menu_item_ratings` | Per-dish star ratings with optional anonymous comments |
| `guest_passes` | Guest meal passes with QR tokens (pending → active → used → expired) |
| `push_subscriptions` | Web Push subscription endpoints per member |

> [!IMPORTANT]
> A PostgreSQL trigger (`sync_member_subscription`) auto-denormalizes the latest subscription from `subscriptions` table back into `members` columns for fast reads.

---

## Backend API Routes (18 route files)

| Route Group | File | Key Endpoints |
|------------|------|---------------|
| **Auth** | [auth.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/auth.js) | Login, register, refresh, verify-email, forgot/reset password |
| **Members** | [members.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/members.js) | CRUD, renew, mark-left, absence credits, plan change, CSV export |
| **Scan** | [scan.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/scan.js) | QR validate, manual validate, scan logs, offline bulk sync |
| **QR** | [qr.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/qr.js) | Generate rotating QR tokens |
| **Reports** | [reports.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/reports.js) | Daily/weekly/monthly/yearly stats, finance, expiring, daily trend |
| **Config** | [config.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/config.js) | Plans CRUD, meal windows, brand config, factory reset |
| **Payments** | [payments.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/payments.js) | List/delete payments |
| **Staff** | [staff.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/staff.js) | Staff CRUD |
| **Menus** | [menus.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/menus.js) | Menu CRUD by date/meal/diet |
| **Notifications** | [notifications.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/notifications.js) | Dashboard notification CRUD |
| **Skips** | [skips.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/skips.js) | Meal skip toggle, vacation mode, headcount |
| **Ratings** | [ratings.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/ratings.js) | Submit ratings, analytics |
| **Guest Passes** | [guestPasses.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/guestPasses.js) | Create/approve/scan guest passes, walk-in |
| **Push** | [push.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/push.js) | VAPID key, subscribe/unsubscribe |
| **SSE** | [sse.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/sse.js) | Server-Sent Events stream |
| **Renewals** | [renewals.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/renewals.js) | Renewal request workflow (create → approve/reject) |
| **Usage** | [usage.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/usage.js) | Today's usage, per-member history |
| **Cron** | [cron.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/routes/cron.js) | External webhook trigger for daily tasks |

---

## Frontend Pages (3 Roles)

### Public Pages
| Page | File |
|------|------|
| Landing / Home | [index.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/index.tsx) |
| Login | [login.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/login.tsx) |
| Register | [register.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/register.tsx) |
| Forgot Password | [forgot-password.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/forgot-password.tsx) |
| Reset Password | [reset-password.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/reset-password.tsx) |
| Guest Pass View | [guest-pass.$token.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/guest-pass.$token.tsx) |
| Privacy / Terms / Refunds | Static pages |

### Member Dashboard
| Feature | File |
|---------|------|
| **Full member dashboard** (single 79KB file) | [member/index.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/member/index.tsx) |
| QR code display, meal usage, skip meals, rate food, guest passes, profile, vacation mode, renewal requests |

### Staff Portal
| Feature | File |
|---------|------|
| **QR Scanner** | [staff/scanner.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/staff/scanner.tsx) |
| Scan QR codes, manual lookup, offline scan queue, guest pass scanning |

### Admin Panel (17 pages, sidebar navigation)
| Page | File |
|------|------|
| Dashboard | [admin.index.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.index.tsx) |
| Members Management | [admin.members.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.members.tsx) (82KB — largest file) |
| Plan Config | [admin.plan-config.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.plan-config.tsx) |
| Menu Management | [admin.menu.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.menu.tsx) |
| Payments | [admin.payments.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.payments.tsx) |
| Finance Reports | [admin.finance.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.finance.tsx) |
| Analytics | [admin.analytics.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.analytics.tsx) |
| Reports | [admin.reports.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.reports.tsx) |
| Scan Logs | [admin.scan-logs.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.scan-logs.tsx) |
| Headcount | [admin.headcount.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.headcount.tsx) |
| Expiring Subscriptions | [admin.expiring.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.expiring.tsx) |
| Renewals | [admin.renewals.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.renewals.tsx) |
| Guest Passes | [admin.guest-passes.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.guest-passes.tsx) |
| Notifications | [admin.notifications.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.notifications.tsx) |
| Feedback/Ratings | [admin.feedback.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.feedback.tsx) |
| Staff Management | [admin.staff.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.staff.tsx) |
| Settings | [admin.settings.tsx](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/frontend/src/routes/admin.settings.tsx) |

---

## Key Business Logic

### Scan Flow
1. Member shows QR on phone → Staff scans it
2. Backend validates: subscription active? Meal in plan? Within time window? Not already used? Not holiday-blocked? Meal not skipped?
3. Records `scan_log` + updates `meal_usage`
4. Denial codes: `UNPAID`, `EXPIRED`, `NOT_IN_PLAN`, `WRONG_TIME`, `ALREADY_USED`, `MEAL_SKIPPED`, `PENDING_APPROVAL`

### Subscription Lifecycle
1. Admin creates member → assigns plan → triggers `subscriptions` table insert
2. Trigger syncs to denormalized `members` columns
3. Daily cron checks expiring (2-3 days out) → sends email + push notifications
4. Member or admin requests renewal → approved by admin → new subscription row created

### Veg/Non-Veg Support
- Plans have `diet_type` (Veg / Non-Veg / Both)
- Menus are per diet type
- Scan logs record `diet_served`

### Background Jobs (BullMQ)
- **Email types**: expiring_soon, expired, password_reset, registration_received, activation, OTP, guest_pass, daily_summary, birthday_wish
- **Push types**: member, admins_staff, admins, all_members

### Cron Jobs
- Daily at 00:01 IST: check expiring subscriptions, send notifications
- Daily summary email to admins (triggered externally in production)
- Birthday wish emails

---

## Key Services

| Service | File | Purpose |
|---------|------|---------|
| Scan Validator | [scanValidator.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/services/scanValidator.js) | Core scan business rules |
| Notification Service | [notificationService.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/services/notificationService.js) | All email templates (Brevo API) |
| Push Service | [pushNotificationService.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/services/pushNotificationService.js) | Web Push + Firebase FCM |
| Absence Service | [absenceService.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/services/absenceService.js) | Absence credit calculation |
| QR Service | [qrService.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/services/qrService.js) | Rotating QR token generation |
| SSE Service | [sseService.js](file:///home/harshvardhan/My%20People/HARSH/freelancing/messmate-your-campus-meal-plan/backend/src/services/sseService.js) | Real-time event streaming |

---

## Deployment Architecture

| Component | Service | Domain |
|-----------|---------|--------|
| Frontend | Vercel (TanStack Start SSR) | momskitchenalandi.com |
| Backend API | Render | API URL in `.env` |
| Database | NeonDB (PostgreSQL) | Connection string |
| Cache/Queue | Upstash (Redis) | Redis URL |
| Images | Cloudinary | CDN |
| Email | Brevo | API key |
| Android App | Capacitor (WebView → prod URL) | Play Store |

---

## Ready for Changes ✅

I now have a complete understanding of:
- The full database schema (13 tables + triggers)
- All 18 backend API route groups with their services
- The frontend architecture (30+ pages, 45 UI components, 15 custom components)
- Auth flow (JWT access/refresh + zustand + cookie)
- Scan/validation business logic
- Background job processing pipeline
- Notification system (email + web push + FCM)
- Deployment setup (Vercel + Render + NeonDB + Upstash + Cloudinary)

**Tell me what changes you'd like to make!**
