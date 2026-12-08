# Mom’s Kitchen landing page responsive audit

The public landing page passed the final Playwright layout and interaction checks at all ten requested widths. At the default text size, each viewport showed the three-line headline and both hero actions on the first screen. The measured visible controls were at least 44 × 44 CSS pixels. Implementation changes are confined to the [landing stylesheet](../frontend/src/components/landing/landing.css).

## Browser coverage

The before and after runs used the locally served production client and SSR build in Chrome 150 on Linux. Each run loaded the fonts and decoded the images, captured the full page, and scrolled through the Bento, gallery, FAQ, and footer. The checks compared document and viewport widths, inspected visible text ranges for clipping, measured control bounds, and exercised navigation and disclosures. Screens at 768 px and below used touch emulation.

| Viewport in CSS pixels | Navigation | Final Bento layout |
| --- | --- | --- |
| 320 × 568 | Compact login and menu | Photo followed by full-width text cards |
| 360 × 740 | Student login and menu | Full-width text cards |
| 375 × 812 | Student login and menu | Full-width text cards |
| 390 × 844 | Student login and menu | Full-width text cards |
| 430 × 932 | Student login and menu | Full-width photo, paired text cards, full-width dining pass |
| 768 × 1024 | Student login, register, and menu | Preparation photo alongside two stacked cards, pass below |
| 1024 × 768 | Inline navigation and account actions | Three-column editorial grid |
| 1280 × 800 | Inline navigation and account actions | Three-column grid within the shared container |
| 1440 × 900 | Inline navigation and account actions | Three-column grid within the shared container |
| 1920 × 1080 | Inline navigation and account actions | Three-column grid within the shared container |

## Issues and fixes

| Finding from the rendered page | Change and verified result |
| --- | --- |
| At 320 px, “Meal timings” wrapped below “Join the fam” and the thali started 495 px down the page. | Tightened the primary button padding, the gap between the actions, and the top inset at the narrow breakpoint. Both links now share a row and the thali starts at 427 px. [320 px hero comparison](responsive-audit/320-hero.webp) |
| At 320 px, the freshness card was 138 px wide and 355 px tall. Text frequently wrapped after one word. The photo label also covered two lines of the image. | Stacked the text cards through 400 px and aligned each icon with its heading. The freshness card now measures 288 × 146 px. Restored the intended Caveat font on the photo label, which fits on one line. [320 px Bento comparison](responsive-audit/320-bento.webp) |
| At 768 px, a 722 × 240 px image crop showed the cook but cut off the preparation surface. | Let the portrait occupy the left column across two rows. The 353 × 400 px crop shows the cook, hands, and chopping board. [768 px Bento comparison](responsive-audit/768-bento.webp) |
| The mobile logo was 35 px tall, the compact login was 38 px wide, the theme control was 40 px square, and footer links were 22–24 px tall. | Enlarged the hit areas independently of text and image sizes. Footer links keep their two-column phone layout, and policy links can wrap onto another row. |
| The hero text showed through the opening mobile menu. Anchor navigation left 71 px between the phone header and the meal heading, increasing to 123 px on a wide desktop. | Kept the panel opaque throughout its entrance and applied the motion to its contents. Shared the sticky header height with the menu and scroll offsets. The meal heading now lands 24 px below the header at every tested width. |
| At 320 px with a 200% browser default font, the menu and login moved beyond the right edge. Long headings and timetable text also outgrew their columns. | At very narrow text measures, show the existing crest with its accessible home-link name, protect the menu button width, and let timings and text cards use the full row. Retested at 125% and 200% with the navigation controls in bounds. |

## Interaction and data checks

- Opened mobile navigation by touch, checked Escape and focus return, and followed the meal link. Activated the skip link, reached the login and registration routes, and returned with browser Back.
- Tested 667 × 375 and 844 × 390 landscape layouts. The expanded menu and its focused links stayed inside the viewport. Resizing across the desktop breakpoint closed the mobile disclosure.
- Opened FAQ answers and closed them by keyboard. Checked dark mode, reduced motion, gallery crops, shared container edges, and the sticky header after scrolling.
- Exercised populated, empty, and overlapping timetable fixtures and a long optional contact block. Checked the compact layout with 4× CPU throttling and sampled animation frames for page-level horizontal overflow. These fixtures were local to the test server.

## Validation and limits

The production build, TypeScript check, landing-page ESLint, stylesheet formatting, and whitespace checks passed. Frontend-wide ESLint, excluding the generated Android tree, reported the existing 944 errors and 13 warnings outside the landing files.

Coverage used desktop Chrome and Chromium touch emulation. Physical-device behavior, iOS Safari, and Android WebView remain unverified. Login and registration coverage ended at arrival on their existing routes.
