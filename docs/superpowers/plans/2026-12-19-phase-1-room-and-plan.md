# Desk Planner — Phase 1: Room model, checks and plan view

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A running app where you set up a rectangular room with doors and windows, place furniture in a to-scale SVG plan view (drag, snap, keyboard), and see live door-swing, passage, collision and walkway checks with real numbers.

**Architecture:** Pure domain modules (`src/domain`) turn the editable `Layout` into a resolved `Scene` of absolute boxes and door geometry; checks read only the `Scene`. React components render the `Scene` and dispatch typed actions to a reducer. No workstation, persistence, 3D or export yet (later phases).

**Tech Stack:** Node 24, Vite (current stable, `react-ts` template), React, TypeScript strict, Vitest, ESLint (typescript-eslint).

**Spec:** `docs/superpowers/specs/2026-12-19-desk-planner-design.md`

## Global Constraints

- 1 unit = 1 cm in all domain code; inches only in UI display (§8.1).
- Coordinates: origin inside back-left corner, `x` along the back wall to the right, `y` into the room, `z` up (§8.1).
- Wall offsets run clockwise seen from above: back left→right, right back→front, front right→left, left front→back (§8.1).
- TypeScript `strict`; no `any` without a comment justifying it (ESLint `@typescript-eslint/no-explicit-any: error`).
- Never inline `if`: ESLint `curly: ['error', 'all']`.
- Domain code is pure: no React, no DOM imports under `src/domain`.
- Rotation only 0/90/180/270 (§3).
- Every threshold lives in `src/domain/checks/thresholds.ts`, named, with a one-line rationale; rules of thumb marked as such (§9).
- No runtime external requests; no placeholder/lorem text; every number shown is computed from the model.
- Comments only for genuinely hard code, 2 lines max.

## Review Focus

1. **Touching is not overlapping.** Two boxes sharing an edge (e.g. drawer at x 97–137 and desk starting at 137) must not be reported as a collision, and the door sweep must report contact at the exact angle, not one step early. → Task 3 and Task 5 tests.
2. **Door blocked when closed.** An item standing in the closed leaf's path (in-swing) must give 0° with the blocker named, not 90° or NaN. → Task 3 test.
3. **Unreachable target.** A walkway target fully enclosed must give `fail` with value 0 and "no path", not throw or hang. → Task 5 test.
4. **Zero / negative sizes.** Typing 0 or a negative width, depth or room size must be clamped to 1 cm by the reducer, never produce empty boxes or division by zero. → Task 6 test.
5. **Two doors whose swings overlap.** Each door's sweep treats the other door's closed leaf as an obstacle, and the overlap is reported. → Task 5 test.

---

### Task 1: Repo, tooling and units

**Files:**
- Create: project via `npm create vite@latest . -- --template react-ts` in `C:\Users\Shaha\Desktop\Dev\desk-planner`
- Create: `src/domain/units.ts`, `src/domain/units.test.ts`
- Modify: `eslint.config.js`, `package.json` (scripts), `tsconfig.app.json` (`strict: true`, `noUncheckedIndexedAccess: true`)
- Create: `.gitignore` additions (`node_modules`, `dist`, `.vite`), `.nvmrc` (`24`)
- Create: `CLAUDE.md` — commands (`test`, `typecheck`, `lint`, `dev`), the domain/scene/checks/views split and its one rule (views and checks read only the `Scene`), units and coordinate conventions, the thresholds file, the accessibility bar (Task 8), links to the spec and plans

**Interfaces:**
- Produces: `cmToIn(cm: number): number`, `inToCm(inch: number): number`, `formatLength(cm: number, units: 'cm' | 'in', digits?: number): string`

- [ ] **Step 1:** `git init`, scaffold with the Vite `react-ts` template (the folder already holds `docs/`; keep it), `npm i -D vitest`. Remove the template's demo content (counter, logos, `App.css` demo styles).
- [ ] **Step 2:** Scripts: `"test": "vitest run"`, `"test:watch": "vitest"`, `"typecheck": "tsc -b --noEmit"`, `"lint": "eslint ."`. ESLint rules: `curly: ['error','all']`, `@typescript-eslint/no-explicit-any: 'error'`.
- [ ] **Step 3: Write the failing test** `src/domain/units.test.ts`

```ts
expect(cmToIn(2.54)).toBeCloseTo(1);
expect(inToCm(27)).toBeCloseTo(68.58);
expect(formatLength(98, 'cm')).toBe('98 cm');
expect(formatLength(61, 'in', 1)).toBe('24.0″');
expect(formatLength(81.79, 'cm', 1)).toBe('81.8 cm');
```

- [ ] **Step 4:** Run `npm test` → FAIL (module not found).
- [ ] **Step 5:** Implement `units.ts`. Default `digits` = 0.
- [ ] **Step 6:** Run `npm test && npm run typecheck && npm run lint` → all pass.
- [ ] **Step 7: Commit** — `chore: scaffold Vite React TS app with Vitest and lint rules` (include `docs/`).

### Task 2: Model types, defaults and wall frames

**Files:**
- Create: `src/domain/model.ts`, `src/domain/walls.ts`, `src/domain/walls.test.ts`, `src/data/furniture.ts`, `src/data/furniture.test.ts`

**Interfaces:**
- Produces (in `model.ts`): `Wall`, `Room`, `Opening` (door | window | opening), `WallFeature`, `FurnitureItem`, `FurnitureKind`, `Layout { id; name; room; openings; wallFeatures; items }`, `Rotation = 0|90|180|270`, `Vec2 { x; y }`, `blankLayout(): Layout` (room 300 × 300 × 250, tiles off, one door on the `front` wall: offset 20, width 80, height 200, hinge `start`, swing `in`). Field names exactly as spec §8.2; `Layout` omits `workstations` until phase 2.
- Produces (in `walls.ts`): `wallLength(room, wall): number`, `wallFrame(room, wall): { start: Vec2; dir: Vec2; inward: Vec2 }`, `pointOnWall(room, wall, offset): Vec2`
- Produces (in `furniture.ts`): `FURNITURE_LIBRARY: readonly FurnitureTemplate[]` with `{ kind, label, layer, w, d, h }`; `createItem(kind: FurnitureKind, at: Vec2, id: string): FurnitureItem`

- [ ] **Step 1: Write the failing tests** `walls.test.ts` (room 274 × 300):

```ts
expect(wallFrame(room, 'back')).toEqual({ start: {x:0,y:0}, dir: {x:1,y:0}, inward: {x:0,y:1} });
expect(wallFrame(room, 'right')).toEqual({ start: {x:274,y:0}, dir: {x:0,y:1}, inward: {x:-1,y:0} });
expect(wallFrame(room, 'front')).toEqual({ start: {x:274,y:300}, dir: {x:-1,y:0}, inward: {x:0,y:-1} });
expect(wallFrame(room, 'left')).toEqual({ start: {x:0,y:300}, dir: {x:0,y:-1}, inward: {x:1,y:0} });
expect(wallLength(room, 'left')).toBe(300);
expect(pointOnWall(room, 'left', 202)).toEqual({ x: 0, y: 98 });
```

`furniture.test.ts`: every template has `w, d, h > 0`, unique `kind`, a non-empty label; `createItem('bed-double', {x:10,y:20}, 'a')` returns `{ id:'a', x:10, y:20, rotation:0, layer:'floor' }` plus the template size.

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Library (typical sizes, labelled in UI as "typical — edit to yours"): bed single 90×200×50, bed double 140×200×50, bed queen 160×200×50, bed king 180×200×50, wardrobe 100×60×200, drawer unit 40×50×60, bookshelf 80×30×180, nightstand 45×40×55, floor fan Ø40 → 40×40×110, armchair 80×85×90, plant 40×40×100, rug 160×230×1 (`layer:'rug'`), picture 60×3×40 (`layer:'wall'`), wall shelf 80×25×3 (`layer:'wall'`), TV 123×7×71 (`layer:'wall'`).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** — `feat: add room model types, wall frames and furniture library`

### Task 3: Geometry — boxes and door sweep

**Files:**
- Create: `src/domain/geometry/box.ts`, `src/domain/geometry/box.test.ts`, `src/domain/geometry/doorSweep.ts`, `src/domain/geometry/doorSweep.test.ts`

**Interfaces:**
- Produces: `Box2 { x; y; w; d }` (min corner + size), `Box3 extends Box2 { z; h }`, `overlap2(a, b): { w: number; d: number } | null` (null when touching or apart), `rotatedFootprint(w, d, rotation): { w; d }`, `segmentBoxDistance(p0: Vec2, p1: Vec2, b: Box2): number`
- Produces: `sweepDoor(input: { hinge: Vec2; closedDir: Vec2; openDir: Vec2; length: number; obstacles: { id: string; box: Box2 }[] }): { maxAngle: number; blockerId: string | null; contact: Vec2 | null }` — angle in degrees, 0…90.

- [ ] **Step 1: Write the failing tests**

`box.test.ts`:
```ts
expect(overlap2({x:97,y:0,w:40,d:38}, {x:137,y:0,w:137,d:60})).toBeNull();      // touching
expect(overlap2({x:0,y:0,w:50,d:50}, {x:40,y:10,w:50,d:50})).toEqual({ w:10, d:40 });
expect(rotatedFootprint(140, 200, 90)).toEqual({ w:200, d:140 });
expect(segmentBoxDistance({x:0,y:0}, {x:98,y:0}, {x:119,y:0,w:155,d:60})).toBeCloseTo(21);
```

`doorSweep.test.ts` (hinge (0,0), closed (0,1), open (1,0), length 98):
```ts
// demo "before": drawer at x 97..137, y 0..38
const r = sweepDoor({ ..., obstacles: [{ id:'drawer', box:{x:97,y:0,w:40,d:38} }] });
expect(r.maxAngle).toBeCloseTo(81.81, 1);   // asin(97/98)
expect(r.blockerId).toBe('drawer');
expect(r.contact!.y).toBeCloseTo(13.96, 1); // sqrt(98² − 97²)

expect(sweepDoor({ ..., obstacles: [{ id:'desk', box:{x:119,y:0,w:155,d:80} }] }).maxAngle).toBe(90);
expect(sweepDoor({ ..., obstacles: [] })).toEqual({ maxAngle: 90, blockerId: null, contact: null });
// item on the closed leaf's path → blocked at 0
expect(sweepDoor({ ..., obstacles: [{ id:'box', box:{x:0,y:40,w:30,d:30} }] }).maxAngle).toBe(0);
// box corner hit by the leaf body, not the tip: corner (40, 70) is reached first → atan2(40, 70) = 29.74°
expect(sweepDoor({ ..., obstacles: [{ id:'c', box:{x:40,y:40,w:30,d:30} }] }).maxAngle).toBeCloseTo(29.74, 1);
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `box.ts` (strict `<` comparisons so touching ≠ overlap).
- [ ] **Step 4:** Implement `sweepDoor` analytically. The leaf is a segment of `length` rotating from `closedDir` (θ=0) to `openDir` (θ=90). First contact with a convex box is either a box corner landing on the leaf, or the leaf tip landing on a box edge:

```
candidates = []
for each obstacle box:
  if segment(hinge, hinge + closedDir*length) intersects box (not just touches) → candidate 0
  for each box corner c with |c - hinge| <= length: θ = angle from closedDir to (c - hinge), toward openDir; if 0 <= θ <= 90 → candidate θ
  for each box edge: intersect circle(hinge, length) with the edge; for each hit point p: θ as above; if 0 <= θ <= 90 → candidate θ
maxAngle = min(candidates, 90); blocker/contact from the winning candidate
```

  Angle "toward openDir": `θ = atan2(dot(v, openDir), dot(v, closedDir))` in degrees.
- [ ] **Step 5:** Run → PASS.
- [ ] **Step 6: Commit** — `feat: add box geometry and analytic door sweep`

### Task 4: Resolve scene

**Files:**
- Create: `src/domain/scene/resolveScene.ts`, `src/domain/scene/types.ts`, `src/domain/scene/resolveScene.test.ts`

**Interfaces:**
- Consumes: `Layout`, `wallFrame`, `pointOnWall`, `rotatedFootprint`, `Box3`.
- Produces (in `types.ts`): `SceneBox { id: string; sourceId: string; role: 'furniture' | 'rug' | 'wall-item' | 'wall-feature'; label: string; box: Box3 }`, `SceneDoor { id; wall; hinge: Vec2; closedDir: Vec2; openDir: Vec2; width: number; height: number; swing: 'in' | 'out' }`, `SceneWindow { id; wall; from: Vec2; to: Vec2; sill; height }`, `Scene { room: Room; boxes: SceneBox[]; doors: SceneDoor[]; windows: SceneWindow[]; passages: { id; wall; from: Vec2; to: Vec2 }[] }`
- Produces: `resolveScene(layout: Layout): Scene`

Rules: floor/rug item at rotation r → footprint `rotatedFootprint(w,d,r)` at min corner `(x,y)`, `z=0`. Wall item / wall feature → box flush against the wall at `pointOnWall(offset)`, extending `width` along `dir`, `d`/`protrusion` along `inward`, at `z`. Door: hinge at the `offset` end (`hinge:'start'`) or `offset+width` end (`'end'`); `closedDir` = unit vector along the wall from the hinge toward the other jamb; `openDir` = `inward` for `swing:'in'`, `-inward` for `'out'`.

- [ ] **Step 1: Write the failing tests**

```ts
// demo door: left wall, room depth 300, offset 202, width 98, hinge 'end', swing 'in'
expect(scene.doors[0]).toMatchObject({ hinge:{x:0,y:0}, closedDir:{x:0,y:1}, openDir:{x:1,y:0}, width:98 });
// out-swing flips openDir
expect(sceneOut.doors[0].openDir).toEqual({ x:-1, y:0 });
// bed 140x200 rotated 90 at (10,20)
expect(boxOf(scene,'bed').box).toMatchObject({ x:10, y:20, w:200, d:140, z:0, h:50 });
// picture on back wall offset 50, z 150, 60 wide, 3 deep
expect(boxOf(scene,'pic').box).toMatchObject({ x:50, y:0, w:60, d:3, z:150, h:40 });
// picture on right wall (room 274 wide) offset 50 → against x=274, extends inward
expect(boxOf(scene,'pic2').box).toMatchObject({ x:271, y:50, w:3, d:60 });
// rug resolves with role 'rug'
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** — `feat: resolve layout into scene geometry`

### Task 5: Checks — door swing, passage, collisions, walkway

**Files:**
- Create: `src/domain/checks/types.ts`, `src/domain/checks/thresholds.ts`, `src/domain/checks/doorSwing.ts`, `src/domain/checks/collisions.ts`, `src/domain/checks/walkway.ts`, `src/domain/checks/runChecks.ts`, `src/domain/geometry/grid.ts`, one `*.test.ts` per check and for `grid.ts`

**Interfaces:**
- Consumes: `Scene`, `sweepDoor`, `overlap2`, `segmentBoxDistance`.
- Produces: `CheckResult` exactly as spec §9 (`id, title, status, value, unit, threshold, message, involves`), `runChecks(scene: Scene): CheckResult[]`
- Produces (in `grid.ts`): `buildOccupancy(scene: Scene, cell: number): Grid`, `clearance(grid: Grid): Float32Array` (distance in cm to nearest blocked cell or wall), `widestPath(grid, clearance, from: Vec2, to: Vec2): { width: number; bottleneck: Vec2 } | null`

Thresholds (`thresholds.ts`): `DOOR_ANGLE_PASS = 90`, `DOOR_ANGLE_WARN = 75`; `PASSAGE_PASS = 80`, `PASSAGE_WARN = 60` (rule of thumb); `WALKWAY_PASS = 75`, `WALKWAY_WARN = 60` (rule of thumb); `GRID_CELL = 5`.

Behaviour:
- **Door swing** (per in-swing door; out-swing doors are outside the room and pass with a note): obstacles = floor boxes with `z < door.height` (rugs excluded) plus every other door's closed leaf as a thin box. Value = max angle; message names the blocker and contact distance from the wall; when 90°, message gives the clearance at full open = min `segmentBoxDistance` from the open leaf to any obstacle.
- **Passage** (per door): clear width = `width × (1 − cos θmax)`.
- **Door swing overlap**: if two doors' swept sectors intersect → `warn` naming both.
- **Collisions**: pairwise `overlap2` between floor boxes (excluding rugs) → `fail`, value = `min(w, d)` of the overlap; boxes outside the room → `fail` with the amount outside; wall items overlapping a door/window span on the same wall (and in height) → `fail`. One aggregated result per pair.
- **Walkway**: from each door's inside threshold midpoint to each target (other doors; each bed's two long-side midpoints, 30 cm out). Value = bottleneck width = 2 × clearance along the widest path. No path → `fail`, value 0, message "No path from {door} to {target}." Widest path = maximin Dijkstra on 8-connected cells (priority = bottleneck so far, max-heap).

- [ ] **Step 1: Write the failing tests**

```ts
// doorSwing: demo "before" (drawer at x 97, y 0..38, door per Task 4)
expect(door.value).toBeCloseTo(81.8, 1); expect(door.status).toBe('warn');
expect(door.message).toContain('drawer'); expect(door.involves).toContain('drawer');
// demo "after": desk 155x80 at x 119 → 90°, pass, clearance 21
expect(doorAfter.status).toBe('pass'); expect(doorAfter.message).toContain('21 cm');
// passage
expect(passageBefore.value).toBeCloseTo(84.0, 0);  // 98 * (1 - cos 81.81°)
// collisions: touching drawer + desk → no collision result; overlapping by 10 → fail value 10
// collisions: bed hanging 15 cm past the right wall → fail value 15
// two doors whose sectors overlap → warn naming both ids
// walkway: room 300x300, door on front wall; two wardrobes leaving a 70 cm gap; target bed side behind them
expect(walk.value).toBeGreaterThanOrEqual(65); expect(walk.value).toBeLessThanOrEqual(75); expect(walk.status).toBe('warn');
// walkway: target fully boxed in → fail, value 0, message contains 'No path'
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `thresholds.ts`, `grid.ts`, then each check, then `runChecks` (stable order: door swing, passage, swing overlap, collisions, walkway).
- [ ] **Step 4:** Run `npm test` → PASS; `npm run typecheck && npm run lint` → pass.
- [ ] **Step 5: Commit** — `feat: add door swing, passage, collision and walkway checks`

### Task 6: State reducer and snapping

**Files:**
- Create: `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/reducer.test.ts`, `src/domain/snap.ts`, `src/domain/snap.test.ts`

**Interfaces:**
- Consumes: `Layout`, `createItem`, `rotatedFootprint`, `Box2`.
- Produces: `EditorState { layout: Layout; selectedId: string | null; units: 'cm' | 'in'; snap: { grid: 1 | 5 | 0; edges: boolean } }`, `Action` union: `addItem{kind, at}`, `moveItem{id, x, y}`, `nudgeItem{id, dx, dy}`, `rotateItem{id}`, `updateItem{id, patch}`, `removeItem{id}`, `updateRoom{patch}`, `addOpening{opening}`, `updateOpening{id, patch}`, `removeOpening{id}`, `select{id}`, `setUnits{units}`, `setSnap{patch}`; `reducer(state: EditorState, action: Action): EditorState`; `initialEditorState(): EditorState` (uses `blankLayout()`).
- Produces: `snapPosition(moving: Box2, others: Box2[], room: Room, opts: { grid: 0 | 1 | 5; edges: boolean; tolerance?: number }): { x: number; y: number }` — default tolerance 5 cm.

- [ ] **Step 1: Write the failing tests**

```ts
// rotate keeps the footprint centre: 140x200 at (0,0) → 200x140 at (-30, 30)
// updateItem / updateRoom clamp sizes to >= 1 (0 and -5 → 1)
// removeItem of the selected item clears selectedId
// nudgeItem moves by dx/dy exactly (no snapping)
expect(snapPosition({x:3,y:50,w:40,d:40}, [], room, { grid:0, edges:true }).x).toBe(0);             // wall
expect(snapPosition({x:142,y:0,w:40,d:40}, [{x:97,y:0,w:40,d:38}], room, { grid:0, edges:true }).x).toBe(137); // neighbour edge
expect(snapPosition({x:12.4,y:7.6,w:40,d:40}, [], room, { grid:5, edges:false })).toEqual({ x:10, y:10 });
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Ids via `crypto.randomUUID()`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** — `feat: add editor reducer and snapping`

### Task 7: Plan view

**Files:**
- Create: `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`, `src/views/plan/dimensions.ts`, `src/views/plan/dimensions.test.ts`, `src/views/plan/useDrag.ts`

**Interfaces:**
- Consumes: `Scene`, `CheckResult[]`, `EditorState`, `Action`, `snapPosition`, `formatLength`.
- Produces: `<PlanView scene checks state dispatch />`; `dimensionLines(scene: Scene, selectedId: string | null): DimLine[]` with `DimLine { from: Vec2; to: Vec2; offset: number; label: number }` (room width and depth always; selected item's width, depth, and distances to the nearest wall on each axis).

- [ ] **Step 1: Write the failing test** `dimensions.test.ts`: for room 274 × 300 with nothing selected → two lines labelled 274 and 300; with the 40 × 38 drawer at (97,0) selected → also lines labelled 40, 38, 97 (to the left wall) and 137 (to the right wall: 274 − 137).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `dimensions.ts`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Load the `frontend-design:frontend-design` skill and set the visual direction (CAD/blueprint language, design tokens as CSS custom properties, self-hosted JetBrains Mono + Atkinson Hyperlegible) before styling. Implement `PlanView`: SVG `viewBox` in cm with 30 cm margin; walls drawn 10 cm thick outside the room; door gaps in the wall; door arc solid from 0 to `maxAngle` and dashed from there to 90 when blocked (angle read from the door-swing check); windows as double lines; items as labelled rects (rugs hatched, wall items dashed); involved items of `fail`/`warn` checks get a pattern + outline (not colour alone); dimension lines from `dimensionLines`.
- [ ] **Step 6:** Interaction in `useDrag`: pointer → SVG coords via `getScreenCTM().inverse()`; live preview during drag, one `moveItem` (snapped) on `pointerup`. Each item is `<g tabIndex={0} role="button" aria-label="{label}, {w} by {d} cm at {x}, {y}">`; keys: arrows `nudgeItem` 1 cm, Shift+arrows 10 cm, `r` rotate, `Delete`/`Backspace` remove, `Escape` deselect. Visible focus outline.
- [ ] **Step 7:** `npm test && npm run typecheck && npm run lint` → pass.
- [ ] **Step 8: Commit** — `feat: add SVG plan view with drag, snap and keyboard`

### Task 8: App shell, side panel and browser check

**Files:**
- Create: `src/ui/Panel.tsx`, `src/ui/RoomForm.tsx`, `src/ui/OpeningsForm.tsx`, `src/ui/ItemList.tsx`, `src/ui/ItemProps.tsx`, `src/ui/AddFurniture.tsx`, `src/ui/ChecksList.tsx`, `src/ui/LengthInput.tsx`, `src/ui/app.css`
- Modify: `src/App.tsx`, `src/main.tsx`, `index.html` (title "Desk Planner", `lang="en"`)

**Interfaces:**
- Consumes: `reducer`, `initialEditorState`, `resolveScene`, `runChecks`, `PlanView`, `FURNITURE_LIBRARY`, `formatLength`, `inToCm`.
- Produces: `<LengthInput label valueCm units onChange(cm) min? />` (labelled number input showing the current unit, converting to cm).

- [ ] **Step 1:** `App`: `useReducer(reducer, undefined, initialEditorState)`; `scene = useMemo(resolveScene)`, `checks = useMemo(runChecks)`. Layout: plan on the left/top, panel on the right (stacks under 768 px, no horizontal scroll at 360 px).
- [ ] **Step 2:** Panel sections: Room (width, depth, height, units toggle, snap toggles), Doors & windows (add/edit/remove: wall, offset, width, height, hinge, swing / sill), Add furniture (library buttons, item placed at room centre then selected), Items (list; selecting focuses the item in the plan), Selected item (x, y, w, d, h, rotation buttons, label, remove), Checks.
- [ ] **Step 3:** `ChecksList`: each result as a list item with a status word and icon ("Pass" / "Warning" / "Fail"), title, value with unit, and message; wrapped in `aria-live="polite"` that announces only when a check's status changes (keep previous statuses in a ref).
- [ ] **Step 4: Text description.** `describeLayout(scene: Scene, checks: CheckResult[], units): string[]` in `src/domain/describe.ts` (pure, tested): one sentence per room, opening, item and check, e.g. "Double bed, 140 by 200 cm, against the back wall, 40 cm from the left wall." Rendered as the plan SVG's `<desc>` and as a collapsible "Layout as text" section, so screen readers and AI agents reading the page get the same information as the drawing. Plan SVG: `role="img"` with `<title>` + `<desc>`, interactive items keep their own roles.
- [ ] **Step 5: Automated accessibility tests.** `npm i -D @testing-library/react jsdom vitest-axe`; `src/ui/a11y.test.tsx` renders `<App />` and asserts `axe` has no violations, every form control has an accessible name, and the checks list exposes the status as text.
- [ ] **Step 6:** `index.html`: `<meta name="description">` written from the product intent, `theme-color`, `lang="en"`.
- [ ] **Step 7:** `npm test && npm run typecheck && npm run lint` → pass.
- [ ] **Step 8: Lighthouse.** `npm run build && npm run preview`, run a Lighthouse audit (chrome-devtools `lighthouse_audit`) for desktop and mobile. Target: Accessibility 100, Best Practices ≥ 95, SEO ≥ 95, Performance ≥ 90. Report the scores and any items not fixed.
- [ ] **Step 9: Browser check** — `npm run dev`, open in the browser pane. Verify: add a double bed and a drawer unit, drag them, snap to walls, rotate with `r`; put a drawer unit at 97 cm from a back-corner door hinge (door on left wall, hinge at back, 98 wide) and see the door check read 81.8° with the drawer outlined and the arc dashed beyond; collision appears and disappears when items overlap/touch; switch to inches; tab through items and move one with arrows; 360 px width has no horizontal scroll. Screenshot for the checkpoint.
- [ ] **Step 10: Commit** — `feat: add app shell with room, openings, furniture and checks panel`

---

**Phase 1 checkpoint:** stop, show the screenshot and test output, suggest the next phase.
