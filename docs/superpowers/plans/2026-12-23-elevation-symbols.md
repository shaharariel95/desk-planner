# Elevation symbols Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draw sparse, front-view schematic symbols on elevation faces, with the same detail switch, print and export behaviour as the plan symbols.

**Architecture:**
- `src/views/elevation/elevationSymbolFor.ts` decides, from a face's `SceneBox` and the wall's `inward`, whether its front is in view and which symbol it gets.
- `src/views/elevation/FaceDetail.tsx` draws the symbol in a nested `<svg>` at the face rect.
- `ElevationDrawing` wires both in and adds `data-detail` and a `detail` prop.

**Tech Stack:** React 19, TypeScript strict, Vitest + Testing Library (jsdom), oxlint.

**Spec:** `docs/superpowers/specs/2026-12-23-elevation-symbols-design.md`

## Global Constraints

- No changes to `src/domain/`, the save format or share links. No new dependencies or images.
- Every `if` has braces. Comments at most 2 lines, never a changelog.
- Before every commit, `npm test`, `npm run typecheck` and `npm run lint` all pass. Stage only the files this plan names.
- Reuse `INSET`, `MIN_DETAIL_CM` and `DETAIL_MIN_PX_PER_CM` from `src/views/plan/ItemDetail.tsx`.
- Main chunk growth under 10 kB gzip over 149.16 kB (the `plan-symbols` build).

## Review Focus

- **Turned 15°:** a front symbol must not stretch over the projected face. Test in Task 1.
- **Item at 180°, its back to the room:** stays plain. Test in Task 1.
- **Laptop stood on its edge:** its face is narrow, so no screen is drawn. Test in Task 1.
- **Existing tests that count `.el-face rect`:** they must still pass; detail rects sit inside an `svg[data-symbol]`. Covered by Task 2's full run.
- **Coarse drawing, then Export SVG:** the detail shows. Covered by `serializeSvg`'s existing `data-export-show` test; checked in the browser in Task 3.

---

### Task 1: Symbol choice and drawings

**Files:**
- Create `src/views/elevation/elevationSymbolFor.ts`.
- Create `src/views/elevation/FaceDetail.tsx`.
- Test in `src/views/elevation/faceSymbols.test.tsx`.

**Interfaces:**
- Produces:
  - `export type ElevationSymbol = 'tower' | 'mini' | 'laptop' | 'monitor-panel' | 'chair' | 'under-desk' | 'bookshelf' | 'drawer-unit' | 'wardrobe' | 'armchair' | 'bed'`
  - `export function elevationSymbolFor(b: Pick<SceneBox, 'role' | 'kind' | 'angle' | 'shape'>, inward: Vec2, faceW: number): ElevationSymbol | null`
  - `export function FaceDetail({ name, x, y, w, h }: { name: ElevationSymbol; x: number; y: number; w: number; h: number }): JSX.Element | null`

- [ ] **Step 1:** Write the failing tests:
  - **Kind map:** for each role and kind in the type, a box at angle 0 with `inward = {x: 0, y: 1}` (the back wall) and `faceW` equal to its width gets its symbol. All four beds give `'bed'`.
  - **Plain:**
    - `desk-top`, `leg`, `monitor-stand`, nightstand, plant, a `wall-item` and a `wall-feature` give `null`.
    - The same bookshelf at 180° (its back in view), at 90° (its side) and at 15° gives `null`.
    - A `faceW` 10 cm shorter than its width (clipped) gives `null`.
  - **Facing on another wall:** at 90° a bookshelf's front faces −x (`turnPoint({x: 0, y: 1}, 90)` is (−1, 0)). So it gets `'bookshelf'` from the right wall (`inward = {x: −1, y: 0}`), and `null` from the left wall (`inward = {x: 1, y: 0}`).
  - **Bounds:** each symbol, drawn at faces 160×80, 45×50, 8×30 and 30×8, keeps every rect, line, circle and path point inside `[1, w − 1] × [1, h − 1]`. Use the same `drawnPoints` approach as `src/views/plan/symbols.test.tsx`.
  - **Typical face:** each symbol draws children on a 60×50 face.
  - **Small:** `FaceDetail` returns `null` under 4 cm on a side, and for a laptop face under 10 cm wide.
  - **Wrapper:** the group has class `el-detail`, `aria-hidden="true"` and `data-export-show`. The nested svg has `x`, `y`, `width` and `height` equal to the props, and `data-symbol={name}`.
- [ ] **Step 2:** Run `npx vitest run src/views/elevation/faceSymbols.test.tsx`. Expect it to fail: the modules don't exist yet.
- [ ] **Step 3:** Implement. The front test is `dot(turnPoint({x: 0, y: 1}, angle), inward) > 1 − 1e-6`, and the clip test is `|faceW − quadSize(shape).w| <= 1e-6`. Drawings follow the spec's table, front view only, using only `rect`, `line`, `circle` and `path` with absolute `M L Q C`.
- [ ] **Step 4:** Run the file, then the full gate (`npm test`, `npm run typecheck`, `npm run lint`).
- [ ] **Step 5:** Commit `feat: elevation symbols for item fronts`, staging the spec, this plan and the three files.

### Task 2: Draw them in the elevation, with the switch and print

**Files:**
- Modify `src/views/elevation/ElevationView.tsx` and `src/views/elevation/ElevationView.css`.
- Modify `src/views/print/PrintSheet.tsx`, at the `ElevationDrawing` call.
- Tests in `src/views/elevation/ElevationView.test.tsx` and `src/views/print/PrintSheet.test.tsx`.

**Interfaces:**
- Consumes `elevationSymbolFor` and `FaceDetail` from Task 1, `useScreenScale` (`../plan/useScreenScale`) and `DETAIL_MIN_PX_PER_CM` (`../plan/ItemDetail`).
- Produces the `ElevationDrawing` prop `detail?: 'auto' | 'always'`, defaulting to `'auto'`.

- [ ] **Step 1:** Write the failing tests:
  - **Front:** a bookshelf `testItem({ kind: 'bookshelf', x: 50, y: 0, w: 80, d: 30, h: 180 })` on the back wall. Its `g.el-face` contains `svg[data-symbol="bookshelf"]` with `x=50`, `width=80`, `height=180`, placed after the face's first rect and before its label.
  - **Side:** the same layout's left-wall elevation has no `.el-detail`.
  - **Switch:** stub `getScreenCTM` to return `a: 0.5`, then `a: DETAIL_MIN_PX_PER_CM`, and check that `svg.elevation-drawing` gets `data-detail` `coarse`, then `fine`. With `detail="always"` at 0.5 it is `fine`. Restore the stub afterwards.
  - **Print:** with the stub at 0.5, every `.print-elevations svg.elevation-drawing` is `data-detail="fine"`.
- [ ] **Step 2:** Run the tests. Expect them to fail.
- [ ] **Step 3:** Implement:
  - In `ElevationDrawing`:
    - `const inward = wallFrame(scene.room, wall).inward`
    - look up each face's box with `scene.boxes.find((b) => b.id === f.id)`
    - render `FaceDetail` after the face's rect when `elevationSymbolFor` returns a name
    - add a `useRef<SVGGElement>` on a `<g>` wrapping the faces, call `useScreenScale` on it, and set `data-detail` on the root
  - CSS:
    - `.el-face .el-detail * { fill: none; stroke: var(--graphite-soft); stroke-width: 0.4; stroke-dasharray: none; }`
    - `.el-monitor-panel .el-detail * { stroke: var(--vellum-raised); }`
    - `.elevation-drawing[data-detail='coarse'] .el-detail { display: none; }`
    - `.el-detail { pointer-events: none; }`
  - In `PrintSheet`, pass `detail="always"` to `ElevationDrawing`.
- [ ] **Step 4:** Run the full gate.
- [ ] **Step 5:** Commit `feat: draw elevation symbols, hidden when too small, always in print`.

### Task 3: Browser check and budget

- [ ] **Step 1:** Run the dev server from this worktree. Check the demo and the bedroom presets at desktop width and at 360 px: read the scale, take screenshots, and check that a turned item stays plain.
- [ ] **Step 2:** Force the drawing coarse in the page, `serializeSvg` it, and check the `data-export-show` groups are visible with their strokes inlined.
- [ ] **Step 3:** Run `npm run build`. Compare the main chunk with 491.37 kB raw / 149.16 kB gzip, and check `ThreeView` is still a separate chunk. Run Lighthouse Accessibility on the Wall elevations tab.
- [ ] **Step 4:** Report, then detach the worktree.
