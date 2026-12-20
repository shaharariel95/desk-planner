# Drafting table restyle: design

Direction A from the design canvas "Desk Planner design directions". Picked over B (engineering grid, pencil lines), which looked best but read as too loose for a tool that measures rooms, and C (studio).

## Intent

Make the app look deliberate and memorable for the portfolio without losing precision. The app already has a drafting identity (vellum, graphite, non-photo blue, redline); this pass commits to it. Lines stay ruled and exact.

## Goals

- The plan reads as a drawing sheet lying on a drafting table: an off-white sheet with a paper edge, on a slightly deeper vellum ground, with the title block running along its bottom edge.
- The toolbar stops being a row of identical black buttons: Undo and Redo as an icon pair, file actions (Save file, Open file, Export SVG, Export PNG, Print) as quiet text buttons, Share as the one primary button in blue ink. New plan sits beside the wordmark.
- Fit checks read as a reviewer's markup: failures and warnings shown in full, passes folded into one line, "N passing", with a Show button that expands them.
- The selected item gets a highlighter fill behind its outline. The outline stays, so selection never relies on the yellow alone.
- The wordmark gets a dimension line under it. No other typographic flourish.
- The wizard and dialogs take the same sheet styling.

## Non-goals

- No new features. The wizard's live room preview is out of this pass.
- No new fonts: Atkinson Hyperlegible for the interface, JetBrains Mono for figures.
- Elevations and 3D views keep their drawing styles; only their surroundings change.
- No change to the phone layout's structure (bottom sheet, More menu); it takes the new colours and toolbar grouping.

## Anti-goals

- Anything hand-drawn or sketchy in the drawings.
- Losing Accessibility 100, axe-clean tests, visible focus, or the rule that a status is never told by colour alone.
- Shadows, rounded cards or gradients as decoration.

## Tokens

| Token | Hex | Use |
|---|---|---|
| `--vellum` | `#E3E8E6` | the table (page ground), slightly deeper than today |
| `--sheet` | `#FBFCFA` | the drawing sheet, panel and dialogs |
| `--graphite` | `#2B3036` | ink, text (kept) |
| `--ink` | `#1F4E79` | primary action, active tab, links, focus |
| `--redline` | `#B3261E` | failures (kept) |
| `--ochre` | `#8A5A00` | warnings (kept) |
| `--highlighter` | `#F4D35E` | selection fill only, under an outline |

Contrast to verify in the build: white on `--ink`, `--ink` and `--graphite-soft` on `--sheet` and `--vellum`, graphite on the highlighter.

## Behaviour changes

- Passing checks are collapsed by default behind "N passing" with a Show/Hide button (aria-expanded, aria-controls). Failures and warnings always show. The live-region announcement of check changes is unchanged.
- Everything else is visual.

## Constraints

- Every existing test keeps passing, or is updated only where it pins the old markup (the passing-checks list), with the change noted.
- Lighthouse Accessibility, Best Practices and SEO stay at 100 on desktop and mobile; the CSP stays as it is.
- Exports (SVG, PNG) and print keep today's behaviour. Exports copy computed styles, so a selected item's highlighter shows in an export just as today's focus stroke does.
- `prefers-reduced-motion` respected; the only motion is the passing list expanding.
- README screenshots are retaken at the end.

## Approaches

- **A, drafting table (picked).** Deepens the current identity; precise; mostly CSS with small markup changes in Toolbar, ChecksList and the sheet wrapper.
- **B, engineering grid table.** Most memorable, but pencil lines and hand lettering undercut trust in measurements.
- **C, studio.** Friendly and colourful, but the furthest from the drafting identity and closest to a generic app kit.

## Left to the builder

- Exact spacing, the sheet's edge treatment and the dimension-line drawing under the wordmark, matching the canvas mock.
- How the passing list expands (a disclosure inside ChecksList).
- Icon drawing for Undo and Redo (inline stroke SVG, labelled buttons).
