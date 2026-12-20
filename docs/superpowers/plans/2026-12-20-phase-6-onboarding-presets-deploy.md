# Desk Planner — Phase 6: Onboarding, presets, mobile, accessibility, README, deploy

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the app ready for strangers and put it online. A first-time visitor lands on a short step-by-step setup, not on the author's room. The demo rooms and a blank room can be started at any time. The app works one-handed on a phone. The repo has a README with screenshots, and the build is ready for Cloudflare Pages with a strict security policy.

**Architecture:**
- **Presets.** A new pure module, `src/domain/presets/`, owns the four starting plans (§13). The spec's preset tests move there. The test fixtures in `testLayouts.ts` re-export the demo layouts, so the existing check tests keep their inputs.
- **Replacing the plan.** One new undoable reducer action, `replacePlan`, swaps in a whole layout (and optionally the person). Presets, onboarding's "Done" and Open file all use it, so each can be undone with Ctrl+Z.
- **Onboarding.** A pure `planFromAnswers(answers)` builds the layout and person from the wizard's answers. The wizard is a component that only collects answers. `loadInitial` reports a first visit, and `App` shows the wizard instead of the workspace until it finishes or is skipped.
- **Mobile.** Below 768 px the panel becomes a bottom sheet over the drawing, the toolbar keeps Undo/Redo/Share and folds the rest into a "More" menu, and a touch drag on the plan starts only after a long press.
- **Deploy.** `public/_headers` carries the CSP and security headers. `vite preview` serves the same headers, so the policy is tested locally before Cloudflare sees it. Cloudflare Pages setup and DNS stay with the owner.

**Tech Stack:** As phase 5. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-desk-planner-design.md` (§1, §4 anti-goals, §5 constraints, §9 eye height, §13 presets and onboarding, §14 mobile, §15 deploy, §16 testing, §17 phase 6)

## Global Constraints

- Everything in the earlier phases' Global Constraints and `CLAUDE.md` still holds: cm in the domain, braces on every `if`, no `any`, a pure domain, comments of 2 lines or fewer, and no placeholder text.
- "A new visitor must land on onboarding, not on someone's bedroom" (§4). The author's room exists only as demo presets.
- First visit = no URL state and no autosave (§13). A visitor with a saved plan or a link never sees the wizard unasked.
- Each onboarding step is skippable, and there is a "Try the demo instead" link (§13).
- Mobile: "view on top, panel in a bottom sheet; drag in plan by long-press to avoid fighting scroll" (§14). No horizontal scroll at 360 px (§5).
- No external requests at runtime (§5). The CSP allows only the site's own origin: `default-src 'self'`, with only the additions Task 7 names and justifies.
- Phase 4 (KVM advisor) is still skipped. No KVM tab, no KVM copy.
- Lighthouse Accessibility stays at 100 on mobile and desktop. axe runs on every new screen (wizard, preset dialog, bottom sheet).
- The owner does the Cloudflare account steps (creating the Pages project, connecting Git, adding the DNS record). The plan only prepares the repo and documents those steps.

## Review Focus

1. **A returning visitor never loses their plan to onboarding.** Expected: with a saved plan or a link, the wizard does not show; finishing or skipping the wizard is one undo step, never a reset. → Task 4 tests.
2. **Leaving the wizard part-way.** Expected: "Try the demo instead" and "Skip setup" both land on a working workspace, and a reload after either does not reopen the wizard (autosave has stored a plan). → Task 4 test.
3. **Odd answers in the wizard.** A room smaller than the desk, a door wider than its wall, zero monitors, no desk. Expected: the plan still builds and the checks report the problem with a number; nothing throws. → Task 3 tests.
4. **Touch on the plan.** A quick swipe starting on empty floor scrolls the page; a quick swipe starting on an item does not move it; a long press then drag moves it as one undo step. → Task 5 tests.
5. **The CSP breaks something only in production.** The 3D tab (drei `Html` labels), PNG export (`blob:` image), self-hosted fonts and zod must all work under the policy, with no CSP violations in the console. → Task 7 browser step under `vite preview`.

---

### Task 1: Presets

**Files:**
- Create: `src/domain/presets/presets.ts`, `src/domain/presets/presets.test.ts`
- Modify: `src/domain/checks/testLayouts.ts` (`demoBeforeWs` and `demoAfterWs` return the presets' layouts)

**Interfaces:**
- Produces:
  ```ts
  export interface Preset {
    id: 'small-office-before' | 'small-office-after' | 'bedroom-office' | 'blank'
    title: string        // shown in the preset dialog
    description: string  // one sentence, shown under the title
    layout: () => Layout // a fresh copy each call
  }
  export const PRESETS: readonly Preset[]  // in this order: blank, small-office-before, small-office-after, bedroom-office
  export function presetById(id: Preset['id']): Preset
  ```

- [ ] **Step 1: Write the failing tests** in `presets.test.ts`, each resolving the scene and running the checks with the default person and power:
  - `small-office-before`: the door check's max angle is `81.8 ± 1` (`asin(97/98)`); the monitor-fit check reports a 9 cm overhang on the left.
  - `small-office-after`: legroom is 75; the door opens fully with 21 cm to spare (the message contains `21 cm`).
  - `small-office-before` has a wall item 85 wide at z 155 (the shelf) and an item in the door zone labelled `Coats`.
  - `small-office-after` has 2 monitors with `catalogueId: 'dell-u2724d'` and `mount: 'arm'`, two towers 22 × 47 × 48 `under-right`, and a laptop `closed-vertical` at `desk-right`.
  - `bedroom-office` has a bed, a wardrobe and one workstation; no check returns `fail`; the door opens fully.
  - `blank` equals `initialEditorState().layout` (same room, no items, no workstations).
  - Every preset's description containing the word "assumed" exactly when its room depth is the assumed 300 (the two small-office ones); `layout()` returns a new object on each call.
  - `schema`: every preset's layout passes `parsePersisted(toPersisted(...))`.
- [ ] **Step 2: Run** `npx vitest run src/domain/presets` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement `presets.ts`.** Move the content of `demoBeforeWs` and `demoAfterWs` here, completing them to §13 (shelf 85 wide at h155, coats in the door zone, dual arm). Labels are plain ("Desk", "Shelf", "Coats"); layout names are "Small office, before", "Small office, after", "Bedroom office" and "Blank room". The bedroom office is the builder's call within these limits: room about 330 × 300, a double bed, a wardrobe, a nightstand, and a compact desk with one catalogue monitor (a 24″, `asus-pa248qv`) and a laptop.
- [ ] **Step 4: Point the fixtures at the presets.** `demoBeforeWs()` and `demoAfterWs()` in `testLayouts.ts` return `presetById(...).layout()`. Leave the simplified `demoBefore`/`demoAfter` alone.
- [ ] **Step 5: Run** `npm test` — Expected: all pass. If an existing check test changes value because the preset gained the shelf or coats, the preset is right and the test's expectation is updated in this commit, with a ledger ruling naming the test.
- [ ] **Step 6: Commit** `feat: add the demo and blank-room presets`

### Task 2: Replace the plan, undoably, and the "New plan" dialog

**Files:**
- Modify: `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/reducer.test.ts`, `src/state/history.test.ts`, `src/App.tsx`, `src/ui/Toolbar.tsx`, `src/ui/app.css`
- Create: `src/ui/NewPlanDialog.tsx`
- Test: `src/a11y.test.tsx`

**Interfaces:**
- Consumes: `PRESETS`, `presetById` (Task 1).
- Produces:
  - Action `{ type: 'replacePlan'; layout: Layout; person?: Person; compareWith?: Layout }`. It sets `layout`, sets `person` when given, sets `compare` to the Before/After pair when `compareWith` is given (same shape `startCompare` produces, with `compareWith` as `other`) or to `null` otherwise, and clears the selection.
  - `NewPlanDialog({ open, onClose, onChoose: (id: Preset['id']) => void, onSetUp: () => void })`.

- [ ] **Step 1: Write the failing tests.**
  - reducer: `replacePlan` swaps the layout, clears the selection, ends any comparison; with `person` it replaces the person; with `compareWith` it starts a comparison with the new layout active and `compareWith` as the ghost.
  - history: `replacePlan` is one undo step, and undo returns the previous layout *and* the previous comparison.
  - a11y: opening "New plan" from the toolbar shows a dialog titled "Start a new plan" listing the four preset titles plus "Set up step by step"; choosing "Small office, after" loads it; Ctrl+Z brings back the plant added before; axe finds no violations with the dialog open.
  - a11y: Open file with a valid plan, then Ctrl+Z, restores the plan from before the file (this replaces the reset).
- [ ] **Step 2: Run** `npx vitest run src/state src/a11y.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `replacePlan` in the reducer. `history.ts` needs no change: it is an ordinary edit.
  - Open file dispatches `replacePlan` with the file's layout and person instead of calling `load`. `load` stays for the initial load only.
  - `NewPlanDialog` reuses `ShareDialog`'s native-dialog pattern (showModal with the `open` fallback). Each preset is a button with its title and description. "Small office, after" passes `compareWith: small-office-before` so the demo opens in compare mode with the old room as a ghost. "Set up step by step" calls `onSetUp` (Task 4 wires it; until then it closes the dialog).
  - Toolbar gets a "New plan" button before Share.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck`, `npm run lint` — Expected: all clean.
- [ ] **Step 5: Commit** `feat: start a new plan from a preset, undoably`

### Task 3: Onboarding answers to a plan (pure)

**Files:**
- Create: `src/domain/presets/onboarding.ts`, `src/domain/presets/onboarding.test.ts`

**Interfaces:**
- Consumes: `defaultWorkstation`, `defaultPerson` (`src/data/workstation.ts`), `monitorById` (`src/data/monitors.ts`).
- Produces:
  ```ts
  export interface OnboardingAnswers {
    room: Room | null                                   // null = skipped → blank room's size
    door: { wall: Wall; offset: number; width: number; height: number; hinge: 'start' | 'end'; swing: 'in' | 'out' } | null
    window: { wall: Wall; offset: number; width: number; sill: number; height: number } | null
    desk: { width: number; depth: number; height: number } | null   // null = no workstation
    monitors: string[]                                   // catalogue ids, or 'custom'
    computers: { kind: Computer['kind'] }[]
    stature: number | null                               // null = default person
  }
  export const EMPTY_ANSWERS: OnboardingAnswers
  export function planFromAnswers(a: OnboardingAnswers): { layout: Layout; person: Person }
  ```

- [ ] **Step 1: Write the failing tests.**
  - `EMPTY_ANSWERS` gives the blank room's layout and `defaultPerson()`.
  - A full answer set gives a room of that size, one door with those fields, one window, one workstation against the back wall, centred, with the desk size given, monitors in order (`catalogueId` set, `custom` for 'custom'), and computers labelled "Computer 1", "Computer 2" with the default sizes `ComputersForm` uses (tower 20 × 45 × 45 under-right; laptop and mini get the builder's typical sizes on the desk's right).
  - `stature: 190` sets `person.stature` to 190 and leaves the other person fields at their defaults.
  - Monitors or computers answered while `desk` is null are ignored (no workstation to hold them).
  - Odd input does not throw: a 100 × 100 room with a 140 cm desk, a door wider than its wall, an unknown catalogue id (dropped). For the first, the `outside:<workstation id>` check fails with the amount outside the room.
  - The result passes `parsePersisted(toPersisted(...))`.
- [ ] **Step 2: Run** `npx vitest run src/domain/presets/onboarding.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement `planFromAnswers`.** Ids from `crypto.randomUUID()`. Window and door use the existing opening shapes from `model.ts`.
- [ ] **Step 4: Run** the file, then `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: build a plan from onboarding answers`

### Task 4: The onboarding wizard

**Files:**
- Create: `src/ui/Onboarding.tsx`, `src/ui/Onboarding.css`, `src/ui/Onboarding.test.tsx`
- Modify: `src/state/persistence.ts` (+ test), `src/main.tsx`, `src/App.tsx`, `src/ui/NewPlanDialog.tsx` wiring, `src/a11y.test.tsx`

**Interfaces:**
- Consumes: `OnboardingAnswers`, `EMPTY_ANSWERS`, `planFromAnswers` (Task 3); `replacePlan` with `compareWith` (Task 2); `presetById` (Task 1).
- Produces:
  - `InitialLoad` gains `firstVisit: boolean`: true only when there is no token in the hash and `readSaved` returned none (not invalid, not ok).
  - `App` prop `firstVisit?: boolean`; App state `onboarding: boolean`, initially `firstVisit`.
  - `Onboarding({ units, onFinish: (a: OnboardingAnswers) => void, onDemo: () => void, onSkip: () => void })`.

- [ ] **Step 1: Write the failing tests.**
  - persistence: no hash and nothing saved → `firstVisit: true`; a saved plan, a valid link, a broken link, or unreadable storage → `false`.
  - Onboarding: the steps run in the spec's order — "Your room", "Doors and windows", "Your desk", "Monitors", "Computers" — each with a heading that takes focus when the step opens and the text "Step N of 5". "Skip this step" moves on and leaves that answer at its empty value. "Back" returns with the answers kept. The last step's button is "Make my plan" and calls `onFinish` with the answers. "Try the demo instead" calls `onDemo`; "Skip setup" calls `onSkip`.
  - The "Your desk" step has "Your height" (for eye height, §9), in the current units.
  - App: with `firstVisit`, the wizard shows and the workspace does not; "Make my plan" shows the workspace with the planned room, and Ctrl+Z returns to the blank room, not to the wizard. "Try the demo instead" opens "Small office, after" in compare mode. Without `firstVisit` the wizard does not show. "Set up step by step" in the New plan dialog opens the wizard; finishing it there is one undo step.
  - a11y: axe finds no violations on each of the five steps.
- [ ] **Step 2: Run** the new tests — Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The wizard is a `<main>` with a form per step. Inputs reuse `LengthInput` so units work. Monitors use the catalogue `<select>` plus "Add monitor" (at most 4, the same limit as `MonitorsForm`'s `MAX_MONITORS`; export it from there); computers use a kind `<select>` plus "Add computer".
  - The step heading gets focus on step change (`tabIndex={-1}` and a ref). Under `prefers-reduced-motion`, no transition.
  - `onFinish` → `replacePlan(planFromAnswers(a))`, then show the workspace. `onDemo` → `replacePlan` with small-office-after and `compareWith` small-office-before. `onSkip` → show the workspace as it is (blank room).
  - Autosave already runs on any state change, so finishing, demo or skip all store a plan; skip stores the blank room, so the next visit is not a first visit. (Test: after skip, advance timers past `AUTOSAVE_MS`, and `localStorage` holds a plan.)
  - Copy: the intro line on step 1 is "Answer a few questions and Desk Planner draws your room to scale. You can change everything later." No other marketing copy.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck`, `npm run lint` — Expected: clean.
- [ ] **Step 5: Browser check** in `npm run dev` with localStorage cleared: walk the five steps with the keyboard only, finish, reload (no wizard), then New plan → Set up step by step → skip it. Screenshot at 360 px and at 1280 px.
- [ ] **Step 6: Commit** `feat: step-by-step setup for first-time visitors`

### Task 5: Mobile — bottom sheet, compact toolbar, long-press drag

**Files:**
- Modify: `src/App.tsx`, `src/ui/app.css`, `src/ui/Panel.tsx`, `src/ui/Toolbar.tsx`, `src/views/plan/useDrag.ts`, `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`
- Create: `src/views/plan/useDrag.test.tsx` (or extend the existing plan tests if a drag test file exists)
- Test: `src/a11y.test.tsx`

**Interfaces:**
- Produces: `LONG_PRESS_MS = 350` exported from `useDrag.ts`. Panel prop `sheet?: { open: boolean; onToggle: () => void }`.

- [ ] **Step 1: Write the failing tests.**
  - Drag with `pointerType: 'touch'`: moving past the threshold before `LONG_PRESS_MS` does not move the item and commits nothing; holding still for `LONG_PRESS_MS` (fake timers), then moving, moves it and commits once on release. Mouse and pen drags behave as today (no hold).
  - The plan `<svg>` has `touch-action: pan-x pan-y`; draggable item groups have `touch-action: none` (check the class, styles live in CSS).
  - Panel with `sheet`: a button "Show panel"/"Hide panel" with `aria-expanded` and `aria-controls` pointing at the panel body; toggling hides the body with the `hidden` attribute. Without `sheet`, no button.
  - Toolbar with `compact`: Undo, Redo, Share and a "More" button (`aria-expanded`, `aria-haspopup="true"`) are shown; the other actions are inside the menu it opens; Escape closes the menu and returns focus to "More".
  - a11y: axe clean with the sheet closed and open, and with the More menu open.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `useDrag`: for touch, start a timer on pointerdown; any move past `DRAG_THRESHOLD_PX` before it fires cancels the drag; when it fires, the drag arms (same path as today). Clear the timer on up/cancel.
  - The compact layout switches on `window.matchMedia('(max-width: 767px)')`, read through a small `useMediaQuery` hook in `src/ui/useMediaQuery.ts`, so tests can stub `matchMedia`.
  - The sheet: below 768 px the panel is `position: fixed` at the bottom, at most 70 dvh, scrolling inside; closed, only its header row with the toggle and the check summary ("N checks: x pass, y warn, z fail", computed) shows. The drawing gets bottom padding equal to the closed sheet's height so nothing hides behind it.
  - The More menu is a disclosure with a list of buttons, not an ARIA `menu` role (simpler, and each item is still a button).
- [ ] **Step 4: Run** `npm test`, `npm run typecheck`, `npm run lint` — Expected: clean.
- [ ] **Step 5: Browser check** with mobile emulation at 360 × 800: no horizontal scroll (`scrollWidth === 360`), the page scrolls when swiping on empty floor, a long press moves an item, the sheet opens and closes, the More menu reaches every action. Also 768 px and 1280 px look as before.
- [ ] **Step 6: Commit** `feat: bottom-sheet panel, compact toolbar and long-press drag on phones`

### Task 6: Deferred fixes from phases 1–5 that this phase touches

**Files:**
- Modify: `src/state/history.ts` (+ test), `src/state/persistence.ts` (+ test), `src/App.tsx`, `src/ui/Toolbar.tsx` (+ a11y test), `src/state/reducer.ts` (+ test)

**Interfaces:** none new.

- [ ] **Step 1: Write the failing tests**, one per fix:
  - history: typing "Option" into the layout name while comparing is one undo step (`renameLayout` merges like the `update*` actions).
  - persistence: a saved plan from a newer version (no link) gives the notice "Your saved plan was made with a newer version of Desk Planner, so a blank room is shown." and `holdAutosave: true`, so autosave does not overwrite it until the visitor edits.
  - a11y: Ctrl+Z with focus on the ghost checkbox undoes the last edit (only text-like inputs keep the native undo: `type` in text, number, search, email, url, tel, password, or a `textarea`).
  - reducer: ending a comparison after renaming the active layout keeps the new name; with the name still "After" or "Before", the original name comes back.
- [ ] **Step 2: Run** — Expected: each FAILS.
- [ ] **Step 3: Fix each** in the file named above. `firstVisit` stays false for the newer-version case (there is a plan, just not one we can read).
- [ ] **Step 4: Run** `npm test`, `npm run typecheck`, `npm run lint` — Expected: clean.
- [ ] **Step 5: Commit** one commit per fix:
  - `fix: one undo step when renaming a layout`
  - `fix: keep a saved plan from a newer version instead of overwriting it`
  - `fix: undo shortcuts work while a checkbox or radio has focus`
  - `fix: keep a layout's new name when a comparison ends`

### Task 7: Security headers, CSP and deploy files

**Files:**
- Create: `public/_headers`, `src/deploy.test.ts`
- Modify: `vite.config.ts`, `src/main.tsx` (zod `jitless`), `index.html` only if the build puts something inline that the CSP blocks

**Interfaces:**
- Produces: `public/_headers`, applied to `/*`:
  ```
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  ```
  Each addition to `'self'` goes in the commit message with its reason: `blob:` for the PNG export's image, `data:` for small assets Vite inlines, and `'unsafe-inline'` in `style-src` as a starting point. Styles React and drei set through the DOM do not need `'unsafe-inline'`, so the browser step tries the policy without it and keeps it only if the production build shows a violation.

- [ ] **Step 1: Write the failing test** `deploy.test.ts`: reads `public/_headers` and asserts the `/*` block holds the CSP above with `default-src 'self'`, no `unsafe-eval`, no host other than `'self'`, `frame-ancestors 'none'`, and the three other headers. It also asserts `vite.config.ts` exposes the same headers to `preview` (import the parsed headers from the config's helper).
- [ ] **Step 2: Run** `npx vitest run src/deploy.test.ts` — Expected: FAIL, file missing.
- [ ] **Step 3: Implement.**
  - `public/_headers` as above.
  - In `vite.config.ts`, a small `readHeaders()` that parses the `/*` block of `public/_headers` into a record, exported, and used as `preview.headers`, so `vite preview` enforces the same policy.
  - `z.config({ jitless: true })` once at startup in `main.tsx`, so zod never probes `new Function` (which a strict CSP reports as a violation).
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Browser check** with `npm run build` and `vite preview`: no CSP violations in the console while loading, opening the 3D tab, exporting SVG and PNG (intercept the anchor click, no real download), opening a share link, and printing (open the dialog only via the print sheet forced visible). Run Lighthouse on the preview (mobile and desktop): Best Practices and Accessibility 100.
- [ ] **Step 6: Commit** `feat: strict security headers for Cloudflare Pages`

### Task 8: README with screenshots, and the final pass

**Files:**
- Create: `README.md`, `docs/screenshots/plan.png`, `docs/screenshots/elevations.png`, `docs/screenshots/3d.png`, `docs/screenshots/compare.png`, `docs/screenshots/mobile.png`, `docs/screenshots/onboarding.png`
- Modify: `CLAUDE.md` (add `src/domain/presets/` to Architecture)

- [ ] **Step 1: Capture the screenshots** from `vite preview` with the "Small office, after" demo (compare mode for `compare.png`), each at 1280 × 800 except `mobile.png` (360 × 800) and `onboarding.png` (step 1). Each under 300 kB.
- [ ] **Step 2: Write `README.md`.** Sections, in this order:
  - What it is (two sentences, from §1) and a link to `https://desk.shaharariel.dev`.
  - The screenshots, each with alt text saying what it shows.
  - What it checks (the check table's names, one line each) and where the numbers come from (monitor catalogue with sources; rules of thumb labelled).
  - Privacy: no backend, no analytics; share links keep the plan after the `#`.
  - Accessibility: keyboard operation, screen-reader text for every check, axe in tests, Lighthouse 100.
  - Development: the commands from `CLAUDE.md`, and the architecture in five lines.
  - Deploying: the owner's steps — create a Cloudflare Pages project from the GitHub repo, build command `npm run build`, output `dist`, Node 24; add the custom domain `desk.shaharariel.dev` (Cloudflare adds the CNAME when the zone is on Cloudflare); `public/_headers` is applied automatically.
  - No badges, no emoji.
- [ ] **Step 3: Final pass.** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` (report the entry chunk size against phase 5's 426.6 kB). Keyboard-only walkthrough: wizard → workspace → New plan → compare → export → share dialog, with focus visible at each stop. Lighthouse mobile and desktop on `vite preview`: Accessibility 100.
- [ ] **Step 4: Commit** `docs: README with screenshots and deploy steps`
