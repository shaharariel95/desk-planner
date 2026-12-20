# Free Rotation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Floor items and workstations turn to any whole-degree angle. A Google Docs–style knob turns them in the plan, and every check measures the real turned shape.

**Architecture:** Every scene item gains a turned rectangle (`Quad`, four corners) beside its existing straight bounding `box`. The checks move from box arithmetic to quad arithmetic, kept in a new `geometry/shape.ts`. They must give today's exact values at 0/90/180/270. The views draw and place items from the quad. The reducer turns items about their centre.

**Tech Stack:** React 19, TypeScript strict, Vitest (jsdom where a test renders), zod 4, three/R3F.

**Spec:** `docs/superpowers/specs/2026-12-20-free-rotation-design.md`

## Global Constraints

- **Units and frame.** 1 unit = 1 cm. The origin is the inside back-left corner; `x` runs along the back wall, `y` into the room.
- **Angles.**
  - An angle is a whole number of degrees, 0–359, clockwise seen from above. A plan point turned by θ maps local (1, 0) to (cos θ, sin θ).
  - Every stored angle is normalised into 0–359: 360 → 0, −15 → 345.
  - At exact multiples of 90°, sine and cosine must be exactly 0 or ±1 (no `6e-17`). Every existing test must pass unchanged at those angles.
- **Position.** An item's `x, y` stays the top-left corner of the straight box around its turned shape, and the shape turns about that box's centre.
- **No new dependencies.**
- **Code style.**
  - Every `if` has braces; no inline ifs.
  - Comments: 2 lines max, no changelog comments.
- **Thresholds and messages.** No check threshold or message wording changes, except where a task below names it.
- **Accessibility.** axe stays clean. The knob is `aria-hidden` and not focusable. Its touch target is at least 24 × 24 CSS px.
- **Gates.** Each commit is gated on `npm test`, `npm run typecheck` and `npm run lint`.

## Review Focus

1. **Angle wrap-around.** Shift+R at 350° goes to 0°, not 360°, and the knob dragged past 359° wraps to 0°. Pinned in Task 6.
2. **Touching is not clashing.** Two turned items sharing an edge, or a turned item touching a wall, report no overlap and nothing outside the room. Pinned in Task 3.
3. **Old files.** A version-1 file with an item at 90° loads with the same `x, y`, and its scene shape equals today's box. Pinned in Tasks 1 and 2.
4. **Bad typed angles.** An empty, decimal (12.5), negative or over-359 angle in the panel field never stores an out-of-range or fractional angle. Pinned in Task 9.
5. **Undo after a knob drag.** One drag with pauses longer than a second still undoes in one step, back to the starting angle. Pinned in Task 6.

---

### Task 1: Angles in the model and file format

**Files:**
- Modify: `src/domain/model.ts:2` (`Rotation`)
- Create: `src/domain/geometry/angle.ts`
- Modify: `src/domain/schema.ts` (rotation, `SCHEMA_VERSION`, `migrations`)
- Modify: `CLAUDE.md` ("Rotation is 0, 90, 180 or 270 only.")
- Test: `src/domain/geometry/angle.test.ts`, `src/domain/schema.test.ts`

**Interfaces:**
- Produces:
  - `type Rotation = number` (whole degrees 0–359), in `model.ts`.
  - In `geometry/angle.ts`:
    - `normaliseAngle(deg: number): Rotation`, which rounds to an integer and wraps into 0–359.
    - `cosDeg(deg: number): number` and `sinDeg(deg: number): number`, exact at multiples of 90.
    - `nextAngle(from: Rotation, step: 90 | 15): Rotation`, the next multiple of `step` strictly above `from`, wrapped.
  - `SCHEMA_VERSION = 2`, and `migrations[1]` sets `version: 2` and changes nothing else.

- [ ] **Step 1: Write the failing tests**

```ts
// angle.test.ts
it('normalises into 0–359', () => {
  expect([360, -15, 725, 12.4, 12.6].map(normaliseAngle)).toEqual([0, 345, 5, 12, 13])
})
it('is exact at right angles', () => {
  expect([cosDeg(90), sinDeg(180), cosDeg(270), sinDeg(-90)]).toEqual([0, 0, 0, -1])
})
it('steps to the next multiple', () => {
  expect([nextAngle(32, 90), nextAngle(32, 15), nextAngle(90, 90), nextAngle(350, 15), nextAngle(270, 90)]).toEqual([90, 45, 180, 0, 0])
})
// schema.test.ts
it('accepts any whole-degree angle and rejects others', () => // parse a layout with an item at 32 → ok; 32.5, 360, -1 → invalid
it('opens a version-1 file unchanged apart from its version', () => // v1 fixture with an item at rotation 90 → ok, layout deep-equals the input's
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/domain/geometry/angle.test.ts src/domain/schema.test.ts`. Expected: FAIL, because `angle.ts` doesn't exist and 32 is rejected.

- [ ] **Step 3: Implement**

- Schema rotation: `z.number().int().min(0).max(359)`.
- Widen `Rotation`.
- Fix any type errors this causes, using `as Rotation` casts only where the value is provably 0–359.
- Change the CLAUDE.md line to: "Rotation is a whole number of degrees, 0–359, clockwise seen from above."

- [ ] **Step 4: Run the tests, typecheck and lint**

Expected: all pass.

- [ ] **Step 5: Commit**

`feat: angles are any whole degree, file format version 2`

### Task 2: Turned shapes in the scene

**Files:**
- Create: `src/domain/geometry/shape.ts`
- Modify:
  - `src/domain/geometry/box.ts`: remove `rotatedFootprint` once nothing uses it.
  - `src/domain/scene/frame.ts`
  - `src/domain/scene/resolveScene.ts`
  - `src/domain/scene/types.ts`
- Test: `src/domain/geometry/shape.test.ts`, `src/domain/scene/frame.test.ts`, `src/domain/scene/resolveScene.test.ts`

**Interfaces:**
- Consumes: Task 1's `cosDeg`, `sinDeg`, `Rotation`.
- Produces, in `geometry/shape.ts`:
  - `type Quad = readonly [Vec2, Vec2, Vec2, Vec2]`. Its corners, in order: back-left, back-right, front-right, front-left. At 0° the front faces +y.
  - `turnedBounds(w: number, d: number, angle: Rotation): { w: number; d: number }`. These are the straight box's extents: `w|cos|+d|sin|` and `w|sin|+d|cos|`.
  - `turnedRect(bounds: Box2, w: number, d: number, angle: Rotation): Quad`. This is the w×d rectangle turned about `bounds`' centre.
  - `quadOfBox(b: Box2): Quad`, for items that never turn.
  - `quadBounds(q: Quad): Box2`.
  - `quadCentre(q: Quad): Vec2`.
  - `quadEdges(q: Quad): [Vec2, Vec2][]`.
- Changes to `scene/types.ts`:
  - `SceneBox` gains `shape: Quad` and `angle: Rotation`. `box` stays the straight box, with its z and h.
  - `SceneWorkstation` gains `shape: Quad`. `footprint` stays its straight box.
- Changes to `frame.ts`:
  - `localPointToRoom(ws: SceneWorkstation, p: Vec2): Vec2`.
  - `localToRoomShape(box: Box2, size: { w: number; d: number }, placement: Workstation['placement']): Quad`.
  - `workstationToRoom` and `localToRoom` keep their signatures. They return the straight box around the turned local box, and are used where a box is still right.

- [ ] **Step 1: Write the failing tests**

```ts
it('turns a rectangle about its bounds centre', () => {
  const b = turnedBounds(120, 60, 90) // { w: 60, d: 120 }
  expect(turnedRect({ x: 10, y: 20, ...b }, 120, 60, 90)).toEqual([{ x: 70, y: 20 }, { x: 70, y: 140 }, { x: 10, y: 140 }, { x: 10, y: 20 }])
})
it('gives the bounding box at 30°', () => { // 120×60 at 30°: w ≈ 133.92, d ≈ 111.96 (toBeCloseTo, 2)
it('places a workstation point at 90° exactly as before', () => // localPointToRoom at 0/90/180/270 equals today's pointToRoom cases
it('resolves a 30° item with a turned shape and its straight box', () => // item 120×60 at x 100, y 100, 30°: box w/d ≈ 133.92/111.96, shape corners turned about (166.96, 155.98)
it('keeps every existing scene box at right angles', () => // demo preset: every SceneBox.shape equals quadOfBox(box) exactly
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/domain/geometry/shape.test.ts src/domain/scene`. Expected: FAIL.

- [ ] **Step 3: Implement**

- `resolveItem` uses `turnedBounds` and `turnedRect`.
- Wall items and wall features use `quadOfBox` with angle 0.
- Each workstation part's shape comes from `localToRoomShape`, and its `box` from `quadBounds` of that shape.
- The `localPointToRoom` formula is: room point = bounds centre + turn(p − local centre, θ).
- Replace the reducer's `rotatedFootprint` uses with `turnedBounds`.

- [ ] **Step 4: Run `npm test`, typecheck and lint**

Expected: all pass, with no existing test edited.

- [ ] **Step 5: Commit**

`feat: scene items carry their turned shape`

### Task 3: Overlap and outside-the-room on turned shapes

**Files:**
- Modify: `src/domain/geometry/shape.ts`, `src/domain/checks/collisions.ts`
- Test: `src/domain/geometry/shape.test.ts`, `src/domain/checks/collisions.test.ts`

**Interfaces:**
- Produces:
  - `quadOverlapDepth(a: Quad, b: Quad): number | null`. This is the smallest push that separates the two shapes (separating-axis test over both quads' edge normals). It returns null when that push is ≤ 1e-6.
  - `quadOutsideAmount(q: Quad, room: { width: number; depth: number }): number`. This is how far the furthest corner lies past the room's edges, or 0.
  - `quadOpeningOverlap(item: Quad, opening: Quad, along: Vec2): number | null`. This is the larger of the overlap's extent along the wall direction `along` and its extent across it. Measure it from the overlap polygon: clip the item to the opening's rectangle with Sutherland–Hodgman.

- [ ] **Step 1: Write the failing tests**

```ts
it('equals min(w, d) of the overlap for straight boxes', () => // quadOfBox pairs from collisions.test fixtures → same values as overlap2
it('measures a 45° square into a straight one', () => // 40×40 at 45° centred (100,100) vs box x 120..200 → depth ≈ 8.28 (100 + 20√2 − 120)
it('reports touching shapes as no overlap', () => // two 30° rects sharing an edge → null; a 30° rect touching the back wall → outside 0
it('reports a turned corner past the wall', () => // 100×50 at 30° whose lowest-y corner is at y = −7 → outside 7
it('measures a turned item in a window strip along and across the wall', () => // 60×60 at 45° vs a window strip → max of the two extents, checked by hand in the test
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/domain/geometry/shape.test.ts src/domain/checks/collisions.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement**

- `collisions.ts` uses `b.shape` with the new functions.
- Keep `zOverlap` and the bounding-box overlap as a cheap first rejection.
- Opening solids stay straight strips: `quadOfBox`, with `along` taken from the wall.

- [ ] **Step 4: Run `npm test`**

Expected: all pass, with every existing collisions test unchanged.

- [ ] **Step 5: Commit**

`feat: overlap and outside checks measure turned shapes`

### Task 4: Clearance in front and chair pull-out on turned shapes

**Files:**
- Modify: `src/domain/checks/ahead.ts`, `src/domain/checks/clearance.ts`, `src/domain/checks/workstation.ts`
- Test: `src/domain/checks/ahead.test.ts` (create if absent), `clearance.test.ts`, `workstation.test.ts`

**Interfaces:**
- Consumes: `Quad` and `SceneBox.shape` from Task 2.
- Produces, replacing today's box versions in `ahead.ts`:
  - `frontEdgeOf(q: Quad): [Vec2, Vec2]`, from the front-left corner to the front-right corner.
  - `facingOf(angle: Rotation): Vec2`, which is `(−sinDeg, cosDeg)`.
  - `aheadDistance(front: [Vec2, Vec2], facing: Vec2, other: Quad): number | null`.
    - Work in the edge's frame: u runs along the edge from 0 to L, v along `facing`.
    - Clip `other` to 0 ≤ u ≤ L. If nothing is left, or only a sliver of width ≤ 1e-6, return null.
    - Otherwise let m be the clipped shape's smallest v. Return `max(0, m)` if m ≥ −1e-6, else null.
  - `wallDistance(scene: Scene, front: [Vec2, Vec2], facing: Vec2): number`. This is the smaller of the two edge endpoints' ray distances along `facing` to the room's boundary.
  - The workstation's chair front comes from `localPointToRoom` (the two ends of the chair's span at y = desk depth). Its facing is `facingOf(ws.rotation)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('matches today at right angles', () => // for 0/90/180/270, the new aheadDistance/wallDistance equal hand values from the old tests' fixtures
it('measures ahead of a 45° wardrobe', () => // wardrobe front edge from (0,0) to (√2·50, √2·50)… facing (−√½, √½); a box straight ahead 30 cm → 30
it('ignores items beside or behind a turned front', () => // → null
it('measures a turned workstation chair pull-out to the wall', () => // workstation at 30° near the front wall → hand-computed distance (toBeCloseTo, 1)
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/domain/checks`. Expected: FAIL.

- [ ] **Step 3: Implement**

Port the callers in `clearance.ts` (`ahead`, `frontClearanceChecks`, `radiatorChecks`) and `workstation.ts` (`chairPulloutCheck`) to the new functions.

- [ ] **Step 4: Run `npm test`**

Expected: all pass, with every existing clearance and workstation test unchanged.

- [ ] **Step 5: Commit**

`feat: clearance checks measure from a turned front edge`

### Task 5: Walkway and door swing on turned shapes

**Files:**
- Modify:
  - `src/domain/geometry/shape.ts`
  - `src/domain/geometry/grid.ts`
  - `src/domain/geometry/doorSweep.ts`
  - `src/domain/checks/walkway.ts`
  - `src/domain/checks/doorSwing.ts`
- Test: `grid.test.ts`, `doorSweep.test.ts`, `walkway.test.ts`, `doorSwing.test.ts`

**Interfaces:**
- Produces:
  - `pointQuadDistance(p: Vec2, q: Quad): number`, which is 0 inside.
  - `pointInQuad(p: Vec2, q: Quad): boolean`.
  - `segmentQuadDistance(a: Vec2, b: Vec2, q: Quad): number`.
  - `insetQuad(q: Quad, by: number): Quad`, which moves every edge inward by `by`.
- Changes to existing signatures:
  - `Obstacles.boxes: Box2[]` becomes `Obstacles.shapes: Quad[]`.
  - `widestPath(grid, from, to: Vec2 | Quad)`. A quad goal is reached when a cell centre is `pointInQuad`.
  - `DoorSweepInput.obstacles: { id: string; shape: Quad }[]`.
- Walkway goal strips for beds and chairs become turned quads:
  - A bed's two strips lie beside its long sides, each `ACCESS_OFFSET` wide, outward from the side.
  - A chair's strip is behind it, from `localToRoomShape`.
  - A strip counts only if `quadOutsideAmount` is 0.

- [ ] **Step 1: Write the failing tests**

```ts
it('measures from a point to a turned shape', () => // inside → 0; outside a 45° square → hand value
it('blocks walkway cells under a 30° desk', () => // buildClearance: cell centre inside the turned desk → clearance 0; a cell inside its straight box but outside the shape → > 0
it('finds the walkway past a turned item that a straight box would block', () => // corridor fixture: 30° item whose straight box closes the corridor but whose shape leaves 70 cm → path width ≥ 70
it('stops a door at a turned item', () => // sweepDoor against a 45° box → hand-computed max angle (toBeCloseTo, 1)
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/domain/geometry src/domain/checks`. Expected: FAIL.

- [ ] **Step 3: Implement**

- `sweepDoor` keeps its corner-on-leaf and tip-on-edge logic, using the quad's corners and edges, `insetQuad` in place of `shrink`, and `segmentQuadDistance` for the leaf-through test.
- `doorSwing.ts` uses `segmentQuadDistance` for its "clear to" gap.
- If `boxCorners`, `boxEdges`, `segmentIntersectsBox`, `pointBoxDistance` or `segmentBoxDistance` are left unused, remove them and their tests.

- [ ] **Step 4: Run `npm test`, typecheck and lint**

Expected: all pass, with every existing walkway and door test unchanged.

- [ ] **Step 5: Measure speed**

In a scratch Vitest bench, run `runChecks(resolveScene(demo "Small office, after"))` with its workstation at 30°, 100 times. Expected: under 16 ms each on average. If slower, put a bounding-box rejection before each `pointQuadDistance` in `buildClearance`.

- [ ] **Step 6: Commit**

`feat: walkway and door swing measure turned shapes`

### Task 6: Turning in the reducer and history

**Files:**
- Modify: `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/history.ts`
- Test: `src/state/reducer.test.ts`, `src/state/history.test.ts`

**Interfaces:**
- Consumes: Task 1's `normaliseAngle` and `nextAngle`, and Task 2's `turnedBounds`.
- Changes the actions:
  - `rotateItem` and `rotateWorkstation` gain `step: 90 | 15`. They turn to `nextAngle(current, step)`.
  - New: `turnItem { id; rotation: number; gesture?: string }` and `turnWorkstation { id; rotation: number; gesture?: string }`. They set `normaliseAngle(rotation)`.
- All four keep the bounds centre fixed: new `x, y` = centre − `turnedBounds(...)` / 2.
- History: a `turn*` action with a `gesture` merges with the previous action whose key is `turn:<id>:<gesture>`, with no time window. A `turn*` action without a gesture never merges.

- [ ] **Step 1: Write the failing tests**

```ts
it('R goes to the next right angle and Shift+R to the next 15°', () => // item at 32: step 90 → 90, step 15 → 45; at 350, step 15 → 0
it('turns about the centre', () => // 120×60 at x 100, y 100, turnItem 30 → centre unchanged (toBeCloseTo), rotation 30
it('stores turn angles normalised', () => // turnItem 375 → 15; −15 → 345
it('one knob drag is one undo step, however long it pauses', () => // three turnItem with gesture 'g1' at t = 0, 2000, 5000 → one undo returns to the start angle
it('separate drags are separate undo steps', () => // gestures 'g1' then 'g2' → two undos
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/state`. Expected: FAIL.

- [ ] **Step 3: Implement**

Update every existing dispatch of `rotateItem` and `rotateWorkstation` to `step: 90`, so behaviour is unchanged until Task 9.

- [ ] **Step 4: Run `npm test`, typecheck and lint**

Expected: all pass.

- [ ] **Step 5: Commit**

`feat: turn items to any angle about their centre`

### Task 7: Draw and describe turned items

**Files:**
- Modify:
  - `src/views/plan/PlanView.tsx` (items and workstations)
  - `src/views/plan/dimensions.ts`
  - `src/domain/describe.ts`
  - `src/domain/compare/diff.ts`
  - `src/views/three/meshes.ts`
  - `src/views/three/ThreeView.tsx`
- Test: `PlanView.test.tsx`, `dimensions.test.ts`, `describe.test.ts`, `diff.test.ts`, `meshes.test.ts`

**Interfaces:**
- Consumes: `SceneBox.shape`, `SceneBox.angle`, `SceneWorkstation.shape`.
- Produces:
  - `MeshSpec` gains `rotationY: number` = `−angle · π / 180`, and its `size` uses the true w and d (the quad's edge lengths).
  - `diff.ts` `moved` changes gain `from: Rotation; to: Rotation`. `dx`, `dy` are measured between centres.

- [ ] **Step 1: Write the failing tests**

```ts
it('draws a turned item as its turned outline', () => // item at 30°: its .item-body is a <polygon> (or a rect with transform) whose points equal the shape's corners
it('keeps the label upright', () => // the item-label <text> has no rotate transform
it('labels a turned item with its true size and angle', () => // aria-label "Desk, 120 by 60 cm, turned 30°, at …"; at 0° the label is unchanged from today
it('dimensions a turned item along its edges', () => // dimensionLines for a 30° item: two lines of 120 and 60 along its back and left edges; wall gaps from the nearest corner, square to each wall
it('describes a turned item with its true size and angle', () => // describeLayout: "Desk, 120 by 60, turned 30°, …"
it('reports a turn in place as a turn only', () => // diff: same centre, 0 → 32 → "Turned Desk from 0° to 32°."
it('reports a 90° turn of a desk without a move', () => // today's "Moved … and turned it" for a pure 90° turn becomes "Turned Desk from 0° to 90°."; update that one existing expectation
it('turns the 3D mesh to match the plan', () => // mesh local +x after rotationY maps to the shape's back edge direction
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/views src/domain/describe.test.ts src/domain/compare`. Expected: FAIL.

- [ ] **Step 3: Implement**

- The plan draws `.item-body` from `b.shape`.
- The redline cloud and the warn line follow the shape. Pass the quad to a `cloudPath` that accepts a `Quad`, and draw the warn line as an outset `insetQuad(shape, −4)`.
- Workstation parts draw from their shapes.
- The drag preview offsets the shape by the drag delta.
- Change the item `aria-label` and description to "Label, W by D cm, turned N°, at X, Y". The "turned N°" part appears only when N ≠ 0.
- The diff message is "Moved Label … and turned it from A° to B°." when it also moved, and "Turned Label from A° to B°." when only turned.
- Elevations need no change: the straight box's extent along an axis-aligned wall is the turned item's true silhouette. Add a test that pins that for a 30° item.

- [ ] **Step 4: Run `npm test`, typecheck and lint**

Expected: all pass.

- [ ] **Step 5: Check it in the browser**

Run `npm run dev`. Set an item to 30° in the console via the Task 6 action, or wait for Task 9. Look at the plan, the 3D view, an elevation and an SVG export. Expected: the turned outline lines up in all of them.

- [ ] **Step 6: Commit**

`feat: draw, describe and compare turned items`

### Task 8: The rotate knob

**Files:**
- Create: `src/views/plan/RotateKnob.tsx`, `src/views/plan/knobAngle.ts`
- Modify: `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`
- Test: `src/views/plan/knobAngle.test.ts`, `src/views/plan/PlanView.test.tsx`

**Interfaces:**
- Consumes: `turnItem` and `turnWorkstation` (with `gesture`) from Task 6, and the selected item's `shape`.
- Produces:
  - `knobAngle(centre: Vec2, pointer: Vec2, free: boolean): Rotation`. It is the pointer's angle around the centre, measured so a pointer straight above the back edge at 0° gives 0. It rounds to 15° steps, or 1° steps when `free`, then normalises.
  - `<RotateKnob shape={Quad} angle={Rotation} pxPerCm={number} onTurn={(rotation, gesture) => void} onCancel={() => void} />`.
    - It draws a thin frame on the shape and a stem 24 px long off the back edge's midpoint, square to that edge, away from the front.
    - At the stem's end is a circle 8 px in radius inside a transparent hit circle at least 12 px in radius. All sizes are screen px, converted with `pxPerCm`.
    - The whole group is `aria-hidden="true"`, and nothing in it has a tabIndex.
    - Pointer capture starts on the knob's pointerdown, which calls `stopPropagation` so the item drag never starts.
    - Each move calls `onTurn(knobAngle(...), gesture)`, where `gesture` is a fresh id per drag. Shift gives free mode.
    - Escape during a drag calls `onTurn(startAngle, gesture)`, then ends the drag.
    - A `<text>` readout ("32°") sits beside the knob while dragging.
- `pxPerCm` comes from `svg.getScreenCTM().a`. When that is missing (jsdom), use 1.
- The knob shows only for the selected floor item or workstation, never for a wall item. It renders after the dimension lines so it draws on top.

- [ ] **Step 1: Write the failing tests**

```ts
it('reads 0° straight above the back edge and snaps to 15°', () => // centre (0,0), pointer (0,−50) → 0; pointer at 37° → 30 (snap), free → 37
it('wraps past 359°', () => // pointer just left of straight up → 345 snapped, 359 free; never 360
it('shows the knob only on a selected floor item', () => // select a desk → [data-testid=rotate-knob] present and aria-hidden; select a wall shelf → absent
it('turns the item when the knob is dragged, without moving it', () => // pointerdown on the knob, move to 90° → turnItem dispatched with rotation 90 and a gesture; no moveItem
it('keeps axe clean with the knob showing', () => // render with a selection; axe has no violations
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/views/plan`. Expected: FAIL.

- [ ] **Step 3: Implement**

The CSS:
- graphite stroke and `--sheet` fill;
- the readout in the mono face;
- `touch-action: none` on the knob.

- [ ] **Step 4: Run `npm test`, typecheck and lint**

Expected: all pass.

- [ ] **Step 5: Check it in the browser**

Check at 1280×800 and at 360 px with touch emulation. Expected:
- The knob turns the item, snapping every 15°, and Shift gives 1° steps.
- The checks update while dragging.
- Escape restores the start angle.
- One Ctrl+Z after the drag returns to the start.
- Dragging the item body still moves it.

- [ ] **Step 6: Commit**

`feat: a rotate knob on the selected item`

### Task 9: Keys and the angle field

**Files:**
- Modify: `src/views/plan/PlanView.tsx` (`onItemKey`, `onWorkstationKey`), `src/ui/ItemProps.tsx`, `src/ui/WorkstationForm.tsx`
- Create: `src/ui/AngleInput.tsx`
- Test: `PlanView.test.tsx`, `ItemProps.test.tsx`, `WorkstationForm.test.tsx`, `a11y.test.tsx`

**Interfaces:**
- Consumes: `rotateItem` / `rotateWorkstation` with `step`, and `turnItem` / `turnWorkstation` without a gesture.
- Produces: `<AngleInput label="Angle" valueDeg={Rotation} onChange={(deg: Rotation) => void} />`.
  - It is an `<input type="number" min="0" max="359" step="1" inputMode="numeric">` with a visible label and a "°" suffix.
  - It calls `onChange(normaliseAngle(n))` only for a finite whole number. An empty, decimal or non-numeric entry doesn't change the model, and it shows the hint "Whole degrees, 0 to 359" through `aria-describedby`.
- Keys on a selected item or workstation: R dispatches `step: 90`, Shift+R `step: 15`.
- The panels show the angle field beside a "Rotate 90°" button (the "(now N°)" readout goes). Wall items show neither, as today.

- [ ] **Step 1: Write the failing tests**

```ts
it('Shift+R turns by 15°', () => // focus desk at 0, Shift+R → rotation 15; R → 90
it('sets the angle from the field', () => // type 32 → rotation 32, centre unchanged
it('ignores a decimal, empty or out-of-range angle', () => // 12.5, '' → rotation unchanged and the hint shown; 400 → stored 40; −15 → stored 345
it('has a labelled angle field', () => // getByLabelText('Angle'); axe clean
```

- [ ] **Step 2: Run them and watch them fail**

Run `npx vitest run src/ui src/views/plan`. Expected: FAIL.

- [ ] **Step 3: Implement**

Rule for out-of-range whole numbers: they wrap through `normaliseAngle`, so 400 becomes 40 and −15 becomes 345. That follows the spec's normalising rule.

- [ ] **Step 4: Run `npm test`, typecheck and lint**

Expected: all pass.

- [ ] **Step 5: Commit**

`feat: Shift+R and a typed angle for keyboard users`

### Task 10: Finish

**Files:**
- Modify: `README.md` (the keyboard section: add Shift+R and the knob), and `docs/screenshots/plan.png` if the default view changed (it shouldn't).

- [ ] **Step 1: Run the full suite, typecheck and lint**

Run `npm test`, `npm run typecheck`, `npm run lint`. Expected: all pass. Record the test count.

- [ ] **Step 2: Check in the browser and with Lighthouse**

Run `npm run build` and `npm run preview`. Then:
- Turn a desk and a workstation to 30°.
- Check the plan, the elevations, the 3D view, SVG/PNG export, print, share link round-trip, and compare with the ghost.
- Run Lighthouse desktop and mobile.

Expected: everything matches the plan view, Accessibility and Best Practices stay at 100, and there are no CSP violations.

- [ ] **Step 3: Commit**

`docs: rotation keys in the README`
