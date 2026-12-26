# Desk Planner

A to-scale room and multi-PC desk planner. React + TypeScript (strict) on Vite, static, hosted on Cloudflare Pages at `desk.shaharariel.dev`.

- Design: `docs/superpowers/specs/2026-12-19-desk-planner-design.md`
- Plans: `docs/superpowers/plans/`

## Commands

- `npm run dev`: dev server
- `npm test`: Vitest, once (`npm run test:watch` to watch)
- `npm run test:agents`: asks fresh Claude agents to plan a room from the guides (uses Claude usage; run it after changing the room spec, links, `llms.txt` or `llms/`)
- `npm run typecheck`: `tsc -b --noEmit`
- `npm run lint`: oxlint, warnings fail
- `npm run build`: production build (only when a phase needs it)

## Architecture

- `src/domain/`: pure TypeScript. No React and no DOM.
  - `resolveScene(layout)` turns the editable `Layout` into a `Scene` of absolute boxes and door geometry.
  - Checks and all views read **only the `Scene`**, never raw state.
- `src/domain/presets/`: the starting plans (blank room, the small office before and after, the bedroom office) and `planFromAnswers`, which builds a plan from the setup wizard's answers.
- `src/domain/checks/thresholds.ts` holds every pass/warn/fail limit, each named and with its rationale. Rules of thumb are marked as such.
- `src/state/`: the reducer and typed actions. Sizes are clamped to at least 1 cm.
- `src/views/`: the SVG plan, and later the elevations and 3D. They render the `Scene`.
- `src/ui/`: the panel and its forms.

## Conventions

- 1 unit = 1 cm in all domain code. Inches exist only in the UI (`formatLength`, `LengthInput`).
- Plan coordinates:
  - The origin is the inside back-left corner. `x` runs along the back wall, `y` into the room, `z` up.
- Wall offsets run clockwise seen from above:
  - back: left → right
  - right: back → front
  - front: right → left
  - left: front → back
- Rotation is a whole number of degrees, 0–359, clockwise seen from above.
- Every `if` has braces (lint `curly: all`). No `any` without a justifying comment.
- Every number shown in the UI is computed from the model. No placeholder text.

## Accessibility bar

- Every control is keyboard operable and labelled, and focus is visible.
- Check results are announced as text, never by colour alone.
- The plan SVG has a `<title>` and a `<desc>` built from `describeLayout`.
- axe runs in the test suite. The Lighthouse target is Accessibility 100.
- Respect `prefers-reduced-motion`.
