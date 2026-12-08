# Mom’s Kitchen landing page visual audit

The thali and the three-line headline make the first screen recognisable. The handwritten “Every day.” adds warmth, while “Join the fam” and “Meal timings” give students two clear next steps. The main weakness appeared after the hero, where repeated rounded tiles and similar section layouts made the page feel more like an account portal. The refinements concentrate there and retain Deep Green `#123D29` as the brand ink.

| What stood out in the browser | Refinement |
| --- | --- |
| Three boxed meal windows immediately followed by another group of coloured cards made the timetable and kitchen story look alike. | Set the timetable as ruled rows with aligned times, an explicit time zone, and plain-language schedule markers. Kept the Bento treatment for the kitchen story. |
| Membership instructions and FAQ both used a heading on the left and stacked rows on the right. The mobile registration action appeared before the instructions. | Set the three joining steps across the page on wider screens. On phones, the registration link follows the office-verification and activation instructions. |
| The gallery promised “From stove to plate” but led with the finished meal. An arched corner competed with the second photograph. | Lead with the stove, then give the plated thali the larger frame. Straight edges and short handwritten captions let the two photographs carry the section. |
| The community panel gave its largest visual accent to a generic cutlery illustration. A hygiene claim elsewhere was more specific than the available evidence. | Removed the illustration and used the butter-yellow panel for the student message and meal-rating link. The preparation copy now describes what is visible on the chopping board. |

## Final full-page captures

| Phone | Tablet | Desktop |
| --- | --- | --- |
| [390 × 844 viewport](visual-audit/landing-390.webp) | [768 × 1024 viewport](visual-audit/landing-768.webp) | [1440 × 900 viewport](visual-audit/landing-1440.webp) |

## Verification and limits

Inspected the production page at section level and in full-page captures with Playwright and Chrome. At 320, 390, 768, and 1440 px, verified visible text stayed inside the viewport, the meal link reached the schedule, the FAQ worked by keyboard, the marquee paused, and the registration and login links reached their existing routes. Reduced-motion checks found zero active landing animations. The 320 px layout also passed a 200% browser-font check. Nine sampled text and background pairs measured at least 4.55:1 in light mode and 9.14:1 in dark mode.

The production build, TypeScript, landing-page ESLint, formatting, and whitespace checks passed. Frontend-wide ESLint, excluding generated Android files, still reports 944 existing errors and 13 warnings outside the landing files.

The local public configuration API responded during the initial review and timed out during final capture. The screenshots use the three meal windows read earlier and the existing empty-contact footer state. Device coverage used Chrome emulation. Physical iOS Safari, assistive-technology testing, student audience research, and independent verification of the photograph provenance were outside this review.
