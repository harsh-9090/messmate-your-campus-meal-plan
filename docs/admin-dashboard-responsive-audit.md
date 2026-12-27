# Mom’s Kitchen admin responsive, theme and interaction audit

27 December 2026 · [Admin redesign plan](admin-dashboard-redesign-plan.md) · Base commit `64bffd3`

## Scope and method

Playwright drove headless Chrome 150 against the Vite frontend, local Express API and isolated PostgreSQL and Redis instances. A disposable admin account authenticated through the local API. Browser checks used the resulting session and synthetic data. External browser traffic was blocked. Figures in screenshots have no business significance.

The run covered the overview, Members, Expiring Soon, Renewals, Guest Passes, Menu Planner, Kitchen Forecast, Scan Logs, Payments, Finance, Member Analytics, Reports, Food Feedback, Announcements, Staff, Plan Configuration, Settings and the shared QR scanner opened as an admin.

The baseline used 320, 768 and 1440 px. After fixes, the script visited each of the 18 destinations, switched between light and dark, resized the viewport and measured the document and visible controls. It checked the active theme, page width, internal clipping, short targets and chart dimensions. Screenshots at selected sizes informed further changes. Follow-up runs covered affected charts and dialog states.

| CSS viewport | Page and theme combinations | Unintended horizontal page overflow |
| --- | ---: | ---: |
| 320 × 640 | 36 | 0 |
| 360 × 800 | 36 | 0 |
| 390 × 844 | 36 | 0 |
| 430 × 932 | 36 | 0 |
| 768 × 1024 | 36 | 0 |
| 1024 × 768 | 36 | 0 |
| 1280 × 800 | 36 | 0 |
| 1440 × 900 | 36 | 0 |
| 1920 × 1080 | 36 | 0 |

The 324 measurements cover the default page states. Wide tables and the menu date strip keep their own scroll areas. A page-width check alone missed several problems inside cards and dialogs.

## Findings and changes

| Area | Finding and resolution |
| --- | --- |
| Shell and theme | Preserved the existing theme preference and exact primary `#123D29`. The light application uses `#FAF8EF` with white surfaces. Dark backgrounds use `#101B16` and panels use `#192A20`. Admin portals inherit these colours. The admin toggle uses a short fade while other callers retain the default transition. |
| Members, renewals and expiry | Unchecked boxes were difficult to see. Improved outlines and expanded hit areas. The mobile bulk selection bar stays in flow so it cannot obscure the records. Improved action contrast and replaced low-contrast expiry labels with semantic text badges. The light Tomorrow badge previously measured 2.88 to 1. |
| Forms and overlays | The walk-in ticket dialog had 12 px of horizontal overflow at 320 px. Allowed its form and button to fit and wrap. Named both diet selectors, aligned paired plan fields, kept the invalid member field and heading in view and freed space for the file chooser. Added theme-aware autofill, visible inset focus and larger controls. |
| Kitchen and scanner | Forecast labels clipped at tablet width. Rebalanced columns and meal slots, improved status visibility, kept the chosen menu date visible across resizes and made shift logs a named keyboard-scrollable region. Selected scanner meals expose their pressed state. |
| Reports and finance | The report period switch exceeded its card at 320 px. Made the controls flexible and balanced four totals into two rows at intermediate widths. A finance chart briefly retained its old size during a resize. After settling, all four charts fit at 320, 768, 1024 and 1440 px in both resize directions tested. |
| Charts, feedback and guest passes | Standardised chart hover backgrounds, text and cursor treatment across overview, analytics, finance and reports. Improved axis and legend legibility, kept tabular alternatives and corrected low-contrast ranking, sentiment and guest amount labels. |
| Motion | Short colour, scale, fade and slide transitions cover navigation, buttons, menus, dialogs and theme changes. Skeletons use a staggered 1.5 s pulse. Reduced motion disables shell and portal animations and transitions. Chart series and tooltips avoid animated interpolation. |

## Interaction and accessibility evidence

- Axe-core ran WCAG 2 A, AA and 2.1 AA tagged checks on all 18 destinations at 320 and 1440 px in both themes. The 72 final page scans returned no violations under those tags. The baseline identified contrast issues and an unfocusable scroll region.
- Checked 12 overlay states at 320 px dark and 1440 px light. These covered plan creation and editing, member validation, member details, upload, walk-in ticket, guest QR, holiday announcement, team creation, renewal approval, system reset and payment deletion. All 24 final states fit the viewport horizontally and returned no violations under the same axe rules. Escape dismissed the overlays. Payment deletion initially focused Cancel and the reset action remained disabled without confirmation.
- Verified theme persistence after reload, compact navigation tooltips, account menu, tablet drawer, phone keyboard opening, focus containment over 23 Tab presses, Escape, focus return and navigation to Members. With touch emulation and 4× CPU throttling, drawer links measured 44 px high. At 390 × 420 the first invalid field remained visible and focused.
- Tested bulk selection and clearing, sorting, row actions and the second member wizard step. ArrowRight moved the 737 px members table inside a 660 px scroll area. PageDown scrolled shift logs. Tested date-strip resizing and sticky toolbar position, alternate settings and guest-pass tabs, scan statistics, report and finance periods, chart tooltips including pie sectors and chart data disclosures.
- Held the local payments response to inspect the skeleton, simulated HTTP 503 and restored the response for Retry. Records returned and an unmatched search showed the empty state. The skeleton animation changed from pulse to none with reduced motion. Guest validation displayed a dark toast and focused the missing contact field. Keyboard selection and dismissal of the plan diet menu restored focus to its trigger.
- Forced the browser autofill pseudo-state through Chrome DevTools on the staff email field. The dark fill resolved to `#192A20` with text `#EEF4EC`.

## Validation and limitations

- TypeScript `tsc --noEmit`, scoped ESLint, Prettier on the changed frontend files and `git diff --check` passed.
- `npm run build:frontend` passed for both the production client and server bundles. The browser matrix used the development server.
- Frontend-wide ESLint excluding Android reported 329 errors and 7 warnings in untouched files. Errors comprise 293 formatting findings, 32 explicit `any` uses and four empty blocks. The warnings concern Fast Refresh and a hook dependency. No workspace test script is defined.
- Browser results are Chromium observations with fixture data. Automated accessibility checks cover a subset of requirements. Native keyboards, saved credentials, screen readers, physical cameras, live QR scans, other browser engines and production data volumes remain unverified. The constrained-height check approximated an open keyboard.
- This was an admin UI pass. The scanner shares presentation with staff. Staff-only, student and unauthenticated sessions were outside the browser matrix. No destructive confirmations, live payments, approvals or external notifications were executed. API contracts, permissions, database schema and business rules were left unchanged.
