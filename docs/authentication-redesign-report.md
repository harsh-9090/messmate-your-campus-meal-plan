# Mom’s Kitchen authentication redesign

**8 December 2026 · Ready for visual and staging review.** Sign-in, all three registration steps, password recovery, registration success and the member email-verification gate now use the landing page’s design system. The tested account journeys passed in an isolated local environment. No deployment, merge or push was performed.

## Final audit

**Baseline and scope.** Compared the tracked working tree and all non-ignored new files with `14ae6d5`, the completed landing-page commit. Phase 9 is present as working-tree changes. The Git scope includes the public auth routes, presentation components, shared brand CSS, member verification import, documentation and screenshots. There is no backend, schema, auth-store, payment, admin-route or environment-configuration diff. Local environment files were not edited.

| Finding in the running page | Fix and retest |
| --- | --- |
| At 320 px with 200% browser text, the header stretched to 338 px and clipped the theme control. | The Home action keeps its arrow and accessible name when the available text measure becomes narrow. The document now measures 320 px and both controls stay reachable. |
| At 768 × 1024, the original phone-style layout left most of the lower screen empty and lost the food photography. | A short, two-column brand band reuses the existing copy and photo. Both themes, all registration stages and recovery pages were captured at tablet size. Short viewports retain the compact layout. |
| Submitting recovery by keyboard sent focus back to the document body when the form disappeared. | The inbox and reset-success headings now receive focus. Both outcomes were verified with the real API. Newly inserted form-level error messages also use an alert. |
| A successful HTTP upload response without a photo URL closed the editor and left the required photo unset. A stalled upload disabled dismissal. | A missing URL now leaves the preview available with inline retry feedback. Registration uploads can be cancelled during compression or transfer. Confirmed that cancellation returned focus to the trigger and a late response did not replace the photo. |

**Final browser runs.** Used fresh production client and SSR builds, Chrome, and an isolated Express/PostgreSQL/Redis instance with notification workers disabled. All nine viewport/orientation runs passed for sign-in and every registration step in both themes. The 24 phone/tablet/desktop sign-in and registration states reported zero automated WCAG 2.0/2.1 A/AA violations. Additional axe checks passed on the upload dialog in both themes and the sampled recovery and verification states. Healthy matrix runs recorded no HTTP errors or uncaught page errors.

- Verified Deep Green `#123D29`, matching computed heading and body font families on landing and auth, all three local fonts, visible password toggles, step progress, retained data on Back, and weak/mismatched-password feedback.
- Exercised real registration, pending-login rejection, fixture activation, remembered-ID choices, resend, incorrect and correct OTPs, sign-out, password recovery, reset and login with the new password. The verified member reached the dashboard and could request a signed meal QR. The admin opened Payments, staff reached the scanner, and the landing registration link and return-home navigation worked.
- Used Chrome DevTools to force the browser’s autofill state. Text and caret were deep green on white in light mode and cream on green in dark mode. A 320 × 300 viewport allowed scrolling from the focused password field to the submit control. This simulated a reduced visible area. Physical keyboards and password-manager suggestions remain unverified.
- A delayed login showed the disabled submitting state and a single request, followed by readable server-error feedback. Tested simulated webcam capture/retake, non-image rejection, incomplete upload response and cancellation. The external photo-host response was intercepted locally.
- Sampled cold login layout shift was 0 in one local Chrome run. Form width and height stayed stable during entry, normal entrance motion settled, and reduced-motion runs found no active auth animations. These are lab observations. No field performance or security certification is claimed.

**Release assessment.** Ready for staging review. The production build, type checking, auth-scoped lint, formatting and whitespace checks passed again. Frontend-wide lint excluding Android still reports 887 errors and 13 warnings. Android example tests remain blocked by missing Java. Real delivery, live image hosting, physical cameras, mobile browsers and assistive technology remain staging checks. Dashboard and backend coverage was limited to the journeys listed above.

## Existing experience and design decisions

The four public routes each maintained their own split-screen layout, gradient overlays, form styles and theme controls. The desktop overlays obscured the food photography. On narrow screens, personal information shared tight two-column rows. The photo picker opened from a clickable div, and several failures appeared only in a toast. Login also read browser storage while rendering, which made direct server rendering fragile.

The redesign uses a cream header with the existing crest and a home link. On desktop, an unobstructed photograph anchors the deep-green brand panel, and the form has its own reading column. The login photograph shows a plated thali. Registration shows vegetables being prepared. On tall tablets from 40 to just under 60 rem wide, a shallow photo band introduces the form. Phones and shorter tablet viewports use a compact header and open directly on the form. Inputs stack on narrow phones. The form stays in normal document flow so the page can scroll on short screens.

Deep Green remains **#123D29**. Both experiences load the same source for the cream, mint, butter, white, muted text, hover and border tokens, plus the three local font faces, spacing, radii and pill button styles. Space Grotesk carries headings, Plus Jakarta Sans carries form text and Caveat accents the brand panel. Authentication adds scoped border, helper-text and error colours for form contrast. The dark theme uses the existing deep-green palette and persisted theme preference. A single theme control uses the document’s existing theme class, including on the first server-rendered view.

## Implementation and scope

| Files | Change |
| --- | --- |
| `frontend/src/components/landing/brand.css`, `landing.css` | Extracted the existing brand foundations for shared use. The landing stylesheet imports them and retains its section-specific rules. |
| `frontend/src/components/auth/AuthLayout.tsx`, `auth.css`, `authStyles.ts` | Shared editorial layout, responsive imagery, home and theme controls, route stylesheet and scoped form styles. |
| `AuthFields.tsx`, `passwordChecks.ts`, `RegistrationStepper.tsx` in the same directory | Labelled inputs, password visibility, native field feedback, inline API errors, shared existing password rules and an ordered progress indicator. |
| `frontend/src/routes/login.tsx` | Member ID or email, current-password autofill, remember choice, recovery and registration links, submission feedback and the original role destinations. Remembered ID now loads after mounting. |
| `frontend/src/routes/register.tsx` | All personal fields, required photo, plan and start date, password and confirmation, Back/Continue, membership submission and office-activation success state. Plan choices display the configured price, diet and meals. |
| `frontend/src/components/messmate/ImageUploadDialog.tsx` | Registration-specific dialog styling, accessible file input, camera-unavailable and upload feedback, preview, retry, busy state and keyboard focus return. Reuses the existing webcam, compression options, upload endpoint, preset and returned photo URL. |
| `frontend/src/routes/forgot-password.tsx`, `reset-password.tsx` | Request, inbox, incomplete-link, new-password and confirmation states. Retains the reset parameters and three-second success redirect. |
| `frontend/src/components/auth/EmailVerificationPanel.tsx`, `components/messmate/MemberExtras.tsx`, `routes/member/index.tsx` | Moved the existing email verification panel to its own lazy-loaded module. The member route still mounts it under the same condition and refetches the member after verification. The existing statistics dialog stays in its original module. |

There are no changes to backend code, database schema, authentication store, session handling, role checks, API client, dependency manifests, environment files or payment logic. No new authentication route or method was added. The only member-dashboard route edit points its existing verification gate to the new presentation component. The [landing plan](landing-page-redesign-plan.md) and [landing release audit](landing-page-redesign-final-report.md) supplied the visual and workflow references.

## Screenshots

Full-page Chrome captures use a synthetic student and a local test plan. Fixture prices and account details in these images are test data.

| Screen | Phone · 390 × 844 | Tablet · 768 × 1024 | Desktop · 1440 × 900 |
| --- | --- | --- | --- |
| Sign in | [Light](authentication-audit/login-light-390.webp) · [Dark](authentication-audit/login-dark-390.webp) | [Light](authentication-audit/login-light-768.webp) · [Dark](authentication-audit/login-dark-768.webp) | [Light](authentication-audit/login-light-1440.webp) · [Dark](authentication-audit/login-dark-1440.webp) |
| Personal details | [Light](authentication-audit/details-light-390.webp) · [Dark](authentication-audit/details-dark-390.webp) | [Light](authentication-audit/details-light-768.webp) · [Dark](authentication-audit/details-dark-768.webp) | [Light](authentication-audit/details-light-1440.webp) · [Dark](authentication-audit/details-dark-1440.webp) |
| Meal plan | [Light](authentication-audit/plan-light-390.webp) · [Dark](authentication-audit/plan-dark-390.webp) | [Light](authentication-audit/plan-light-768.webp) · [Dark](authentication-audit/plan-dark-768.webp) | [Light](authentication-audit/plan-light-1440.webp) · [Dark](authentication-audit/plan-dark-1440.webp) |
| Account security | [Light](authentication-audit/password-light-390.webp) · [Dark](authentication-audit/password-dark-390.webp) | [Light](authentication-audit/password-light-768.webp) · [Dark](authentication-audit/password-dark-768.webp) | [Light](authentication-audit/password-light-1440.webp) · [Dark](authentication-audit/password-dark-1440.webp) |
| Request a reset link | [Light](authentication-audit/forgot.webp) · [Dark](authentication-audit/recovery-dark-390.webp) | [Light](authentication-audit/recovery-light-768.webp) · [Dark](authentication-audit/recovery-dark-768.webp) | [Light](authentication-audit/recovery-light-1440.webp) · [Dark](authentication-audit/recovery-dark-1440.webp) |
| Set a new password | [Light](authentication-audit/reset.webp) · [Dark](authentication-audit/reset-form-dark-390.webp) | [Light](authentication-audit/reset-form-light-768.webp) · [Dark](authentication-audit/reset-form-dark-768.webp) | [Light](authentication-audit/reset-form-light-1440.webp) · [Dark](authentication-audit/reset-form-dark-1440.webp) |
| Verify email | [Light](authentication-audit/verify-light.webp) · [Dark](authentication-audit/verify-dark.webp) | [Light](authentication-audit/verification-light-768.webp) · [Dark](authentication-audit/verification-dark-768.webp) | [Light](authentication-audit/verification-light-1440.webp) · [Dark](authentication-audit/verification-dark-1440.webp) |

Other captures cover the [photo picker](authentication-audit/photo-390.webp), [registration confirmation](authentication-audit/registered-390.webp), [reset request](authentication-audit/forgot.webp), [inbox guidance](authentication-audit/inbox.webp), [incomplete link](authentication-audit/incomplete.webp), [new password](authentication-audit/reset.webp) and email verification in [light](authentication-audit/verify-light.webp) and [dark](authentication-audit/verify-dark.webp) modes.

## Functional regression results

Playwright drove the production-built frontend against the existing Express app and disposable PostgreSQL and Redis instances. No outgoing notification worker was run. All credentials, codes and payment records used for testing were local fixtures.

| Journey | Observed result |
| --- | --- |
| Sign-in and navigation | Verified empty-input feedback, password visibility, remembered ID when selected, clearing when deselected, and login rejection before activation. Activated member, admin and staff accounts reached `/member`, `/admin` and `/staff/scanner`. Auth layout unmounted on the dashboard destinations. |
| Registration | Used the actual form and API. Submitted personal details, saved a photo, chose a configured plan and start date, and completed password confirmation. Back retained both personal details and plan selection. Weak passwords disabled submission, mismatched passwords showed feedback, and the valid request returned HTTP 201 with office-verification instructions. |
| Photo capture and upload | Tested the keyboard trigger, Escape, return focus after cancellation and save, simulated webcam capture/retake, invalid file feedback, upload failure, retry, busy state and successful preview. The browser compressed the fixture image. Only the external image host response was substituted. |
| Member email verification | Recorded office activation locally, signed in, opened the existing OTP gate, signed out and returned. Requested a new code, observed the server rejecting an incorrect one, then verified the issued code. The database reflected verification and the member dashboard replaced the form. Retrieved the test code directly from isolated Redis. |
| Password recovery | Requested recovery for the fixture member and saw inbox guidance. Direct entry without reset parameters showed a working recovery route. Used the issued token from isolated storage to set a new password, observed the timed login redirect and signed in with the new password. |
| Landing and shared navigation | Followed the landing hero CTA into registration and Home back to the landing hero. The landing CTA still computed to RGB 18, 61, 41. Public auth routes returned HTTP 200 on direct entry. Healthy public-route smoke tests recorded no failed HTTP responses or uncaught browser errors. |

## Responsive and accessibility results

Tested login and all three registration stages in light and dark themes at **320 × 568, 360 × 800, 390 × 844, 430 × 932, 768 × 1024, 1024 × 768, 1440 × 900 and 1920 × 1080**. An additional **844 × 390** landscape run passed. Page widths matched the viewports and measured form inputs and actions stayed in bounds. A **320 × 390** short-viewport check confirmed the registration action could scroll into view. A **360 px** layout also passed a 200% default-font reflow check.

The rendered review led to a larger desktop photo crop, a stronger inactive camera-tab label, and removal of a redundant registration upload toast. A keyboard test caught a lost focus target when the photo dialog closed. Retesting confirmed focus returned to the photo button for both cancellation and save.

- axe-core reported zero WCAG 2.0/2.1 A/AA violations in the final sampled login and registration screens at 390 and 1440 px in both themes, the phone upload dialog, and the tested recovery and verification states.
- Checked persistent dark mode after reload, native field-error association, labelled password toggles, OTP digit entry, step progress and reduced motion. No active auth animations remained in the reduced-motion checks. The header, forms and primary actions were available immediately.
- Physical mobile keyboards, iOS Safari, Android WebView, screen-reader speech and third-party password managers were not exercised. The form uses browser autocomplete tokens for credentials, personal information and one-time codes.

## Build, lint and release limits

| Validation | Result |
| --- | --- |
| TypeScript and production build | `tsc --noEmit` and `npm run build:frontend` passed. Browser tests used the client and SSR production bundles. |
| Auth-scoped ESLint and formatting | All four public route files, new auth modules and the photo dialog passed ESLint. Prettier passed on these files and the shared brand stylesheet. `git diff --check` passed. |
| Frontend-wide ESLint | Excluding the generated Android tree, the frontend still reports 887 errors and 13 warnings. The previous landing audit recorded 944 errors and 13 warnings under the same exclusion. Existing dashboard and statistics-module findings remain. |
| Existing test suites | No frontend or backend JavaScript test command is defined. Gradle could not run the existing Android example tests because Java was unavailable. Browser and API regressions above ran separately. |

The local results support a staging review. Real inbox delivery, configured production photo hosting and camera behavior on supported devices still merit a staging check. No real OTP messages or payments were sent.
