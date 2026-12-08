# Mom’s Kitchen landing page · production-readiness audit

**8 December 2026 · Ready for approval of a staging preview. Production sign-off is conditional.** The redesigned public entry points, account journeys and dining checks passed against an isolated instance of the application. Mobile load time improved materially, although the median lab LCP remains above 2.5 seconds. The tests did not establish real-user Web Vitals, email delivery, or physical-device camera and assistive-technology behavior.

## Baseline and scope

Reviewed the working tree on `feature/genz-landing-redesign` against `bca4f1737249c56b284ee694922042d6d366ed1f`, the common local `main`, `origin/main`, and branch HEAD. The redesign is in the working tree. The review combined the tracked diff with the non-ignored untracked file inventory, since a plain branch-to-branch diff would miss the redesign. The reference for layout, data, performance and release criteria was the [approved redesign plan](landing-page-redesign-plan.md).

The hero uses the subsequently requested “Good food. Good mood. Every day.” copy. The marquee, gallery, student community, FAQ and closing registration invitation follow the later section brief. Membership, payment and QR instructions correspond to the existing application. The community section links to the actual member meal-rating feature. There are no invented testimonials, student counts, prices, serving times or social accounts.

| Files and components | Responsibility or change |
| --- | --- |
| `frontend/src/routes/index.tsx` | Public route composition, SSR metadata, independently settled configuration reads, cached schedule and brand data, retry and failure handling. |
| `frontend/src/components/landing/LandingHeader.tsx`, `LandingHero.tsx`, `MealTimings.tsx`, `LandingFooter.tsx` | Sticky responsive navigation, original crest, hero and actions, IST schedule, configured contact/social links and existing policy routes. |
| `frontend/src/components/landing/LandingSections.tsx` | Marquee, kitchen story, membership steps, gallery, student community, native FAQ and closing CTA. |
| `frontend/src/components/landing/primitives.tsx`, `landing.css`, `useLandingMotion.ts` | Scoped styles and layout primitives, buttons, image frames, decorative elements, theme and motion behavior. |
| `frontend/src/assets/landing/fonts/` | Three local variable WOFF2 files and their three OFL notices. |
| `frontend/public/images/landing/` | Responsive thali at 480, 768 and 1024 px, plus a 480 px preparation photograph. Existing shared originals retain their filenames and contents. |
| `frontend/src/lib/messmate/api.ts` | Two existing public config readers accept an optional abort signal. Existing calls without a signal retain their behavior. |
| `frontend/src/routes/__root.tsx`, `frontend/vercel.json` | Decorative splash semantics and an explicit static rewrite for the existing social image. |
| `docs/` | Redesign plan, responsive audit, visual audit, this report, three responsive comparisons and three full-page visual captures. |

The diff and new-file inventory contain no changes to backend source, database schema or migrations, authentication or registration routes, payment or QR logic, admin/student/staff screens, route tree, PWA manifest, Android project, dependency manifests or lockfile. The audit did not edit environment files. Git cannot establish the prior contents of ignored local environment files. Test data, browser tools and logs were kept outside the repository.

## Issues corrected during the release audit

| Finding | Correction and evidence |
| --- | --- |
| Optional backend reads could leave login and registration waiting behind a stalled timetable or footer request. | Applied an independent three-second deadline to each landing configuration read, including refetches. With both reads deliberately stalled, the production server returned the landing document in 3.08 s. A healthy sibling response survived a failed request, and the retry control restored the timetable. |
| A high-density mobile browser downloaded the 248 KiB shared hero original. | Added an optimized 1024 px hero, re-encoded its smaller variants, and supplied a smaller preparation image. The largest hero is now 127.5 KiB on disk. Compared the derivatives visually and checked browser image decoding. |
| The root loading splash added a second heading and could cover server-rendered landing content before hydration. | Marked the decorative splash as hidden to assistive technology, changed its title to a span, and hid the splash visually on the landing route. The response now contains one H1. With JavaScript disabled, the hero was visible and its registration link worked. |
| The social preview image fell through to the SSR catch-all under the checked-in hosting rules. | Added its exact static path. The local rewrite check returned HTTP 200 and PNG content for `/og-image.png`. |

## Design system

| Element | Implementation |
| --- | --- |
| Brand and surfaces | Primary **Deep Green `#123D29`**, cream `#FAF8EF`, mint `#E4F2DF`, butter `#F5DF83`, white `#FFFFFF`, secondary text `#64766A`, primary hover `#1B5038`, border `#D8E4DA`. The default hero CTA computed to `rgb(18, 61, 41)` across all tested widths. Dark mode remaps foreground and surface roles for contrast. |
| Type and measure | Space Grotesk headings, Plus Jakarta Sans body, Caveat accents. Self-hosted fonts use swap. Body size scales from 1 to 1.125 rem, section headings from 2 to 3.5 rem. The page container caps at 76 rem and the text measure at 62 ch. |
| Layout and affordances | Spacing steps of 0.25, 0.5, 0.75, 1, 1.5 and 2 rem, 16–32 px standard gutters and 3–7 rem section padding. Card, photo and pill radius tokens. Primary/secondary button variants reuse the shared button. Visible keyboard focus uses a 3 px outline and offset. |
| Motion | 160 ms feedback, 420 ms entrances, 55 ms stagger and 300 ms settling, with a shared easing curve. One route observer controls reveals, sticky styling and marquee visibility. The marquee can be paused. Reduced motion disables landing animations. |

## Functional regression results

Tests used the production React client and SSR bundle with a local static-rewrite harness, the real Express routes, temporary PostgreSQL and Redis, synthetic accounts and one configured test plan. Fixture values are not claims about the operating kitchen.

| Journey | Result |
| --- | --- |
| Landing navigation and CTAs | Header, hero, joining, community and closing actions reached the appropriate login or registration route. Footer login, registration and all three policy links worked. Browser Back returned to the landing page. Checked direct entry to `#about`, `#menu`, `#how-it-works` and `#faq` at phone, tablet and desktop sizes. |
| Student registration | Completed the three-step browser form, including selecting a photo and an API-backed plan. The real registration endpoint returned 201 and the office-verification screen appeared. Only the external photo-host response was simulated. An independent API journey confirmed an inactive, unpaid member and a rejected pre-activation login. |
| Payment, activation and login | Recorded an office payment through the admin endpoint, then verified an active paid subscription. Browser sign-ins reached `/member`, `/admin` and `/staff/scanner` for their respective roles. Opened the protected `/admin/payments` screen. No money moved. |
| Email and recovery | The real OTP verifier consumed the issued test code and the account returned `emailVerified`. The browser followed forgot/reset password, submitted a valid reset, and login succeeded with the new password. Code and reset token were retrieved from isolated test storage. External delivery was not exercised. |
| Renewal and QR dining | Submitted and approved a member renewal. The initial payment and renewal produced two payment records. Generated a signed member QR, accepted its first staff scan and received `ALREADY_USED` on repeat. Fetched scanner sync data and submitted an empty sync batch. A fixture guest-pass deep link changed from payment pending to a rendered QR after approval. Physical scanning and replay of queued offline scans remain untested. |
| Meal information | Compared rendered time elements with the API fixture. Verified empty, malformed, independently failed and stalled responses, recovery via retry and a usable registration link during failure. With the browser set to Los Angeles, IST start, inclusive end, between-meal and after-last-meal cases produced the expected current/upcoming labels. Going offline suppressed live markers. After the one-hour freshness window elapsed and a refresh failed, the page retained both loaded rows and labelled them as previously loaded. |
| Contact and social | Verified the configured phone became a dialable `tel:` link and both configured social URLs appeared with their intended destinations. Missing brand data removed the links. External accounts and telephone delivery were not contacted. |
| FAQ and mobile menu | Opened and closed all FAQ items by keyboard. Opened mobile navigation, dismissed with Escape, verified focus returned to the trigger, followed the timetable anchor, and reached registration from the 320 px menu. |

## Responsive, accessibility and SEO results

| Production Chrome viewports | Observations |
| --- | --- |
| 320, 360, 375, 390 and 430 × 844 | Page width equalled viewport width. Visible text remained within bounds, photos decoded, and key actions measured at least 44 px high. At 320 px the page also passed a 200% browser-default-font reflow check. |
| 768 × 1024 and 844 × 390 landscape | Timetable stayed reachable below the sticky header. Menu, login, registration, FAQ and motion controls remained usable. |
| 1024, 1280, 1440 and 1920 × 900 | Desktop navigation and content stayed within the viewport. No clipped visible text, broken image references, console errors, uncaught page errors or failed requests in the healthy landing runs across the entire width matrix. |

Inspected fresh phone, tablet and desktop renders. The three-line headline and thali stayed visually dominant at all three widths. The earlier visual audit contains shareable [phone](visual-audit/landing-390.webp), [tablet](visual-audit/landing-768.webp) and [desktop](visual-audit/landing-1440.webp) captures. Additional layout findings are in the [responsive audit](landing-page-responsive-audit.md).

- axe-core reported **zero WCAG A/AA violations** in four tested states across WCAG 2.0/2.1 rules. These covered 390 px and 1440 px, both themes, the expanded phone menu and an open FAQ. Separate keyboard checks exercised skip-to-main, disclosures, focus return and fragment destinations.
- No active landing animations remained under reduced motion at the tested widths. The marquee pause control worked. Prior visual testing sampled nine text/background combinations, with minimum ratios of 4.55:1 in the light theme and 9.14:1 in the dark theme. [Visual audit](landing-page-visual-audit.md)
- SSR produced one main headline and factual page-specific description, Open Graph and Twitter copy. The social image, manifest, service worker, favicon and touch icon returned the expected content types locally. Social image metadata uses an inherited relative URL. Public crawler previews require a served public hostname.
- Real screen-reader speech, iOS Safari, Android WebView, camera hardware, installed-app updates and externally hosted previews remain unverified. Browser emulation and automated accessibility rules cover only part of those experiences.

## Performance

Three alternating cold mobile Lighthouse 13.7 runs per build used headless Chrome 150, the same machine, gzip static delivery, simulated mobile throttling and a 4× CPU slowdown. Both builds used the same local test API and configuration. Values below are medians. Script transfer includes request overhead recorded by Chrome.

| Mobile lab measure | Original | Redesign |
| --- | ---: | ---: |
| Lighthouse performance | 77 | **92** |
| Accessibility / SEO | 100 / 100 | 100 / 100 |
| Largest Contentful Paint | 3.98 s | **2.94 s** |
| Cumulative Layout Shift | 0.0000 | **0.0036** |
| Total Blocking Time | 416 ms | **91 ms** |
| Initial scripts / transfer | 16 / 200.4 KiB | **15 / 161.2 KiB** |

The hero was the measured LCP element. Its mobile transfer and initial JS met the plan’s budgets. The candidate LCP runs ranged from 2.94 to 3.32 seconds. CLS met the 0.1 target in all three runs. No field p75 LCP, CLS or INP measurements were available. TBT is a lab indicator and does not establish INP. CDN behavior, real API latency and device distribution still require a hosted environment.

## Engineering validation

| Check | Result |
| --- | --- |
| TypeScript and production build | `tsc --noEmit` and `npm run build:frontend` passed. Both client and SSR artifacts were exercised. |
| Scoped lint and formatting | ESLint passed on all landing components, the home route and root shell. Prettier passed for the landing directory and home route. The shared API client has the same 30 lint diagnostics as its original version. `git diff --check main` passed. |
| Frontend-wide lint | ESLint over the frontend excluding generated Android output returned **944 errors and 13 warnings**, versus **998 errors and 13 warnings** on the original tree with the same exclusion. The 54-error difference came entirely from the old home route. The unrestricted command including the Android bundle was stopped after more than seven minutes without a result. A green full-project lint gate cannot be claimed. |
| Automated suites | No frontend/backend JavaScript test script or test suite was found. The two existing Android example tests could not run because Java was unavailable to Gradle. The browser, API and fault-injection checks above were run separately. |
| Imports, dependencies and rendering | An additional TypeScript unused-symbol scan found no diagnostics in the changed source files. No new application package was required. Reviewed the shared button composition, reusable section primitives and both responsive placements of the same account-link component. Static sections have no per-scroll React state. Meal-clock updates are localized to the timetable, observers and listeners are cleaned up, and marquee pause state is local. This was a source and browser review, not production React profiling. |

## Release decision

Approve a **staging preview** if the scope and visual treatment are accepted. Before production sign-off, validate the public asset rewrites and social preview on the intended hostname, exercise real test email/photo delivery and camera scanning on supported devices, and confirm publication rights for the supplied photographs. The production decision should explicitly account for the remaining mobile LCP gap and inherited lint backlog. No deployment, push or merge was performed.
