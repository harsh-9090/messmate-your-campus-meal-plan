# Mom’s Kitchen landing page redesign

**Review draft · 7 December 2026 · Implementation awaits approval**

A student arriving between classes should be able to register, check meal timings, or log in from the first screen. Let a close-up of the food introduce Mom’s Kitchen. Use Deep Green **#123D29** for the brand, a cream canvas for the editorial sections, and a compact timetable for the practical details students come back for.

The implementation boundary is the public home route `/`, its presentation components, and its own assets. Registration, payment, membership eligibility, and QR access continue through their existing screens and services. Approval of this document would authorize the landing-page work described below.

## 1. What students see today

I reviewed commit `bca4f17`, built the current frontend in an isolated directory, inspected the photos, and rendered the page in Chrome at 1440 × 900, 390 × 844, and 320 × 740. I simulated both public configuration requests failing to see what an arriving student would actually read. The isolated SSR output referenced a different stylesheet hash from the client build, so the local preview served the emitted stylesheet at the requested path. The observations below describe that local rendering. Production asset delivery and real-device performance still need a baseline.

| Area | Evidence in the current page | Redesign decision |
| --- | --- | --- |
| Navigation | The fixed desktop bar includes three anchors, login, registration, and a theme toggle. On mobile its only visible link is “Sign In”. At the 390 px viewport the document extended to 430 px and the sign-in link was clipped. | Use a compact, content-tested header with a visible login link and a small-screen section menu. Keep registration prominent in the hero. |
| Hero | The desktop thali photograph has a strong focal point. On the 390 px screen its top edge appeared around 815 px down, after a status pill, two buttons, and a row of claims. The forced headline break also leaves a single “a” on one line. | Bring the food into the opening composition, allow natural line wrapping, and give registration first visual priority. Move schedule information into a single section. |
| About | The offset kitchen photographs already give the page some character. The copy and tiles assert standardized nutrition, filtered water, inspections, and “100%” quality. The landing queries supply no evidence for those claims. | Keep the photographic rhythm. Use descriptive captions where provenance permits and explain the student experience using verified product facts. |
| Joining | The numbered sequence links to the right registration route and mentions office payment. Oversized circles and repeated CTAs occupy much of the section. “Instantly” overpromises access. | Use a concise ordered sequence that explains the office visit before the student starts registering. |
| Timetable | “Today’s Menu” leads to serving windows, generic dish descriptions, and a notice. The hero has a separate fixed dinner time. A missing window falls back to a hard-coded time. The notice specifies renewal by the first, while the terms refer to the subscription expiry date. | Label the destination “Meal timings”, preserve the `#menu` link, render configured windows, and direct policy questions to the existing terms. |
| Footer and search preview | Contact, opening hours, and social links are configurable. The route also contains sample contact details, `#` social links, and a “Best Mess in Pune” metadata claim. In the simulated outage the server returned HTTP 200 with sample details and “Kitchen is closed now”. | Render each available field independently. Use a factual route title and description that also work with empty configuration. |
| Visual and interaction consistency | The global theme uses Georgia display type, an Inter/system stack, and different OKLCH primaries in light and dark. The landing combines glass, broad shadows, glow, amber notices, tiny uppercase labels, and repeated motion wrappers. The server-rendered home contained seven links wrapping buttons. | Establish one landing type scale, one primary CTA treatment, flat colored surfaces, and a single interactive element for each action. |

The food imagery, recognizable crest, existing destinations, lazy loading below the fold, and ability to switch theme are worth carrying forward. The route currently combines metadata, fetching, layout, animation, copy, and footer SVGs in one 681-line file. [Landing route](../frontend/src/routes/index.tsx) · [Global styles](../frontend/src/styles.css) · [Membership terms](../frontend/src/routes/terms.tsx)

## 2. Architecture and business boundaries

| Layer | Current implementation | Implication for this project |
| --- | --- | --- |
| Workspace and delivery | npm workspaces contain a React 19 / TypeScript frontend and an Express / PostgreSQL backend with Redis caching. Vite builds TanStack Start client and SSR bundles. TanStack Router generates the route tree from files. Vercel rewrites static assets and dispatches other requests to the SSR handler. | Keep `createFileRoute("/")` as the entry point. Put extracted components outside `src/routes`. Use asset paths the deployment already serves. |
| Application shell | The root owns document metadata, CSS, the hydration splash, persisted light/dark class, service-worker registration, authenticated push setup, the React Query provider, pull-to-refresh, and toasts. The router enables scroll restoration. The PWA starts at `/login`. Capacitor loads the hosted site. | Scope the visual treatment to a landing wrapper. Keep the existing shell, installed-app entry, history, and mobile touch behavior. |
| Reusable UI | Tailwind v4 and shadcn-style Radix primitives supply buttons, badges, cards, and disclosure controls. Lucide and Framer Motion are installed. `Button` supports `asChild`. `ThemeToggle` updates the root class and persists the theme. | Use Router links with `Button asChild` or `buttonVariants`, a single mounted theme toggle, and the existing icons. Native sections, lists, and links cover most of the design. |
| Public data | The home loader uses one `Promise.all`. A failure in either request discards both results and seeds the windows query with an empty array that can remain fresh for an hour. On success, React Query seeds `["windows"]` and `["brandConfig"]` from the loader with one-hour freshness. Admin plan configuration and brand settings use those same keys. | Keep these two public reads, the keys, response shapes, and normal freshness. Give each response its own failure state within the landing route. |
| Authentication and registration | The shared API client uses `VITE_API_URL`, credentials, and the existing token-refresh path. Zustand persists the authenticated user. Login routes members to `/member`, staff to `/staff/scanner`, and admins to `/admin`. Registration collects a photo and personal details, a configured plan and start date, then credentials. Submission creates an inactive member and pending unpaid subscription. | “Register” links to `/register`. “Log in” links to `/login`. The registration success screen already explains ID verification and payment at the mess office. |
| Membership, payments, and QR | Admin tools record payments and handle membership and renewal requests. The member route determines what to show for pending, future, active, paused, or expired access. QR generation, staff scan validation, attendance, and offline sync live in their own modules. Dated menu items require authentication. | The public page can describe the journey and link to login. Keep price selection in registration and the working QR in the member area. A scheduled window describes the timetable only. |

Other public routes include `/forgot-password`, `/reset-password`, `/guest-pass/$token`, `/privacy`, `/terms`, and `/refunds`. Admin member, payment, finance, renewal, menu, plan, reporting, and staff screens sit under the existing admin layout. Preserve the paths, role checks, and deep links. [Workspace scripts](../package.json) · [Frontend dependencies](../frontend/package.json) · [Root shell](../frontend/src/routes/__root.tsx) · [Router](../frontend/src/router.tsx) · [API client](../frontend/src/lib/messmate/api.ts) · [Registration](../frontend/src/routes/register.tsx) · [Registration handler](../backend/src/routes/auth.js) · [Member dashboard](../frontend/src/routes/member/index.tsx) · [Scanner](../frontend/src/routes/staff/scanner.tsx)

## 3. Visual system

| Color | Role on the landing page |
| --- | --- |
| **Deep Green `#123D29`** | Fixed brand ink, primary CTA fill, headings, and footer. Use the exact value in both themes. Cream on green measures 11.44∶1 and white on green 12.17∶1. |
| **Warm Cream `#FAF8EF`** | Main light canvas and inverse text on dark green. Give open space around the photo and headings the same importance as a colored section. |
| **Soft Mint `#E4F2DF`** | Serving-window panel and occasional story tile. Deep Green text measures 10.47∶1. |
| **Butter Yellow `#F5DF83`** | One accent at a time, such as a drawn underline, a photo edge, or the scheduled meal marker. Deep Green text measures 9.14∶1. |
| **White `#FFFFFF`** | Quiet inset surfaces and text on Deep Green. |
| **Secondary Text `#64766A`** | Supporting copy at full opacity on cream (4.55∶1) or white (4.84∶1). Use Deep Green for body copy on mint and butter. Secondary Text measures only 4.16∶1 on mint and 3.63∶1 on butter. |

Use **Space Grotesk** for headings and the wordmark, **Plus Jakarta Sans** for navigation, paragraphs, times, and controls, and **Caveat** for an occasional short photo annotation. Keep schedule values, links, and instructions in Jakarta. Start the H1 at roughly 44 px on narrow screens and scale to 96 px using `clamp()` and a tight line height around 1.05. Section headings scale from 32 to 56 px. Body copy is 16–18 px with line height around 1.55 and a comfortable 55–65 character line. Self-host WOFF2 with swap and system fallbacks.

Use a 4 px spacing base, 16–32 px page gutters, a maximum content width around 76 rem, and 48–112 px between major sections. Use a dominant photograph, one smaller cropped detail, and a clear text column. Reserve pill shapes for actions and short status text. Use 16–28 px corners on bento tiles, quietly ruled schedule rows, and an asymmetric arch or oval on the hero image. A butter-colored crescent or a hand-drawn underline can supply the playful element without adding copy.

In dark mode, Deep Green becomes the canvas, cream the body text, and mint or butter a high-contrast action surface with Deep Green text. Scope palette, typography, focus, and hover rules under the landing wrapper, including overrides for the reused theme button. The approved logo artwork keeps its own colors. Use a cream focus outline on dark green and a green outline on pale surfaces.

## 4. Page composition

| Order and destination | Layout and content | Student action |
| --- | --- | --- |
| Header | Compact wordmark on a solid surface. Desktop links read “About”, “Meal timings”, “How to join”, and “Log in”, with one primary “Register” link. On narrow screens keep the wordmark, login, and a labeled menu control in the bar. Put anchors and the theme toggle in the expanded navigation, with one toggle instance across widths. | Return to the top, jump to a section, or open an existing account. |
| Hero | Cream opening spread with a short headline and a large overhead thali, offset across a 5/7 desktop grid. The proposed headline is **“Between classes, there’s Mom’s Kitchen.”** Follow with one sentence about registering for a student meal plan. Place the plate against one butter accent. On mobile, let the photograph follow the short action row immediately. | Primary “Register” → `/register`. Secondary “Meal timings” → `#menu`. |
| Meal timings · `#menu` | Put the most useful repeat-visit information immediately after the hero. A mint panel pairs a short heading and time-zone label with legible rows for each returned meal. Label the current window “Scheduled now” so students can distinguish the published timetable from live kitchen operations. | Check a meal and its time at a glance. |
| About · `#about` | An asymmetric bento combines a large kitchen-preparation photo, a smaller food detail, and a short account of how students use their membership. Give the images distinct subjects. Use a descriptive, handwritten caption only when it adds something the photo alone cannot convey. | Understand the kitchen and the role of the member pass. |
| How to join · `#how-it-works` | On a light surface, set three short steps in an ordered list. **Register online** with personal details, plan, and start date. **Visit the mess office** for ID verification and subscription payment. **Use your member pass** for eligible meals after activation. Show these across one row on wide screens and in one reading column on phones. | “Register” → `/register`. Returning students can use “Log in” → `/login`. |
| Footer | Deep Green closing block with the wordmark, available contact details, valid social links, internal navigation, and legal links. Opening hours belong with contact details and may differ from meal windows. Avoid an empty contact column. | Call a configured number, follow a configured social profile, or visit `/privacy`, `/terms`, and `/refunds`. |

Use concise labels consistently in header and footer. Keep the existing fragment IDs so saved links continue to land correctly. The public content set consists of approved brand copy, configured details, and capabilities verified in the application. Remove the legacy student count, percentages, static menu and next-meal claims, and unsupported policies from the presentation. Omit testimonials, prices, founding dates, and sourcing or health claims unless separately supplied and approved. The preferred SEO title is “Mom’s Kitchen | Student Meal Plans”, with a short description of registration and meal timings. Inspect the merged SSR title, description, Open Graph, and Twitter tags and supply factual home-route overrides where needed.

## 5. Data and component design

Keep orchestration in `routes/index.tsx`. Pass typed props to the visual sections. The public endpoints already provide the necessary information.

| Condition | Rendering rule |
| --- | --- |
| Both config reads succeed | Use the exact returned windows in API order and format their start/end values with `formatTime12h`. Render each populated brand field independently. Keep successful loader results as initial React Query data. |
| Only one read succeeds | Settle the requests independently in the home loader. Pass the successful value through. Represent failure separately from a successful empty response. Let the existing query retry the failed read, keeping a failed placeholder out of the shared cache. |
| Windows loading, empty, or failed | Reserve a small stable schedule area. Loading may say “Loading meal timings…”. A successful empty array gets “Meal timings haven’t been listed.” An error gets “Meal timings are unavailable” and a local retry bound to the same query. Registration and login remain usable. |
| Partial or malformed windows | Show only usable configured rows. Accept the supported hour/minute formats, including database times with seconds. Never fill a missing meal, time, or dish from a template. If a background refresh fails, distinguish previously loaded timings from a fresh result and suppress the current marker until trustworthy. |
| A known window is current | Reuse `getActiveMeal(windows, now)` with a landing-local presentation clock aligned to the kitchen’s IST wall time. The helper reads local hours and minutes, and the scan service uses IST. Render the timetable on the server, add the marker after hydration, and update it on minute changes and tab return. Clear the timer on unmount. Outside a configured window, simply show the timetable. |
| Brand data is partial or absent | Trim fields. Render configured address, phone, and opening hours only where populated. Use a dialable `tel:` target for a valid number and allow only usable HTTP(S) social destinations. Collapse missing fields and placeholder links. Use neutral metadata with no empty or undefined fragments. |

The backend filters for active windows and orders them by start time. Its public brand route intentionally returns empty strings when configuration is missing. Its menu route requires a token. Keep the cached `MealWindow[]` in its existing shape and adapt it for display only after reading it. The footer consumes the existing `BrandConfig` type. [Public configuration](../backend/src/routes/config.js) · [Menu access](../backend/src/routes/menus.js) · [Types](../frontend/src/lib/messmate/types.ts) · [Time helpers](../frontend/src/lib/messmate/dateHelpers.ts) · [Scan time reference](../backend/src/services/scanValidator.js)

### Planned file changes after approval

| Path relative to the repository | Responsibility |
| --- | --- |
| `frontend/src/routes/index.tsx` · edit | Retain route, loader, query hooks, and head. Handle independent results, derive display props, and compose the page. |
| `frontend/src/components/landing/LandingHeader.tsx` · add | Wordmark, shared section links, one theme control, and an accessible mobile disclosure. Use a real button with `aria-expanded` and `aria-controls`. Close on selection or Escape and restore focus appropriately. |
| `frontend/src/components/landing/LandingHero.tsx` and `KitchenStory.tsx` · add | Opening photograph and actions, followed further down by the about bento. Keep static content and image sizing close to their markup. |
| `frontend/src/components/landing/MealTimings.tsx` · add | Typed schedule rows, state messages, optional retry, and the presentation clock. Receive results from the route. |
| `frontend/src/components/landing/HowToJoin.tsx` and `LandingFooter.tsx` · add | Semantic steps and account links, plus conditional contact, socials, and policy navigation. |
| `frontend/src/components/landing/landing.css` · add | Import from the landing route. Namespace selectors, tokens, dark mode, responsive grids, motion, and font declarations. |
| `frontend/public/images/landing/` and `frontend/src/assets/landing/fonts/` · add as needed | Store approved responsive image derivatives and licensed font files with their license notices. Vite emits imported fonts through the existing `/assets/` path. |

Reuse the existing button, theme toggle, Router `Link`, Lucide icons, and `cn`. Keep shared primitives, global tokens, generated route tree, auth store, API client, QR tools, backend, schemas, lockfiles, PWA files, native project, and deployment configuration outside the implementation diff. The current stack covers the design.

## 6. Photography and asset requirements

All five food/kitchen WebPs are 1024 × 1024. Sizes below are rounded KiB on disk. A file’s presence establishes availability. Documentary captions about the premises, people, or food served require confirmation from Mom’s Kitchen.

| Existing asset under `frontend/public/` | Finding and proposed use |
| --- | --- |
| `images/hero_thali.webp` and `images/fresh_meal.webp` · 248 KiB each | Byte-identical overhead thali on a wooden table. Use one source for the hero. Keep the plate rim and bowls inside the phone crop. |
| `images/moms_special_thali.webp` · 169 KiB | Second plated thali at an angle. Suitable for a tight food detail. Login and reset-password reference this original. |
| `images/mess_kitchen.webp` · 102 KiB | Wide-feeling kitchen scene with a person at work, supplied as a square. Verify the setting before captioning it as the Mom’s Kitchen premises. |
| `images/moms_fresh_cooking.webp` · 133 KiB | Cook preparing vegetables. Candidate for the main story tile. Registration and forgot-password use the original. |
| `images/logo.png`, `images/moms_kitchen_circular_badge.png`, touch and app icons | Existing 512 px logo and 256 px circular badge offer alternatives to enlarging the 180 px touch icon. The crest includes a date. Confirm it as approved artwork or lead with the simple text wordmark. |
| `og-image.png` · 1200 × 630 | Existing social image. Check its response and preview in staging. A replacement would be a landing-specific derivative if the existing image is unsuitable. |

For launch, confirm the origin and usage rights for one hero thali and one preparation image, including permission for identifiable people where relevant. If new photography is needed, request an overhead plate with room around the rim and a hands-at-work preparation shot that works as a portrait crop. An approved food detail can come from either original. Keep the text layout usable while photography is pending.

Make 480, 768, and up to 1024 px derivatives from the supplied originals, use explicit dimensions and accurate `srcset`/`sizes`, and preserve the shared filenames. Additional design assets are the three requested font families and a small CSS-drawn accent. The repo has no bundled font files for these families. [Image directory](../frontend/public/images) · [Deployment rewrites](../frontend/vercel.json)

## 7. Responsive behavior, motion, and accessibility

| Width | Layout behavior |
| --- | --- |
| 320–639 px | One column, 16 px gutters, compact navigation. Keep register and timings in an action group that wraps when needed. Show part of the hero photo in the initial 390 × 844 view. Stack bento tiles, keep times beside or below their meal labels, and let long contact details wrap. |
| 640–1023 px | Increase gutters to 24 px. Use a two-column bento where the content fits. Keep the compact header until its full set of links fits without clipping. A landscape phone or zoomed tablet must remain usable. |
| 1024 px and up | Introduce the asymmetric hero, a wide timetable with a narrow heading column, and three inline joining steps. Cap the measure on ultrawide screens. Keep DOM reading order consistent across breakpoints. |

Use a sticky header in normal flow with matching anchor scroll margins. Include a skip link, one page H1 in the settled landing content, section H2s, a real ordered list, named landmarks, descriptive image alternatives, and visible keyboard focus. Decorative shapes use empty alternatives or `aria-hidden`. Give controls a 44 × 44 px design target. Verify 4.5∶1 contrast for normal text, 3∶1 for large text and meaningful control boundaries, keyboard operation, focus visibility under the header, 200% text resize, and reflow at 320 CSS px. Test both themes and announce meaningful status changes without announcing each clock tick. [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/)

Keep hero copy, primary actions, and the timetable visible in the initial landing markup. Use CSS transitions around 150–200 ms for interactive states. A decorative photo edge may settle once over 250–350 ms with at most 8 px of travel. Focus and press states work without movement. Under `prefers-reduced-motion`, disable landing movement and smooth anchor scrolling, accounting for the existing root scroll rule while this route is active. Keep pull-to-refresh, scrolling, and the shared theme interaction usable on touch.

## 8. Performance and regression risks

In the isolated build, the home HTML referenced 16 distinct JS entry/preload files totaling approximately 197 KiB gzipped and one stylesheet of approximately 25 KiB gzipped. The current hero source alone is 248 KiB. Prioritize the correctly sized hero (`fetchPriority="high"`, eager loading), lazy-load later photos, reserve aspect ratios, and load fonts only where the landing uses them. Preload at most the critical heading font if the trace shows a benefit. Target a mobile hero at or below 150 KiB and initial JS at or below the remeasured baseline.

| Risk | Mitigation and verification |
| --- | --- |
| Shared cache changes affect scanner, member dashboard, or admin settings | Preserve existing query keys and value types. Seed only fulfilled reads, including a genuinely empty list. Exercise partial failure, recovery, and navigation between home and an authenticated route. |
| Theme or typography leaks into other screens | Scope rules and consume the existing toggle state. Compare login and registration before and after visiting home in each theme. |
| A public schedule suggests a meal is available or a member is eligible | Distinguish configuration failure, a published window, and a scheduled current window. Validate boundary minutes in IST, including on a device in another time zone. Membership access decisions stay with the member and scanner workflows. |
| Header, decorations, or motion obscure touch targets | Check the physical viewport against document width. Verify anchors, menu focus, back/forward, rotation, and pull-to-refresh on touch. Confine clipping to decorative layers. |
| Asset paths work in dev but fail on SSR, preview, or installed surfaces | Check emitted styles, fonts, photos, social image, app icons, and content types on a deployment preview after a hard reload. Keep the PWA start URL, Android host, and shared image originals intact. |
| Editorial copy drifts from operating practice | Review captions and every business claim against configured fields, the registration success screen, or approved policy. Keep unverified claims off the page. |

## 9. Phases and acceptance

1. **Review the plan.** Confirm the composition, the wording “Meal timings”, the proposed headline, and the photography available for publication. This is the approval point before application changes.
2. **Capture the implementation baseline and prepare assets.** On the same staging build/profile, save current desktop/mobile captures, route and network traces, transfer sizes, accessibility findings, and both themes. Verify the public asset paths and prepare approved photo crops and fonts.
3. **Build the route structure and data states.** Extract the landing sections, preserve links and query contracts, and implement empty, partial, error, recovery, and populated displays. Check rendered HTML and direct fragment entry before polishing.
4. **Apply the editorial design.** Implement scoped tokens, typography, imagery, responsive composition, focus treatments, and reduced-motion behavior. Review desktop and phone captures side by side.
5. **Validate the release candidate.** Run the checks below against the baseline and record results on the implementation change. Keep the landing diff independently reversible. A rollback restores the home presentation without a data migration.

| Test area | Acceptance criteria |
| --- | --- |
| Build and scope | Run `npm run build:frontend`, `npm run lint --workspace=frontend`, and `npm exec --workspace=frontend -- tsc --noEmit`. Record pre-existing diagnostics separately. The production build succeeds, changed files add no type or lint errors, and the reviewed diff contains only the landing files and approved assets. The frontend package currently has no web test script. |
| Content and data | Exercise both successful reads, each failing independently, both failing, an empty response, a missing meal, invalid times, blank contact fields, and recovery. Freeze the clock at a configured start, end, and just outside a window. An anonymous visit reads only the two existing configuration endpoints for landing content. Exact configured times appear only for valid rows. No invented availability, dishes, metrics, testimonials, prices, policies, or contact details appear in visible copy or metadata. |
| Navigation and semantics | Use pointer and keyboard from the hero, header, and footer. Every `/register`, `/login`, and legal link reaches its existing destination. Test direct entry at `/#about`, `/#menu`, and `/#how-it-works`, history navigation, and menu dismissal. One focus stop per action. |
| Protected journeys | With test accounts and disposable staging records, exercise registration through the pending state, office/admin activation and payment recording, member login and renewal, an eligible member QR, staff scan outcomes and offline sync, and admin access. Check password recovery and a fixture guest-pass deep link. Compare the existing route transitions, requests, and resulting states to baseline. |
| Responsive and accessible | Check 320, 390, 768, 1024, and 1440 px widths, phone landscape, both themes, text zoom, reduced motion, keyboard-only use, and a screen reader. Include iOS Safari and Android Chrome/WebView. No page-level sideways scroll, hidden actions, clipped times, inaccessible menu items, or obscured focus. Resolve critical/serious automated findings on the landing content and verify the manual checks above. |
| Performance and delivery | Compare three cold mobile lab runs on the same device/network profile using the median. Check LCP, CLS, image selection, font swapping, console/hydration, and the JS budget. Inspect responsiveness while opening the nav and toggling theme. Field targets at the 75th percentile are LCP ≤ 2.5 s, INP ≤ 200 ms, and CLS ≤ 0.1 where field data exists. Lab results and field results should be reported separately. [Core Web Vitals](https://web.dev/articles/vitals) |

**For review** — Please approve the plan or identify revisions to the visual direction, section order, or content before implementation begins.
