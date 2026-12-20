# Desk Planner — Phase 5: Compare, persistence, undo/redo, export, print

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a plan worth keeping and showing. The work survives a reload and can be shared by link. Every edit can be undone. Two layouts can be compared with a "what changes" list. The current drawing exports to SVG, PNG and JSON, and the plan, elevations and checks print on one true-scale sheet.

**Architecture:**
- **Validation.** All loaded state goes through one pure validator, `src/domain/schema.ts` (zod), with a version number and migrations. This covers the URL, localStorage and file import.
- **Undo/redo.** A history layer wraps the existing reducer. It keeps snapshots, merges rapid edits to the same field, and skips actions that only change what is selected or shown.
- **Compare.** Compare mode keeps the active layout in `state.layout`, so every existing reader is untouched, and the other layout in `state.compare.other`.
  - A pure `diffLayouts` produces the "what changes" list.
  - The plan draws the other layout as a ghost.
- **Export and print.**
  - Export serialises the drawing on screen with its computed styles inlined.
  - Printing renders a dedicated `PrintSheet` only while the browser is printing. It uses millimetre sizes taken from a pure `printScale`.

**Tech Stack:** As phase 3, plus `zod@^4`, which the spec names for `schema.ts` (§15). This is the only new dependency. Compression uses the platform's `CompressionStream('deflate-raw')`, with no library.

**Spec:** `docs/superpowers/specs/2026-12-19-desk-planner-design.md` (§2 goals, §3 non-goals, §11 extras, §15 architecture, §16 testing, §17 phase 5)

## Global Constraints

- Everything in the earlier phases' Global Constraints and `CLAUDE.md` still holds: cm in the domain, braces on every `if`, no `any`, a pure domain, comments of 2 lines or fewer, and no placeholder text (every number shown is computed).
- No backend, accounts or cloud storage (§3). The shared setup lives only in the URL **hash** (`#s=…`) so it never reaches a server (§15).
- Invalid input from any source (hash, localStorage, JSON file) shows a plain message and falls back. It never crashes and never shows raw error text (§15).
- No PDF library. "Save as PDF" is the browser's print dialog (§11).
- No external requests at runtime (§5).
- Phase 4 (KVM advisor) is skipped for now. The "what changes" list reports the gear the model already knows about (monitor arms and stands). KVM, adapter and cable items join it when phase 4 lands.
- Controls are keyboard operable and labelled. Status messages go through a polite live region. No horizontal scroll at 360 px, and Lighthouse Accessibility stays at 100.

## Review Focus

1. **Bad or foreign input.**
   - Inputs: a truncated hash, a localStorage blob from a future version, a JSON file of something else, or a layout with a negative size.
   - Expected: a message saying what happened, then the next fallback (hash → localStorage → blank). No exception reaches React. → Task 1 and Task 4 tests.
2. **Undo granularity.**
   - A drag is one undo step.
   - Typing "155" into a width field is one step, not three.
   - Selecting an item or switching units is never a step.
   - Undo after starting compare returns to a single layout. → Task 3 tests.
3. **Compare edge cases.**
   - An item deleted in "After" appears as removed and as a ghost.
   - An item added in "After" appears as added.
   - A workstation moved and resized reports both.
   - Ending compare keeps the layout being viewed.
   - Identical layouts say "No changes". → Task 5 tests.
4. **Print scale fallback.** A 300 × 300 room prints at 1:20, a 600 × 450 room at 1:50, and a room too big even for 1:50 prints fitted to the page and labelled "Not to scale". The scale bar's printed length matches the scale. → Task 7 tests.
5. **Sharing limits.** If the clipboard is unavailable or refused, the link is still shown in a selectable field. A share link for the demo-after layout stays under 2,000 characters. → Task 2 and Task 4 tests.

---

### Task 1: Persisted state schema

**Files:**
- Create: `src/domain/schema.ts`, `src/domain/schema.test.ts`
- Modify: `package.json`, `package-lock.json`, `src/state/actions.ts`, `src/state/reducer.ts`

**Interfaces:**
- Produces:
  - `EditorState` gains `compare: CompareState | null`, where `interface CompareState { other: Layout; ghost: boolean; originalName: string }`. `initialEditorState` sets it to `null`. Task 5 adds the actions that use it.
  - `SCHEMA_VERSION = 1`
  - `interface PersistedState { version: number; units: Units; layout: Layout; compare: CompareState | null; person: Person; power: PowerSettings }`
  - `toPersisted(state: EditorState): PersistedState`. It drops `selectedId` and `snap`, which are session-only.
  - `parsePersisted(input: unknown): { ok: true; state: PersistedState } | { ok: false; reason: 'invalid' | 'newer-version' }`
- The zod schema mirrors every type in `model.ts`, including the discriminated unions (`Opening` by `kind`, desk legs by `type`, monitor `mount`). Sizes must be finite and ≥ 1. Offsets and positions must be finite. The `rotation` field is one of 0, 90, 180 or 270.
- `migrations: Record<number, (old: unknown) => unknown>`, keyed by the version a migration upgrades *from*. It is empty for v1. `parsePersisted` runs the chain up to `SCHEMA_VERSION` before validating.

- [ ] **Step 1: Write the failing tests** in `schema.test.ts`:
  - `round-trips the demo after through toPersisted and parsePersisted`: deep-equal.
  - `round-trips a compare state`.
  - `rejects a layout with a negative desk width as invalid`.
  - `rejects a door with an unknown kind as invalid`.
  - `rejects anything that is not an object` (`null`, `'x'`, `[]`, `42`): all give `{ ok: false, reason: 'invalid' }`.
  - `refuses a newer version`: `{ ...valid, version: 2 }` gives `reason: 'newer-version'`.
  - `runs migrations from older versions`: with a test-only migration injected through a `parsePersisted(input, migrations)` second parameter, a `version: 0` object is upgraded and accepted.
- [ ] **Step 2:** `npm install zod@^4`, then run `npx vitest run src/domain/schema.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `schema.ts` as above. It is pure, with no DOM.
- [ ] **Step 4:** Run the same command. Expected: PASS. Then run `npm test`, `npm run typecheck` and `npm run lint`, all green.
- [ ] **Step 5: Commit** `feat: validate and version saved planner state`

### Task 2: Share-link codec

**Files:**
- Create: `src/state/shareLink.ts`, `src/state/shareLink.test.ts`

**Interfaces:**
- Consumes: `PersistedState` and `parsePersisted` (Task 1).
- Produces:
  - `encodeShare(state: PersistedState): Promise<string>`: JSON, then `CompressionStream('deflate-raw')`, then base64url (no padding). Returns the token only.
  - `decodeShare(token: string): Promise<ReturnType<typeof parsePersisted> | { ok: false; reason: 'unreadable' }>`
  - `shareHash(token) = '#s=' + token` and `tokenFromHash(hash: string): string | null`.

- [ ] **Step 1: Write the failing tests** (node environment):
  - `round-trips the demo after through the link`.
  - `keeps the demo after link under 2000 characters`.
  - `reports garbage as unreadable` (`'!!!'`, `''`, a valid base64url string of random bytes).
  - `reports a decodable but invalid state as invalid`.
  - `reads the token from #s= and ignores other hashes`.
- [ ] **Step 2:** Run `npx vitest run src/state/shareLink.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Decompression errors are caught and turned into `unreadable`.
- [ ] **Step 4:** Run the same command, then the full suite, typecheck and lint. Expected: PASS.
- [ ] **Step 5: Commit** `feat: encode the planner state into a compact share link`

### Task 3: Undo and redo

**Files:**
- Create: `src/state/history.ts`, `src/state/history.test.ts`, `src/state/useEditor.ts`, `src/ui/Toolbar.tsx`
- Modify: `src/App.tsx`, `src/ui/app.css`, `src/ui/a11y.test.tsx`

**Interfaces:**
- Produces in `history.ts`:
  - `HISTORY_LIMIT = 100`, `MERGE_WINDOW_MS = 1000`
  - `interface History { past: EditorState[]; present: EditorState; future: EditorState[]; lastKey: string | null; lastAt: number }`
  - `type HistoryAction = { type: 'edit'; action: Action; at: number } | { type: 'undo' } | { type: 'redo' } | { type: 'load'; state: EditorState }`
  - `historyReducer(h: History, a: HistoryAction): History`
  - `initialHistory(state: EditorState): History`
- Rules:
  - `select`, `setSnap` and `setUnits` change `present` without touching `past` or `future`.
  - Any other edit that changes state pushes the old `present` onto `past` (capped at `HISTORY_LIMIT`) and clears `future`.
  - Merge key: the `type` plus every id in the action plus the sorted patch keys. An edit with the same key as the last one within `MERGE_WINDOW_MS` replaces `present` without pushing.
  - `nudge*` actions merge on the same rule, so holding an arrow key is one step.
  - `load` resets the history.
  - `undo` and `redo` keep the current `selectedId` when the item still exists, and clear it otherwise.
- Produces in `useEditor.ts`: `useEditor(init: () => EditorState)` returns `{ state, dispatch, undo, redo, canUndo, canRedo, load }`. `dispatch` stamps `at: performance.now()`.
- `Toolbar` gets Undo and Redo buttons with `aria-keyshortcuts`, disabled when they can't act. A document `keydown` handler maps Ctrl/⌘+Z → undo, and Ctrl/⌘+Shift+Z or Ctrl+Y → redo. The handler ignores events whose target is an `input`, `select` or `textarea`, so those keep their native undo.

- [ ] **Step 1: Write the failing tests** in `history.test.ts`:
  - `undoes and redoes a move`.
  - `does not record selection, snap or unit changes`.
  - `merges three quick updates to the same desk width into one step`.
  - `does not merge updates more than a second apart, or to different fields`.
  - `clears redo after a new edit`.
  - `caps the history at 100 steps`.
  - `drops the selection when undo removes the selected item`.
  - a11y: `undoes an added plant with Ctrl+Z, and the toolbar has no axe violations`.
- [ ] **Step 2:** Run `npx vitest run src/state/history.test.ts src/ui/a11y.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement `history.ts`, `useEditor.ts` and `Toolbar`. `App` switches from `useReducer` to `useEditor`, and the toolbar sits in the header row.
- [ ] **Step 4:** Run the same command, then the full suite, typecheck and lint. Expected: PASS.
- [ ] **Step 5: Commit** `feat: undo and redo edits`

### Task 4: Autosave, share and JSON files

**Files:**
- Create: `src/state/persistence.ts`, `src/state/persistence.test.ts`, `src/ui/ShareDialog.tsx`, `src/ui/StatusMessage.tsx`
- Modify: `src/App.tsx`, `src/ui/Toolbar.tsx`, `src/ui/app.css`, `src/ui/a11y.test.tsx`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces in `persistence.ts`:
  - `STORAGE_KEY = 'desk-planner:v1'`, `AUTOSAVE_MS = 500`
  - `loadInitial(env: { hash: string; storage: Pick<Storage, 'getItem'> }): Promise<{ state: EditorState; notice: string | null; fromLink: boolean }>`
    - Order: hash token, then localStorage, then `initialEditorState()`.
    - Notices are exact text:
      - Unreadable or invalid link: `This link couldn't be opened, so your last saved plan is shown.`
      - Link from a newer version: `This link was made with a newer version of Desk Planner, so your last saved plan is shown.`
      - Invalid saved plan: `Your saved plan couldn't be read, so a blank room is shown.`
      - When there's no saved plan to fall back to, the first two end in `a blank room is shown.` instead.
  - `toEditorState(p: PersistedState): EditorState`, the inverse of `toPersisted`, with `selectedId: null` and the default `snap`.
  - `parseFile(text: string): ReturnType<typeof parsePersisted> | { ok: false; reason: 'unreadable' }`, plus `fileName(layoutName: string, ext: string)`: the name lowercased and slugged, e.g. `blank-room.json`.
- Wiring in `App`:
  - Load once on mount, and render nothing until loaded.
  - After loading from a link, call `history.replaceState` to remove the hash, so a reload shows the autosave and not the stale link.
  - Autosave `toPersisted(state)` to localStorage debounced by `AUTOSAVE_MS`.
  - Storage errors (quota, private mode) are caught once, with the notice `Changes can't be saved in this browser, so copy a share link to keep them.`
- Toolbar gets Share, Save file and Open file.
  - **Share** opens `ShareDialog`, a native `<dialog>` with a labelled read-only input holding the full URL and a Copy button. When copying fails, the dialog says `Select the link and copy it.`
  - **Save file** downloads `toPersisted` as JSON.
  - **Open file** is a labelled file input. A valid file `load`s; an invalid one shows `That file isn't a Desk Planner plan.`
- `StatusMessage` is a polite live region that shows the current notice with a Dismiss button.

- [ ] **Step 1: Write the failing tests** in `persistence.test.ts` (fake storage, no DOM):
  - `loads a valid link before the saved plan`.
  - `falls back to the saved plan with a notice when the link is broken`.
  - `falls back to a blank room with a notice when nothing valid exists`.
  - `says when a link is from a newer version`.
  - `ignores a saved plan that is invalid, with a notice`.
  - `names files from the layout name`.
- Also add to `a11y.test.tsx`: `opens the share dialog with a labelled link field and no axe violations`.
- [ ] **Step 2:** Run the two test files. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run them, then the full suite, typecheck and lint. Expected: PASS.
- [ ] **Step 5: Commit** `feat: autosave, share links and plan files`

### Task 5: Compare mode and the change list

**Files:**
- Create: `src/domain/compare/diff.ts`, `src/domain/compare/diff.test.ts`, `src/ui/CompareForm.tsx`
- Modify:
  - `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/reducer.test.ts`, `src/state/history.ts` (mark `setGhost` as a view action)
  - `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`, `src/views/plan/PlanView.test.tsx`
  - `src/App.tsx`, `src/ui/Panel.tsx`, `src/ui/TitleBlock.tsx`, `src/ui/a11y.test.tsx`

**Interfaces:**
- Consumes: `CompareState` on `EditorState` (Task 1).
- Actions:
  - `{ type: 'startCompare' }`: `other` becomes a copy of the active layout named `Before`, the active layout is renamed `After`, ids are kept, and `ghost: true`.
  - `{ type: 'switchLayout' }`: swaps `layout` and `other`.
  - `{ type: 'endCompare' }`: keeps the active layout and renames it back to `compare.originalName`.
  - `{ type: 'setGhost'; on: boolean }`.
  - `{ type: 'renameLayout'; name: string }`: renames the active layout. It is trimmed, and an empty name is ignored.
- Produces in `diff.ts`:
  - `type Change =`
    - `{ kind: 'added' | 'removed'; id: string; label: string }`
    - `| { kind: 'moved'; id; label; dx: number; dy: number; rotated: boolean }`
    - `| { kind: 'resized'; id; label; from: Size3; to: Size3 }`
    - `| { kind: 'room'; from: Size3; to: Size3 }`
    - `| { kind: 'opening'; id; label }`
    - `| { kind: 'gear'; label: string; count: number }`
  - `diffLayouts(before: Layout, after: Layout): Change[]`. It matches items and workstations by id. Gear covers monitor arms and stands: the count of monitors with `mount: 'arm'` or `'stand'` that is new in "after" compared with "before".
  - `describeChange(c: Change, units: Units): string`, for example `Moved Desk 40 cm right and 10 cm towards the front.` or `New: 1 monitor arm.`
- PlanView gets an optional `ghost?: Scene` prop. It draws the other layout's boxes behind the live ones as dashed outlines (`.ghost`), with `aria-hidden` and no pointer events. The plan's `<desc>` gains `Ghost: the Before layout.`, using the other layout's name.
- `CompareForm` is a panel section titled "Compare". It holds:
  - When not comparing: a `Start comparing` button.
  - When comparing: a "Showing" radio group with the two layout names, a name field for the active layout, a "Show the other layout as a ghost" checkbox, the "What changes" list (`No changes` when empty), and `Stop comparing` (keeps the layout being shown).
- TitleBlock shows the active layout name, which it already does through `layout.name`.

- [ ] **Step 1: Write the failing tests:**
  - In `diff.test.ts`:
    - `reports nothing for identical layouts`.
    - `reports an item removed and one added`.
    - `reports a workstation moved and resized`.
    - `reports a rotation as moved, rotated`.
    - `reports a room resize and a changed door`.
    - `counts two new monitor arms between the demo before and after`.
    - `describes a move in plain words, in cm and in inches`.
  - In `reducer.test.ts`:
    - `starts comparing with Before and After copies`.
    - `switches layouts and keeps both`.
    - `stops comparing on the layout being shown, with its old name`.
    - `ignores an empty layout name`.
  - In `PlanView.test.tsx`: `draws the ghost layout behind the live one, hidden from assistive tech`.
  - In `a11y.test.tsx`: `compares two layouts from the panel with no axe violations`.
- [ ] **Step 2:** Run the four files. Expected: FAIL.
- [ ] **Step 3:** Implement. `App` resolves the ghost scene only when `compare?.ghost` is on.
- [ ] **Step 4:** Run them, then the full suite, typecheck and lint. Expected: PASS.
- [ ] **Step 5: Commit** `feat: compare two layouts with a ghost overlay and a change list`

### Task 6: SVG and PNG export

**Files:**
- Create: `src/ui/exportDrawing.ts`, `src/ui/exportDrawing.test.ts`, `src/ui/download.ts`
- Modify: `src/ui/Toolbar.tsx`, `src/App.tsx`, `src/views/plan/PlanView.tsx`, `src/views/elevation/ElevationView.tsx` (forward a ref to the `<svg>`)

**Interfaces:**
- `INLINE_PROPS`: fill, stroke, stroke-width, stroke-dasharray, stroke-linecap, opacity, fill-opacity, font-family, font-size, font-weight, text-anchor, dominant-baseline, display, visibility.
- `serializeSvg(svg: SVGSVGElement): string`. It clones the SVG and copies each `INLINE_PROPS` computed value from the original element to its clone as a `style` attribute. It drops `class`, `tabindex` and event attributes. It sets `xmlns`, plus `width` and `height` from the viewBox in cm (`${w}cm`). It prepends a `<?xml …?>` header.
- `svgToPng(svgText: string, widthPx: number): Promise<Blob>`: an `Image` from a Blob URL drawn onto a canvas at 2× the viewBox, then `toBlob('image/png')`. Browser-only, so the browser check covers it.
- `download(blob: Blob, name: string)`: a temporary `<a download>`. File names come from `fileName(layoutName, 'svg' | 'png')` (Task 4) plus the drawing, e.g. `blank-room-plan.svg` or `blank-room-back-wall.svg`.
- Toolbar gets `Export SVG` and `Export PNG` buttons for the drawing on screen. The 3D tab disables them with `title` text: `Export is available for the plan and wall elevations.`

- [ ] **Step 1: Write the failing tests** (jsdom):
  - `serializes the plan with inline styles and no classes`: render `PlanView` for the demo after, serialise it, and assert it contains `xmlns="http://www.w3.org/2000/svg"`, `width="` with cm, no ` class="`, and no `tabindex`.
  - `keeps the title and description`.
- [ ] **Step 2:** Run `npx vitest run src/ui/exportDrawing.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it, then the full suite, typecheck and lint. Expected: PASS.
- [ ] **Step 5: Commit** `feat: export the plan and elevations as SVG and PNG`

### Task 7: True-scale print sheet

**Files:**
- Create: `src/views/print/printScale.ts`, `src/views/print/printScale.test.ts`, `src/views/print/PrintSheet.tsx`, `src/views/print/PrintSheet.css`, `src/views/print/PrintSheet.test.tsx`
- Modify:
  - `src/views/elevation/ElevationView.tsx`: extract `ElevationDrawing`, the `<svg>` alone, which `ElevationView` renders below its wall picker.
  - `src/App.tsx`, `src/ui/Toolbar.tsx`, `src/ui/app.css` (`@media print` hides the app and shows only `.print-sheet`), `src/ui/a11y.test.tsx`

**Interfaces:**
- `PRINTABLE_MM = { width: 180, height: 249 }`: the A4 and Letter printable area that fits both with 15 mm margins.
- `SCALES = [20, 25, 50]`
- `printScale(drawingCm: { width: number; height: number }, area = PRINTABLE_MM): { scale: number; toScale: true } | { scale: number; toScale: false }`
  - It returns the smallest scale denominator at which `drawingCm × 10 / scale` fits the area.
  - When none fits, it returns `toScale: false` with the scale that fits the page exactly, rounded up to an integer.
- `mmFor(cm: number, scale: number) = (cm * 10) / scale`
- `PrintSheet({ scene, checks, units, layout })`:
  - Page 1: the plan at its scale, a scale bar, the title block, and the check summary as text (one line per check: status word, title, value).
  - Page 2: the four elevations, sharing one scale chosen so the largest one fits half a page.
  - The SVGs get `width`/`height` in mm.
  - Each page shows `Scale 1:20` or `Not to scale`.
  - The plan is the existing `PlanView` with a no-op `dispatch`, inside a container with the `inert` attribute.
- Scale bar: 1 m long, in segments of 10 cm, drawn at `mmFor(100, scale)` mm and labelled `0` / `50 cm` / `1 m`. In inches the labels read `0` / `20″` / `39″` and the bar stays 1 m, because the scale is metric.
- Printing:
  - Toolbar `Print` sets `printing: true`, renders `PrintSheet` in `flushSync`, calls `window.print()`, then clears it on `afterprint`.
  - A `beforeprint` listener does the same for Ctrl+P.
  - `@page { size: auto; margin: 15mm }`.

- [ ] **Step 1: Write the failing tests:**
  - In `printScale.test.ts`:
    - `prints a 300 by 300 room plan at 1:20`. Use the plan's real drawing size, the room plus `2 × MARGIN`; export `MARGIN` from `PlanView` as `PLAN_MARGIN` in a `.ts` file to satisfy the lint rule.
    - `falls back to 1:50 for a 600 by 450 room`.
    - `fits a 1200 by 900 room to the page, not to scale`.
    - `draws the 1 m scale bar 50 mm long at 1:20`.
  - In `PrintSheet.test.tsx`:
    - `lists every check as text on the sheet`.
    - `labels the plan with its scale`.
    - `shows all four elevations`.
  - In `a11y.test.tsx`: `has no axe violations on the print sheet`.
- [ ] **Step 2:** Run the three files. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run them, then the full suite, typecheck and lint. Expected: PASS.
- [ ] **Step 5: Commit** `feat: print the plan, elevations and checks on a true-scale sheet`

### Task 8: Verification

- [ ] `npm test && npm run typecheck && npm run lint`, all green.
- [ ] `npm run build`, then check:
  - The entry chunk against phase 3's 313.8 kB (gzip 96.6). Report the zod cost.
  - `grep -l "WebGLRenderer" dist/assets/*.js` still lists only the ThreeView chunk.
- [ ] Browser check on the preview server:
  - **Persistence:** edit, reload, and the edit is still there. Copy a share link, open it in a new tab, and the hash disappears after load. Corrupt the hash, and the notice shows. Save a file and open it again.
  - **Undo:** drag, then undo (one step). Type a width, then undo (one step). Ctrl+Z inside a text field undoes only the field.
  - **Compare:** start comparing, move the desk in "After", and check the ghost and the change list. Switch layouts, then stop comparing.
  - **Export:** SVG opens in a browser tab at cm size with styles. The PNG is crisp.
  - **Print:** use print preview. Measure the scale bar in the PDF; it should be 50 mm at 1:20. Both pages should be clean, with no app chrome.
  - **Mobile:** 360 px has no horizontal scroll, with the toolbar wrapping.
  - Take screenshots.
- [ ] Lighthouse mobile on preview: Accessibility 100, Best Practices ≥ 95, SEO ≥ 95, plus a performance trace.
- [ ] Ledger the results.
