# Mom’s Kitchen admin dashboard redesign · Final audit

27 December 2026 · [Approved plan](admin-dashboard-redesign-plan.md) · [Responsive audit](admin-dashboard-responsive-audit.md) · [Screenshot directory](admin-dashboard-audit/)

**Decision — ready for review with release checks outstanding.** The redesigned pages and core local workflows passed the checks below. The registration queue can stay stale on a compressed event stream. Verify event delivery on the intended infrastructure, run a physical scanner and offline-sync test, and resolve or explicitly accept the inherited lint debt before production sign-off. No deployment, push or merge was performed.

## What changed and how it was reviewed

The review used the plan’s pre-admin baseline `676176c`, the redesign commit `64bffd3` and the working tree, including new files. It covered the changed route code, API calls and arguments, query keys, invalidations, presentation gates, shared components and CSS. Baseline and candidate production bundles ran locally. Playwright drove Chrome 150 against Express, disposable PostgreSQL 18 databases and local Redis. Browser requests outside the local test servers were blocked. Notification workers and external provider credentials were absent. Test figures, dates, names and contact details are synthetic. Separate passes used different records, so screenshots are unsuitable for comparing business totals.

The interface now uses one navigation model, a responsive toolbar and sidebar, compact record views, action-specific dialogs and query-level feedback. The audit corrected scanner mounting and count labels, daily report terminology, invalid password defaults, optional staff reset handling, staff email verification, dialog accessibility and cross-page selection feedback. It also added a manual refresh to the pending queue and deferred chart rendering.

## Modules and visual evidence

Each row links to four viewport captures. Desktop is 1440 × 900 and phone is 390 × 844. These are the initial visible areas. Dialog and below-fold interactions were checked separately. The last description-only dialog fixes do not affect these default views.

| Destination | Presentation and local checks | Desktop | Phone |
| --- | --- | --- | --- |
| Overview <br> <code>/admin</code> | KPI hierarchy, service windows, recent membership activity and expiry shortlist. Switched the daily trend from 7 to 30 days and checked the 30-row alternative. | [Light](admin-dashboard-audit/overview-light-1440.webp) · [Dark](admin-dashboard-audit/overview-dark-1440.webp) | [Light](admin-dashboard-audit/overview-light-390.webp) · [Dark](admin-dashboard-audit/overview-dark-390.webp) |
| Members <br> <code>/admin/members</code> | Search, status, plan and sort controls, mobile records, drawer, selection and member actions. Tested creation, editing, OTP, cash entry, leaving, reactivation, renewal and exports. | [Light](admin-dashboard-audit/members-light-1440.webp) · [Dark](admin-dashboard-audit/members-dark-1440.webp) | [Light](admin-dashboard-audit/members-light-390.webp) · [Dark](admin-dashboard-audit/members-dark-390.webp) |
| Expiring Soon <br> <code>/admin/expiring</code> | Seven-day list with explicit dates, recipient selection and renew controls. Checked contrast and selection. Reminder delivery was excluded. | [Light](admin-dashboard-audit/expiring-light-1440.webp) · [Dark](admin-dashboard-audit/expiring-dark-1440.webp) | [Light](admin-dashboard-audit/expiring-light-390.webp) · [Dark](admin-dashboard-audit/expiring-dark-390.webp) |
| Renewals <br> <code>/admin/renewals</code> | One approval form for both layouts. Confirmed amount entry and separate approve and reject operations against disposable requests. | [Light](admin-dashboard-audit/renewals-light-1440.webp) · [Dark](admin-dashboard-audit/renewals-dark-1440.webp) | [Light](admin-dashboard-audit/renewals-light-390.webp) · [Dark](admin-dashboard-audit/renewals-dark-390.webp) |
| Guest Passes <br> <code>/admin/guest-passes</code> | Pending and all-pass views, walk-in form and QR detail. Approved a guest record, issued a local ticket and verified its QR view. No WhatsApp handoff. | [Light](admin-dashboard-audit/guest-passes-light-1440.webp) · [Dark](admin-dashboard-audit/guest-passes-dark-1440.webp) | [Light](admin-dashboard-audit/guest-passes-light-390.webp) · [Dark](admin-dashboard-audit/guest-passes-dark-390.webp) |
| Menu Planner <br> <code>/admin/menu</code> | Scrollable service dates and per-meal editors. Added a dish, saved, reloaded and copied yesterday’s items to a draft. | [Light](admin-dashboard-audit/menu-light-1440.webp) · [Dark](admin-dashboard-audit/menu-dark-1440.webp) | [Light](admin-dashboard-audit/menu-light-390.webp) · [Dark](admin-dashboard-audit/menu-dark-390.webp) |
| Kitchen Forecast <br> <code>/admin/headcount</code> | Date range, target-day summary and expandable meal breakdown. Checked labels and tablet reflow. No independent reconciliation of every skip calculation. | [Light](admin-dashboard-audit/headcount-light-1440.webp) · [Dark](admin-dashboard-audit/headcount-dark-1440.webp) | [Light](admin-dashboard-audit/headcount-light-390.webp) · [Dark](admin-dashboard-audit/headcount-dark-390.webp) |
| Scan Logs <br> <code>/admin/scan-logs</code> | Searchable feed and shift statistics from the bounded log queries. Exercised tab switching and checked event-stream cleanup. | [Light](admin-dashboard-audit/scan-logs-light-1440.webp) · [Dark](admin-dashboard-audit/scan-logs-dark-1440.webp) | [Light](admin-dashboard-audit/scan-logs-light-390.webp) · [Dark](admin-dashboard-audit/scan-logs-dark-390.webp) |
| Payments <br> <code>/admin/payments</code> | Latest 200 records, search, numeric alignment and explicit removal confirmation. Exercised recovery from HTTP 503, empty search and cancellation. | [Light](admin-dashboard-audit/payments-light-1440.webp) · [Dark](admin-dashboard-audit/payments-dark-1440.webp) | [Light](admin-dashboard-audit/payments-light-390.webp) · [Dark](admin-dashboard-audit/payments-dark-390.webp) |
| Finance <br> <code>/admin/finance</code> | Period-specific collections, separate outstanding balances and four responsive charts. Changed periods and downloaded the dues PDF. | [Light](admin-dashboard-audit/finance-light-1440.webp) · [Dark](admin-dashboard-audit/finance-dark-1440.webp) | [Light](admin-dashboard-audit/finance-light-390.webp) · [Dark](admin-dashboard-audit/finance-dark-390.webp) |
| Member Analytics <br> <code>/admin/analytics</code> | Plan membership, usage and trend charts with data disclosures. Checked axis labels, tooltips and table expansion. | [Light](admin-dashboard-audit/analytics-light-1440.webp) · [Dark](admin-dashboard-audit/analytics-dark-1440.webp) | [Light](admin-dashboard-audit/analytics-light-390.webp) · [Dark](admin-dashboard-audit/analytics-dark-390.webp) |
| Reports <br> <code>/admin/reports</code> | Daily scan count distinguished from meal servings. Tested day, month and year, chart disclosures and selected-day CSV. | [Light](admin-dashboard-audit/reports-light-1440.webp) · [Dark](admin-dashboard-audit/reports-dark-1440.webp) | [Light](admin-dashboard-audit/reports-light-390.webp) · [Dark](admin-dashboard-audit/reports-dark-390.webp) |
| Food Feedback <br> <code>/admin/feedback</code> | Rating summary, dish leaderboard, sentiment text and student reviews. Examined the populated state and rating control. | [Light](admin-dashboard-audit/feedback-light-1440.webp) · [Dark](admin-dashboard-audit/feedback-dark-1440.webp) | [Light](admin-dashboard-audit/feedback-light-390.webp) · [Dark](admin-dashboard-audit/feedback-dark-390.webp) |
| Announcements <br> <code>/admin/notifications</code> | Active state, dates and type-specific fields. Created and edited a local draft and opened holiday controls. No real delivery. | [Light](admin-dashboard-audit/notifications-light-1440.webp) · [Dark](admin-dashboard-audit/notifications-dark-1440.webp) | [Light](admin-dashboard-audit/notifications-light-390.webp) · [Dark](admin-dashboard-audit/notifications-dark-390.webp) |
| Staff <br> <code>/admin/staff</code> | Role-labelled directory and account editor. Tested creation, name-only edit without resetting the password and verified email change. Checked the self-delete restriction in code. | [Light](admin-dashboard-audit/staff-light-1440.webp) · [Dark](admin-dashboard-audit/staff-dark-1440.webp) | [Light](admin-dashboard-audit/staff-light-390.webp) · [Dark](admin-dashboard-audit/staff-dark-390.webp) |
| Plan Configuration <br> <code>/admin/plan-config</code> | Plan and time-window editors. Created and edited a two-month plan. Changed a guest price on blur and restored it. | [Light](admin-dashboard-audit/plan-config-light-1440.webp) · [Dark](admin-dashboard-audit/plan-config-dark-1440.webp) | [Light](admin-dashboard-audit/plan-config-light-390.webp) · [Dark](admin-dashboard-audit/plan-config-dark-390.webp) |
| Settings <br> <code>/admin/settings</code> | Public details separated from the reset area. Saved and reloaded an address, restored the fixture value and inspected the typed reset gate. | [Light](admin-dashboard-audit/settings-light-1440.webp) · [Dark](admin-dashboard-audit/settings-dark-1440.webp) | [Light](admin-dashboard-audit/settings-light-390.webp) · [Dark](admin-dashboard-audit/settings-dark-390.webp) |
| QR Scanner <br> <code>/staff/scanner</code> | Admin shell and standalone staff entry. Tested lookup and manual check-in, camera-unavailable feedback and server-side allowed and duplicate QR decisions. | [Light](admin-dashboard-audit/scanner-light-1440.webp) · [Dark](admin-dashboard-audit/scanner-dark-1440.webp) | [Light](admin-dashboard-audit/scanner-light-390.webp) · [Dark](admin-dashboard-audit/scanner-dark-390.webp) |

## Functional regression results

### Access, navigation and scope

- Signed in through the login page with fixture admin, staff and member accounts. Verified the destinations `/admin`, `/staff/scanner` and `/member`, plus the unverified member gate. Reload retained the session. After sign-out, Back did not restore the admin shell during observation.
- Anonymous, member and staff visits to `/admin/members` went to login without mounting the protected content or fetching directory data. The local staff-directory API returned 401 for anonymous, 403 for member and staff, and 200 for admin. This samples server enforcement on one endpoint.
- Direct scanner entry could start queries and offline synchronisation before resolving access. The scanner now waits for hydration and the existing staff or admin role before mounting those hooks. Rechecked anonymous and member entry without protected scanner requests. Only admins see the admin shell.
- Followed the sidebar to all 18 destinations. Fixed extra current-page announcements on nested routes. Observed at most one open event stream and none after leaving the subscribing pages.
- Compared the public homepage, login, registration, member and standalone staff views against the baseline for shell leakage, sampled fonts, sizing and colour. No unexpected admin shell or style change appeared in those samples. The router, auth store, API client, permissions, backend, schema, manifests, lockfile and environment files have no diff. No public, authentication or student route was edited. Shared CSS, primitives and the dual-role scanner remain the cross-surface dependencies.

### Writes, approvals and data integrity

All mutations below used disposable fixtures. No real students, external payments or notification deliveries were involved.

| Journey | Observed result |
| --- | --- |
| Registration | Local registrations returned 201. Two registrations were activated through the existing full-payment flow and found in Active using search. Manual refresh found a further registration in Pending. Automatic delivery has a qualification below. |
| Add and edit | The original prefilled password failed server validation. The wizard now requires a masked entry with the existing password rules. Creation returned 201 and Back preserved the ₹25 entry. Profile and subscription updates both returned 200. Invalid email OTP returned 400, then the valid local queue code succeeded. An edit now reports a partial save and refreshes if the second write fails. That failure branch was reviewed in code only. |
| Search and bulk actions | Filtered 53 expired test records by status and plan, ordered by ascending ID and selected records on pages 1 and 2. After switching from 768 to 390 px, the confirmation listed both IDs and warned that off-page balances were excluded. Escape cancelled and a new search cleared selection. No bulk removal was submitted. |
| Membership and ledger | Zero payment was blocked before a request. A ₹35 local cash entry increased ₹25 to ₹60 and left the ₹4,500 plan unpaid. Checked persisted values and ledger. Exercised leaving, reactivation, expired renewal and approval and rejection on separate renewal requests. Checked the resulting fixture amounts and renewal counts in PostgreSQL. |
| Staff | A new account shows the server-assigned ID. Tested invalid password rejection, creation, an edit with the optional password omitted and an email change using the existing OTP flow. The edit form still supports changing the ID. |
| Meal operations | Approved a guest pass, issued a walk-in pass and viewed its QR. A staff API request with a local member lunch token was allowed and a repeat was denied. The scanner accepted a manual member lookup and check-in. Browser offline mode showed the offline notice and connectivity returned when re-enabled. |
| Filters and reminders | Changed forecast start date and review rating. Combined scan result, specific date and member search at 320 px. Intercepted the bulk reminder endpoint in Playwright and verified the single selected ID count. The server did not send a reminder. |
| Reports and files | One lunch serving and 18 scan records exposed the difference between meals and attempts. Daily reports now label allowed plus denied as **Total scans**. Longer periods keep their existing meal basis. Downloaded member and daily CSVs with 5 and 18 data rows respectively. Extracted text from both Members and Finance dues PDFs and confirmed one expired unpaid fixture with ₹1,800 outstanding. |

### Registration refresh and security follow-up

With Pending open, a successful local registration did not appear within 12 seconds on the normally compressed stream. Reopening the list retrieved it. With response compression disabled in the browser test, the client received `member_created` and refreshed automatically. This points to possible buffering. It does not isolate every proxy or server cause. **Refresh registrations** now refetches the existing query and disables itself while busy. This provides a manual recovery path.

Before release, reproduce through the intended proxy with normal compression, check event flushing for registrations and scan logs, and confirm reconnect behaviour. Review the existing event-stream token in the query string with the backend owner. Keep full stream URLs out of logs and diagnostics. Neither the transport nor its authentication was changed in this UI pass.

## Visual quality, responsive behaviour and accessibility

The shell uses a persistent deep-green navigation surface, grouped destinations, a compact toolbar and restrained page headings. Records and their actions take priority over decoration. The overview separates headline values from trends and membership lists. Charts have textual labels and expandable data. The scanner now describes its bounded sample as the latest 12 checks and distinguishes unavailable figures from measured zero. The fifth analytics KPI spans the narrow layout and chart placeholders reserve height while data loads.

The [responsive audit](admin-dashboard-responsive-audit.md) documents the earlier development-server findings. These included clipped tablet forecasts, low-contrast badges, a narrow report period selector, an overflowing walk-in form and a bulk toolbar obscuring records. The final production-bundle run rechecked all 18 destinations in both themes.

| CSS viewport sizes | Default views | Page overflow | Automated accessibility |
| --- | ---: | ---: | --- |
| 320 × 640, 360 × 800, 430 × 932 | 108 | 0 | Earlier pass included 320 px |
| 390 × 844 | 36 | 0 | 36 scans, 0 violations |
| 768 × 1024, 1024 × 768, 1280 × 800 | 108 | 0 | Layout and targeted interaction checks |
| 1440 × 900 | 36 | 0 | 36 scans, 0 violations |
| 1920 × 1080 | 36 | 0 | Layout checks |

- Across **324 default views**, the computed primary was exactly `#123D29`, with one main landmark, one H1, one current sidebar item and no broken loaded images. Wide tables and date strips scroll locally. Overview, Members and Reports also fit the sampled landscape and enlarged-text checks at 844 × 390 and 1440 px with a 200% root font.
- Axe-core used the `wcag2a`, `wcag2aa` and `wcag21aa` tags. In addition to the 72 final page scans, 12 dark mobile dialog states at 390 px returned no violations or horizontal dialog overflow. These covered member creation, editing, payment and renewal, staff, walk-in, announcement, plan creation and editing, reset, payment deletion and renewal approval. The cross-page confirmation also passed. Corrected description associations, including reset and OTP guidance.
- Keyboard checks included focus containment, Escape and return, visible focus, native and custom selects, menu activation, table scrolling, shift-log scrolling and chart alternatives. Delete payment initially focused Cancel. Typing the required reset phrase enabled confirmation and clearing it disabled confirmation again. No reset or deletion was executed.
- Previous interaction checks included 44 px drawer links under 4× CPU throttling, a constrained keyboard-height viewport, dark autofill emulation, theme persistence and reduced-motion skeletons. Delayed payments showed loading, a simulated 503 offered Retry, recovery restored rows, and an unmatched search showed an empty state. These samples do not establish full WCAG conformance.

## Shared architecture and modified files

The complete frontend inventory relative to `676176c` contains **47 source files** including the new files in the working tree. Paths below are relative to `frontend/src/`.

| Area | Files and responsibility |
| --- | --- |
| Routes | `routes/admin.tsx`, all 17 `routes/admin.<module>.tsx` files matching the table above (`index` for Overview), and `routes/staff/scanner.tsx`. Route components own queries, mutations and domain actions. |
| Shell and modules | `components/admin/` contains `AdminShell.tsx`, `navigation.ts`, `PageHeader.tsx`, `ModulePage.tsx`, `RecordControls.tsx`, `AdminDialog.tsx`, `ChartData.tsx`, `chartTooltip.ts`, `password.ts`, `admin.css` and `modules.css`. These share navigation, query feedback, fields, filters, sorting, pagination, status, dialogs, chart alternatives and account validation. |
| Overview | `components/admin/overview/` contains `MealTrend.tsx`, `MealTrendChart.tsx`, `MembershipActivity.tsx`, `PushNotice.tsx`, `QueryStatus.tsx` and `overview.css`. |
| Existing components | `components/messmate/` changes cover `AdminSidebar.tsx`, `ConfirmDialog.tsx`, `ImageUploadDialog.tsx`, `MemberAdminDialogs.tsx`, `PlanBadge.tsx`, `StatCard.tsx` and `ThemeToggle.tsx`. `components/ui/table.tsx` supports named keyboard-scrollable regions. `components/ui/tooltip.tsx` exposes a styling hook. |
| Brand | `components/brand-tokens.css` holds shared local font declarations and scoped colours. `components/landing/brand.css` imports them. The admin body rules apply while `.mk-admin` is mounted so portalled menus and dialogs inherit the correct theme. |

Documentation includes the approved plan, responsive audit, this report and 72 WebP files in `docs/admin-dashboard-audit/`. Test scripts and disposable service data are outside the repository.

### Design system reference

- **Colour.** Deep Green `#123D29`, hover `#1B5038`, cream `#FAF8EF`, white `#FFFFFF`, mint `#E4F2DF`, butter `#F5DF83` and border `#D8E4DA`. Operational muted text uses `#526557`. Dark mode uses `#101B16` canvas, `#192A20` panels, `#EEF4EC` text, `#BACABA` muted text and `#364B3D` borders. Success, warning and destructive colours are paired with labels or symbols.
- **Type and density.** Local Space Grotesk headings and Plus Jakarta Sans controls and body copy, tabular numbers and aligned amounts. The shell caps content at 90rem with gutters of `clamp(1rem, 2.5vw, 2.25rem)`. Controls use a 0.625rem radius and panels 0.75rem with subtle shadows.
- **Interaction.** Visible focus rings, disabled pending actions, standard confirmation and dismissal patterns, compact hover feedback and a short admin theme fade. Reduced motion disables shell and overlay animations. Chart series avoid animated interpolation.

## Performance and browser diagnostics

- Production client and server bundles were served locally. The final default-page matrix produced no uncaught browser exceptions, console errors, unexpected local HTTP failures or missing images. Chrome logged denied or dismissed push permission. Two aborted stream requests coincided with leaving Members and Scan Logs. Negative tests deliberately generated errors outside this matrix.
- Removed redundant sidebar work, an unused renewal mutation and a duplicate staff viewport listener. The overview now lazy-loads a memoized Recharts component after usable data arrives. Empty and failed queries do not require the plot. Query feedback, legend and data disclosure remain independent. In a final local sample, trend data finished at 580 ms and the chart chunk started at 648 ms from navigation. This defers work but leaves a substantial cost for populated pages.
- At 1440 px, sampled JavaScript resource body sizes on the uncompressed local server were approximately **697 → 1,085 KiB** for the populated overview and **746 → 780 KiB** for Members. Members was measured before the final dialog refinements. One overview sample measured accumulated unexpected layout shifts of 0 on the baseline and 0.052 on the final candidate. Members samples were 0.0023 and 0.0098. These are short synthetic observations from separate runs. The archived baseline referenced a missing hashed stylesheet, so the local comparison mapped it to that build’s emitted CSS. The final build needed no such mapping.
- Recheck compressed transfer size, chart loading on low-end hardware, layout shifts and long lists against representative staging data. No field Core Web Vitals, statistically controlled benchmark, render-count profile or Lighthouse score is claimed.

## Engineering validation

| Check | Result |
| --- | --- |
| Frontend TypeScript `tsc --noEmit` | Passed after correcting a date formatter reference during chart extraction. |
| ESLint on changed TypeScript and TSX, Prettier on changed frontend files | Passed. No added dependency. |
| Additional unused-local and unused-parameter diagnostics | No findings in changed files. The stricter project scan reported unrelated diagnostics in untouched code. |
| `npm run build:frontend` | Passed for production client and server with a loopback API address supplied to the build process. |
| `git diff --check 676176c` | Passed. All linked captures decoded at the expected dimensions. |
| `npm run lint --workspace=frontend` | Timed out at 150 seconds including Android assets. No complete workspace result. |
| Frontend ESLint excluding `android/**` | **Failed** with 329 errors and 7 warnings in untouched files. The comparable baseline had 887 errors and 13 warnings. Current errors comprise 293 formatting findings, 32 explicit `any` uses and four empty blocks. Six Fast Refresh warnings and one hook dependency warning remain. |
| Existing automated tests | No test script in root, frontend or backend manifests and no tracked spec or test suite found. The browser, database, API and axe checks above were separate local audit runs. |

## Remaining limitations and deployment decision

**Hold production sign-off.** The interface and sampled workflows are ready for review. Full operational parity and live delivery have not been established.

1. Verify prompt event delivery under normal compression and reconnect conditions on staging. Review query-string redaction with the backend owner. Confirm the Pending refresh fallback under the same conditions.
2. Use a physical scanner and test accounts to exercise camera permission, QR acquisition, offline queue replay and duplicate reconciliation. Check session expiry and reauthentication during an open admin session.
3. Run assistive-technology, native keyboard and saved-credential checks on supported devices, including Safari and Firefox. Repeat key checks with production-like volumes. The browser audit used Chromium and synthetic records.
4. Validate external uploads, notification delivery, holiday enforcement, credits, failure recovery and remaining export variants in a sandbox. Destructive reset, deletions, real payments and actual delivery were deliberately excluded. The review did not independently reconcile every calculation, permission endpoint or workflow branch.
5. Review the JavaScript increase against the product performance budget and resolve or explicitly accept the repository-wide lint findings. Keep unrelated remediation separate from the UI changes.

No production records, environment files or deployment targets were changed. No changes were pushed, merged or deployed.
