# Non-Rectangular Rooms Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A room is any simple polygon with straight walls at any angle. You shape it by dragging corners on the plan, adding and removing corners, or typing each wall's length and corner angle. Every check, view, export and description works on the real outline.

**Architecture:** `Room` swaps `width`/`depth` for an ordered, clockwise list of corners. Each wall runs from one corner to the next, and is named by its start corner's id. Today's four ids, `back`, `right`, `front` and `left`, become the corner ids of a rectangle. Every stored `wall: 'back'` therefore stays valid, and the file migration only rewrites the room. Task 1 is a pure refactor with identical behaviour for rectangles. Later tasks replace rectangle maths with polygon maths, one consumer at a time.

**Tech Stack:** React 19, TypeScript strict, Vitest (jsdom where a test renders), zod 4, three/R3F.

**Spec:** none. The user asked to go straight to the plan (2026-12-20). The **Design calls** below take the spec's place, and the user approves them with this plan. Rulings made against them are provisional in the same way.

## Design calls

1. **Model.**
   - `Room = { corners: Corner[]; height; floorTile? }` with `Corner = { id; name; x; y }`.
   - The wall from corner *i* to corner *i+1* has id `corners[i].id`, and `corners[i].name` is that wall's name, for example "Back wall".
   - Corners run clockwise seen from above. In plan coordinates, with `y` down, that means a positive shoelace sum.
   - A wall's inward normal is its direction turned by +90°: `(−dir.y, dir.x)`.
2. **Coordinates.**
   - Corners may sit at any coordinate, including negative ones. Every view and grid works from `roomBounds(room)`, never from an assumed (0, 0).
   - Nothing is re-normalised after an edit, so moving a corner never moves furniture.
3. **Valid rooms.** A room is valid when all of these hold:
   - It has 3 to 24 corners.
   - It runs clockwise.
   - Its walls don't cross one another.
   - Every wall is at least `MIN_WALL` = 20 cm long.
   - Every corner sits within ±`MAX_LENGTH_CM`.

   The reducer refuses any room edit that would break these rules, and returns the state unchanged. While you drag, the corner stays at its last valid spot.
4. **Editing a wall's length or corner angle** (the panel's wall list) moves that wall's end corner.
   - The next wall moves with it without changing its own length or angle.
   - The wall after that stretches to stay joined. In a rectangle, typing a new width therefore keeps it a rectangle.
   - The *corner angle* of wall *i* is the inside angle at its start corner, between the previous wall and this one: 90 in a rectangle, 270 at the inside corner of an L. Changing it turns wall *i* about its start corner.
5. **Adding and removing corners.**
   - *Split wall* puts a new corner at the wall's midpoint. The new wall gets a fresh id and the name "Wall *N*", the lowest *N* not already in use.
   - Openings, wall features and wall items whose centre lies past the split point move to the new wall, with their offset reduced by the split length.
   - *Remove corner* joins the two walls that meet there. The joined wall keeps the earlier wall's id and name. Each attached element is projected onto the joined wall at its old position. Afterwards `fitToWall` clamps everything, as it does today.
6. **Plan editing.**
   - An **Edit room shape** toggle, in the Room panel and in the plan's toolbar, shows corner handles and "+" midpoint handles. Furniture stays draggable underneath.
   - Corner handles are focusable buttons:
     - the arrow keys move a corner 1 cm, or 10 cm with Shift;
     - Delete removes the corner when there are more than 3;
     - Escape cancels a drag.
   - One drag is one undo step, through the same per-gesture merge the knob uses.
7. **Panel.**
   - The Room form keeps Width and Depth while the room is a rectangle aligned to the grid. Each field edits a wall's length under call 4.
   - Below them, a **Walls** list shows each wall's name, Length, Corner angle, *Split* and *Remove corner*.
   - Every "Wall" dropdown in the app lists the room's walls by name.
   - The "From the … corner" labels become "From the corner with {wallRef(previous wall)}", for example "From the corner with the left wall".
8. **Checks.**
   - "Outside the room" means outside the polygon. This includes an inside corner of an L that pokes into an item whose four corners all sit inside the room.
   - The walkway grid blocks every cell outside the polygon.
   - Distances "to the wall ahead" cast a ray against every wall.
   - An inward door leaf stops at a wall other than its own.
   - Elevations exist for every wall. They show items within `ELEVATION_DEPTH` in front of that wall, inside its span.
9. **Snapping.** Items snap to walls that are aligned to the grid, as today. Angled walls don't snap.
10. **Wording.**
    - A rectangle reads exactly as today.
    - Any other room is described as "Room: *N* walls, *W* × *D* overall, floor *A* m², ceiling *H*." followed by one line per wall with its name and length.
    - Items are placed by their nearest wall, or two nearest walls.
    - The compare list reports wall-length changes, added walls and removed walls by name.
    - A wall is referred to with `wallRef(name)`. A name ending in " wall" becomes "the back wall"; any other name stays as it is, for example "Wall 4". Every sentence, label and aria-label that names a wall uses it.
11. **Out of scope:**
    - round walls;
    - wall thickness other than today's drawing thickness;
    - an L-shaped starter plan (offered separately);
    - the setup wizard, which still asks for width and depth and builds a rectangle.

## Global Constraints

- **Units and frame.** 1 unit = 1 cm. Plan `x` runs right and `y` runs down (into the room for the back wall). Angles are whole degrees, 0–359, clockwise seen from above.
- **Rectangles unchanged.** For a rectangle built with `rectRoom(w, d, h)`, every check value, message, description, export and test result stays exactly what it is today. The only exceptions are messages a task below names.
- **Wall ids.** `back`, `right`, `front` and `left` stay valid wall ids for rectangles, so existing files, presets, share links and tests keep their wall references.
- **File format.** `SCHEMA_VERSION` becomes 3. The 2 → 3 migration turns `{width, depth}` into `rectRoom` corners and nothing else.
- **No new dependencies.**
- **Code style.**
  - Every `if` has braces; no inline ifs.
  - Comments: 2 lines max, no changelog comments.
  - Edit with targeted replacements.
- **Accessibility.** axe stays clean. Corner handles are labelled, focusable and keyboard operable, with a touch target of at least 24 × 24 CSS px.
- **Gates.** Each commit is gated on `npm test`, `npm run typecheck` and `npm run lint`.

## Review Focus

1. **Old files.** A version-2 file, preset or share link loads with every wall reference intact, and gives exactly the same checks as before. Pinned in Task 1.
2. **Inside corners.** An item straddling the inside corner of an L, with all four of its corners inside the room, reports that it sticks outside, and the walkway doesn't route through the missing floor. Pinned in Tasks 2 and 4.
3. **Invalid shapes.** Dragging a corner across a wall, typing a 0 cm wall or a 0°/360° corner angle, or removing the third corner never stores a crossed, counter-clockwise or degenerate room. Pinned in Task 5.
4. **Walls disappearing under things.** Removing a corner that carries a door, and splitting a wall through a window, leaves every opening on a wall that exists, within that wall's length. The elevation picker and print sheet never show a removed wall. Pinned in Tasks 5 and 9.
5. **Undo after a corner drag.** One drag with long pauses undoes in one step, back to the starting corner. Pinned in Task 5.

---

### Task 1: The room as corners (refactor, no behaviour change)

**Files:**
- Modify: `src/domain/model.ts`, `src/domain/walls.ts`, `src/domain/schema.ts`, and every non-test file that reads `room.width` or `room.depth`, or takes a `Wall` without the room (see the list `grep -rn "room\.\(width\|depth\)\|wallName(" src` prints)
- Test: `src/domain/walls.test.ts`, `src/domain/schema.test.ts`, plus every test fixture with a `{ width, depth, height }` room literal

**Interfaces:**
- Produces:
  - `type Wall = string` (a corner id)
  - `interface Corner { id: string; name: string; x: number; y: number }`
  - `interface Room { corners: Corner[]; height: number; floorTile?: { size: number } }`
  - `rectRoom(width: number, depth: number, height: number): Room` (in `walls.ts`)
  - `roomBounds(room: Room): { x: number; y: number; w: number; d: number }`
  - `isRectangle(room: Room): boolean`, which is true for 4 corners on grid-aligned walls
  - `roomWalls(room: Room): WallInfo[]`, where `WallInfo = { id: Wall; name: string; index: number; start: Vec2; end: Vec2; dir: Vec2; inward: Vec2; length: number }`
  - `wallFrame(room, wall)`, `wallLength(room, wall)` and `pointOnWall(room, wall, offset)` keep their signatures and now read `roomWalls`
  - `wallName(room: Room, wall: Wall): string`
  - `const MIN_WALL = 20`

- [ ] **Step 1: Write the failing tests.**
  - `walls.test.ts`: the existing frame, length and offset tests run against `rectRoom(274, 300, 250)` with identical expectations.
  - Add `it('names a rectangle's walls')`: `wallName(rectRoom(...), 'left')` is `'Left wall'`.
  - Add `it('bounds a room')`: `roomBounds` of a triangle with corners (−10, 0), (100, 0), (40, 80) is `{x: −10, y: 0, w: 110, d: 80}`.
  - `schema.test.ts` gets these:
    - `it('migrates a version-2 room to corners')`: a v2 file with `{width: 274, depth: 300}` and a door on `left` parses to `rectRoom(274, 300, h)`, with the door's `wall` still `'left'`.
    - `it('rejects a wall reference to a missing corner')`.
- [ ] **Step 2: Run them to see them fail.** Run: `npx vitest run src/domain/walls.test.ts src/domain/schema.test.ts`. Expected: fails on the missing exports and the old shape.
- [ ] **Step 3: Implement.**
  - `rectRoom` gives corners `back` (0, 0) "Back wall", `right` (w, 0) "Right wall", `front` (w, d) "Front wall" and `left` (0, d) "Left wall".
  - The schema room is `corners: z.array(corner).min(3).max(24)`, with a `superRefine` that checks unique ids, and that every opening, feature and wall item names an existing corner. Task 2 adds the shape check.
  - Migration `2: (old) => ({...old, version: 3, layout: toV3(old.layout), compare: old.compare && {...old.compare, other: toV3(old.compare.other)}})`.
  - Every reader of `room.width` or `room.depth` now reads `roomBounds(room).w` or `.d`. This includes the clearance grid, snap, plan viewBox, print scale, cameras, title block, describe, diff, `AddFurniture` and `quadOutsideAmount`. A rectangle's bounds start at (0, 0), so the values are identical.
  - Every `wallName(wall)` call passes the room.
  - `updateRoom` keeps width and depth only through a new `resizeRect` path, which sets the rectangle's corners and is used while `isRectangle`. Task 5 replaces it.
- [ ] **Step 4: Update fixtures.** Replace every `{ width: W, depth: D, height: H }` room literal in tests and presets with `rectRoom(W, D, H)`, one Edit per literal.
- [ ] **Step 5: Run the full gate.** Run: `npm test`, `npm run typecheck`, `npm run lint`. Expected: every existing test passes unchanged except the room literals, plus the new tests.
- [ ] **Step 6: Commit.** `refactor: a room is a list of corners`

### Task 2: Polygon geometry

**Files:**
- Create: `src/domain/geometry/polygon.ts`
- Modify: `src/domain/schema.ts` (the room must pass `isValidRoom`)
- Test: `src/domain/geometry/polygon.test.ts`, `src/domain/schema.test.ts`

**Interfaces:**
- Consumes: `Room` and `roomWalls` (Task 1), and `Quad`, `pointInQuad` and `pointSegmentDistance` (existing).
- Produces:
  - `polygonArea(ps: Vec2[]): number`, signed: positive when the corners run clockwise in plan coordinates
  - `isValidRoom(room: Room): boolean`, testing design call 3
  - `pointInPolygon(p: Vec2, ps: Vec2[]): boolean`, where the boundary counts as inside
  - `pointPolygonDistance(p, ps): number`, the distance to the nearest edge
  - `quadOutsideRoom(q: Quad, room: Room): number`
  - `rayToWalls(room: Room, p: Vec2, dir: Vec2): number`, the nearest positive hit, or `Infinity`
  - `offsetPolygon(ps: Vec2[], by: number): Vec2[]`, with mitred joins clamped to `4 × by`
  - `interiorPoint(room: Room): Vec2`

- [ ] **Step 1: Write the failing tests.** Add a shared fixture `lRoom()` to `src/domain/checks/testLayouts.ts`, used by every later task, and use it with `rectRoom(274, 300, 250)`. `lRoom()` has these corners (id, name, point), with height 250:

  | Id | Name | Corner |
  |---|---|---|
  | `c0` | "Back wall" | (0, 0) |
  | `c1` | "Right wall" | (300, 0) |
  | `c2` | "Wall 3" | (300, 150) |
  | `c3` | "Wall 4" | (150, 150) |
  | `c4` | "Front wall" | (150, 300) |
  | `c5` | "Left wall" | (0, 300) |

  `c3` is the inner wall, from (150, 150) to (150, 300). Below, `L` means its corner points.
  - `polygonArea(L)` = 67500.
  - `isValidRoom`:
    - true for L and the rectangle;
    - false for the bow-tie, the reversed L, a 10 cm wall, and 2 corners.
  - `pointInPolygon`:
    - (200, 200) in L → false;
    - (100, 100) → true;
    - (150, 200) → true (on the boundary).
  - `quadOutsideRoom`:
    - an item touching the rectangle's back wall → 0;
    - a 60 × 60 quad at (120, 120)–(180, 180) in L → 30, because the inside corner (150, 150) lies 30 cm deep in the quad;
    - the 45° square with corners (145, 90), (200, 145), (145, 200), (90, 145): all four corners lie inside L, but it covers the inside corner → 31.82 (45/√2, to 2 decimals);
    - a quad 7 cm past the back wall → 7.
  - `rayToWalls(L, {x: 100, y: 200}, {x: 1, y: 0})` = 50.
  - `offsetPolygon(rect, 10)` = the rectangle grown by 10 on every side.
  - `interiorPoint(L)` lies inside L.
  - `schema.test.ts`: `it('rejects a crossed room')`, where a file whose room is a bow-tie of four corners is invalid.
- [ ] **Step 2: Run them to see them fail.** Run: `npx vitest run src/domain/geometry/polygon.test.ts src/domain/schema.test.ts`. Expected: module not found, and the bow-tie is accepted.
- [ ] **Step 3: Implement.**
  - `quadOutsideRoom` takes the larger of two amounts:
    - how far each quad corner lies outside the polygon (distance to the nearest edge);
    - for each room corner strictly inside the quad, its distance to the quad's boundary.

    Tolerance is `EPS` from `shape.ts`, as `quadOutsideAmount` uses today.
  - `interiorPoint` returns the bounds centre when it lies inside the room. Otherwise it returns the midpoint of the longest wall, moved 30 cm inward.
- [ ] **Step 4: Run them to see them pass.** Then run the full gate.
- [ ] **Step 5: Commit.** `feat: polygon geometry for rooms`

### Task 3: Wall-mounted things on angled walls

**Files:**
- Modify: `src/domain/scene/resolveScene.ts`, `src/domain/scene/types.ts`, `src/domain/checks/collisions.ts`
- Test: `src/domain/scene/resolveScene.test.ts`, `src/domain/checks/collisions.test.ts`

**Interfaces:**
- Consumes: `wallFrame` (Task 1), `turnedRect` and `quadBounds` (existing).
- Produces:
  - `wallStripShape(room, wall, offset, width, depth): Quad`, which replaces `wallStripFootprint`
  - wall items and wall features get `angle` = the wall's bearing, `round(atan2(dir.y, dir.x)°)` normalised to 0–359
  - `SceneBox.wall?: Wall` on wall items and wall features
  - `openingSolid` builds its shape with `wallStripShape`

- [ ] **Step 1: Write the failing tests.**
  - On a triangle room, a wall shelf 80 × 25 at offset 20 on a 45° wall has a `shape` whose two corners lie on the wall line, 80 apart, and the other two 25 cm inward. Its `angle` is 45 and its `wall` is that wall.
  - On `rectRoom`, every wall item's `shape` and `box` equal today's values: these are the existing tests.
  - collisions: a radiator on the angled wall and a box touching its face → no overlap. Moved 3 cm into it → an overlap of 3.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full gate.**
- [ ] **Step 5: Commit.** `feat: wall items and features follow angled walls`

### Task 4: Checks and elevations on any outline

**Files:**
- Modify:
  - `src/domain/geometry/grid.ts`
  - `src/domain/checks/walkway.ts`
  - `src/domain/checks/ahead.ts`
  - `src/domain/checks/collisions.ts` (outside the room)
  - `src/domain/checks/clearance.ts` (`FACING` from the wall bearing)
  - `src/domain/geometry/doorSweep.ts` and `src/domain/checks/doorSwing.ts`
  - `src/domain/elevation.ts`
  - `src/domain/snap.ts`, which snaps to the lines of grid-aligned walls instead of the bounds edges
- Test: each module's test file

**Interfaces:**
- Consumes: `quadOutsideRoom`, `pointInPolygon`, `rayToWalls` and `roomWalls`.
- Produces:
  - `ClearanceGrid.origin: Vec2`. Cells are indexed from the bounds' corner, and cells outside the polygon have clearance 0.
  - `buildClearance(room: Room, ...)`
  - walkway wall segments built from `roomWalls`
  - `elevationOf(scene, wall)` for any wall id
  - `doorSweep` accepts wall segments as blockers

- [ ] **Step 1: Write the failing tests** against `lRoom()` plus a door on `c0`:
  - collisions: the 45° square from Task 2, whose corners all lie inside, fails "is outside the room" with 31.8 cm. An item flush with the inside corner's two walls passes.
  - snap: in `lRoom()`, an item 3 cm from the inner wall `c3` snaps to x = 150.
  - walkway: a door at the top of the L's right leg (wall `c1`) to a chair in the left leg. The narrowest point is ≤ the leg width, and the bottleneck never lies outside the polygon.
  - ahead/clearance: a wardrobe in the left leg facing +x reads its free space to the L's inner wall, not to the bounds.
  - door swing: a door 20 cm from an inside corner, swinging toward the other wall, stops before 90° at that wall, and the message names the wall: "{Wall name} stops it …".
  - elevation: on `L`, wall `c3` (the inner wall, from (150, 150) to (150, 300)) lists only the items in front of it within `ELEVATION_DEPTH`, with its length 150.
  - Every rectangle test stays unchanged.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.**
  - Keep the one-time `regionCells` and straight-box pruning in `grid.ts`. Re-run the walkway speed test, which must stay under 500 ms. Record the time in the ledger.
  - Elevation faces measure, along the wall's frame:
    - `distance`: the least inward distance over the shape's corners;
    - `front`: the greatest;
    - `u` and `w`: the projection onto the wall, clipped to [0, length].
  - Faces that are entirely outside the span, or behind the wall, are dropped.
- [ ] **Step 4: Run the full gate.**
- [ ] **Step 5: Commit.** `feat: checks and elevations follow the room outline`

### Task 5: Room-shape actions in the reducer

**Files:**
- Modify: `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/history.ts`
- Create: `src/domain/roomEdit.ts`, with pure functions so the reducer stays thin
- Test: `src/domain/roomEdit.test.ts`, `src/state/reducer.test.ts`, `src/state/history.test.ts`

**Interfaces:**
- Consumes: `isValidRoom` and `roomWalls`.
- Produces these actions:
  - `{ type: 'moveCorner'; id: string; to: Vec2; gesture?: string }`
  - `{ type: 'setWallLength'; wall: Wall; length: number }`
  - `{ type: 'setCornerAngle'; wall: Wall; angle: number }`
  - `{ type: 'splitWall'; wall: Wall }`
  - `{ type: 'removeCorner'; id: string }`
- `roomEdit.ts` returns `Layout | null`, where null means the edit is refused:
  - `moveCorner(layout, id, to)`
  - `setWallLength(layout, wall, length)`
  - `setCornerAngle(layout, wall, angle)`
  - `splitWall(layout, wall, newId)`
  - `removeCorner(layout, id)`
- `mergeKey` returns `corner:${id}:${gesture}` for `moveCorner` with a gesture.
- `updateRoom` keeps only `height` and `floorTile`. Width and depth dispatch `setWallLength` on `back` and `right`.

- [ ] **Step 1: Write the failing tests.**
  - `setWallLength(rect 274 × 300, 'back', 300)` gives a 300 × 300 rectangle; the right wall moves and the front wall grows.
  - `setCornerAngle(rect, 'back', 80)` keeps the left wall, turns the back wall by 10°, and stays valid.
  - `moveCorner` across the opposite wall returns null. So do a 0 cm length, angles of 0 and 360, and `removeCorner` on a triangle.
  - `splitWall(rect, 'back', 'w5')` gives 5 corners and the new wall "Wall 1" from (137, 0). A window at offset 160 width 60 on `back` moves to `w5` at offset 23. One at offset 20 stays.
  - `removeCorner` on the corner that a door's wall starts at moves the door onto the joined wall, at the same plan position, within its length.
  - reducer: a refused edit returns the same state object.
  - history:
    - three `moveCorner` steps with gesture `g`, more than a second apart, undo in one step;
    - with no gesture, three steps undo in three.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.**
  - Names for new walls: "Wall *N*", the lowest *N* ≥ 1 not in use.
  - Ids: the reducer passes `crypto.randomUUID()`; tests pass fixed ids.
  - Every success runs the existing `fitOpenings`, extended to wall items.
- [ ] **Step 4: Run the full gate.**
- [ ] **Step 5: Commit.** `feat: shape the room by corners and walls`

### Task 6: Draw any outline on the plan

**Files:**
- Modify: `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`, `src/views/plan/dimensions.ts`
- Test: `src/views/plan/PlanView.test.tsx`, `src/views/plan/dimensions.test.ts`

**Interfaces:**
- Consumes: `roomBounds`, `offsetPolygon`, `roomWalls` and `isRectangle`.
- Produces the plan drawing:
  - The viewBox comes from the bounds.
  - The floor is a `<polygon className="floor">`.
  - The grid is clipped by a `<clipPath>` of the floor.
  - The wall is an even-odd path of `offsetPolygon(corners, WALL)` plus the corners.
  - Windows and passages are cut and drawn along their wall with `rotate(bearing)`.
  - Room dimensions: on a rectangle, the two lines drawn today; otherwise one line per wall, `ROOM_OFFSET` outside it.
  - Item wall gaps: the two nearest walls, each measured square to that wall from the item's nearest corner.

- [ ] **Step 1: Write the failing tests.**
  - On `rectRoom`, the existing plan and dimension tests pass unchanged.
  - On `L`:
    - the floor polygon has 6 points;
    - there are 6 room dimension lines, labelled 300, 150, 150, 150, 150 and 300;
    - a window on wall `c3` is drawn with `rotate(90 …)`;
    - the `<title>` reads "Plan view of the room, 6 walls, 300 by 300 cm overall".
  - axe stays clean on `L`.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.** Keep the rectangle `<title>` wording unchanged.
- [ ] **Step 4: Run the full gate.**
- [ ] **Step 5: Commit.** `feat: draw rooms of any shape on the plan`

### Task 7: Corner handles on the plan

**Files:**
- Create: `src/views/plan/CornerHandles.tsx`
- Modify: `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`, `src/state/actions.ts` (`editingRoom: boolean` in the editor state, not persisted), `src/ui/Toolbar.tsx` or the plan toolbar
- Test: `src/views/plan/PlanView.test.tsx` (a "corner handles" describe), `src/ui/a11y.test.tsx`

**Interfaces:**
- Consumes: `moveCorner`, `splitWall` and `removeCorner` (Task 5), `toSvgPoint` (existing), and the knob's per-drag gesture pattern.
- Produces:
  - `{ type: 'setEditingRoom'; on: boolean }`
  - handles rendered only while `editingRoom` is on:
    - a corner `<g role="button" tabIndex={0} aria-label="Corner of {wallRef(prev)} and {wallRef(wall)}, at X, Y">`
    - a midpoint `<g role="button" aria-label="Add a corner to {wallRef(wall)}">`

- [ ] **Step 1: Write the failing tests.**
  - The toggle button "Edit room shape" has `aria-pressed`. Turned on, it shows 4 corner handles and 4 add handles on `rectRoom`.
  - Corner keys:
    - ArrowRight moves the `right` corner to (275, 0);
    - Shift+ArrowDown moves it +10 in y;
    - Delete on a rectangle corner leaves 3 corners;
    - Delete on a triangle does nothing.
  - Clicking "Add a corner to the back wall" leaves 5 corners.
  - Pointer:
    - a drag via pointer events moves the corner;
    - Escape during the drag restores it;
    - one drag is one undo step.
  - axe is clean with the handles showing.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.**
  - Handle hit circles: radius 12 screen px, measured the way `RotateKnob` measures.
  - Corner handles are drawn after the furniture so they sit on top.
  - Hide the rotate knob while editing the room.
- [ ] **Step 4: Run the full gate.**
- [ ] **Step 5: Commit.** `feat: drag, add and remove room corners on the plan`

### Task 8: The Room panel and wall pickers

**Files:**
- Modify: `src/ui/RoomForm.tsx`, `src/ui/OpeningsForm.tsx`, `src/ui/WallFeaturesForm.tsx`, `src/ui/ItemProps.tsx`, `src/ui/AddFurniture.tsx`, `src/ui/app.css`
- Test: `src/ui/room.test.tsx` (new, driving the App like `angle.test.tsx`)

**Interfaces:**
- Consumes: `setWallLength`, `setCornerAngle`, `splitWall`, `removeCorner`, `setEditingRoom`, `roomWalls`, `isRectangle`, and `AngleInput` (existing).
- Produces:
  - the Walls list: one `<fieldset>` per wall, with `<legend>` = the wall name, `LengthInput "Length"`, `AngleInput "Corner angle"` (whose value is the inside angle in 1–359), and the buttons "Split {wallRef(wall)}" and "Remove the corner at the start of {wallRef(wall)}";
  - `AddFurniture` places new items and workstations around `interiorPoint(room)`, so they land on the floor of an L.
  - wall `<SelectField>`s whose options come from `roomWalls`.

- [ ] **Step 1: Write the failing tests.**
  - On a rectangle, Width and Depth still show and still resize, which is the existing behaviour.
  - Typing a back-wall Length of 300 makes the room 300 wide.
  - Typing a Corner angle of 80 makes Width and Depth disappear, because the room is no longer a rectangle.
  - "Split the back wall" adds a "Wall 1" fieldset, and the door's Wall dropdown lists it.
  - On `lRoom()`, "Add furniture" places the item inside the floor.
  - Typing an invalid length (5 cm) leaves the room unchanged and shows "Walls must be at least 20 cm".
  - The door's offset label reads "From the corner with the left wall" on the back wall.
  - axe is clean.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.**
  - A refused edit shows the hint through the field's `aria-describedby`, the way `AngleInput` does.
  - The hint for a crossed or reversed shape reads "That would make the walls cross."
- [ ] **Step 4: Run the full gate.**
- [ ] **Step 5: Commit.** `feat: edit walls from the Room panel`

### Task 9: Elevations, print and 3D for any outline

**Files:**
- Modify:
  - `src/App.tsx` (the elevation wall state falls back to the first wall when its wall is gone)
  - `src/views/elevation/ElevationView.tsx`
  - `src/views/print/PrintSheet.tsx`
  - `src/views/print/printScale.ts`
  - `src/views/three/meshes.ts`, `src/views/three/ThreeView.tsx` and `src/views/three/cameras.ts`
- Test: `ElevationView.test.tsx`, `PrintSheet.test.tsx`, `meshes.test.ts`, `cameras.test.ts`

**Interfaces:**
- Consumes: `roomWalls`, `roomBounds` and `elevationOf` (Task 4).
- Produces:
  - the elevation radios from `roomWalls`;
  - print elevations for every wall;
  - `wallPlanes` with `rotationY` = −bearing·π/180, normalised into (−π, π]. This gives today's values for back 0, right −π/2, front π and left π/2;
  - `floorShape(scene): Vec2[]`, which replaces `floorPlane`, with the floor drawn as a `ShapeGeometry`;
  - cameras that frame the bounds.

- [ ] **Step 1: Write the failing tests.**
  - On `L`: 6 elevation radios; the print sheet has 6 elevation figures; `wallPlanes` gives a plane per wall panel whose normal points into the room; the cameras' targets sit at the bounds centre.
  - Removing the corner of the selected elevation's wall switches the elevation to the first wall without crashing.
  - The rectangle tests are unchanged.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full gate.**
- [ ] **Step 5: Commit.** `feat: elevations, print and 3D for any room shape`

### Task 10: Words for any outline

**Files:**
- Modify: `src/domain/describe.ts`, `src/domain/compare/diff.ts`, `src/ui/TitleBlock.tsx`
- Test: `describe.test.ts`, `diff.test.ts`, `TitleBlock` via `PrintSheet.test.tsx`

**Interfaces:**
- Consumes: `roomWalls`, `polygonArea`, `isRectangle` and `SceneBox.wall` (Task 3).
- Produces the wording in design call 10, plus diff messages:
  - "Changed {wallRef} from A to B."
  - "Added {wallRef}."
  - "Removed {wallRef}."
  - the title block's Room cell "6 walls, 300 × 300 cm overall" and Floor `polygonArea / 10000` m², rounded as today.

- [ ] **Step 1: Write the failing tests** on `L`:
  - the room line plus 6 wall lines;
  - a 60 × 100 box at (90, 180) reads "against Wall 4, 20 cm from the front wall";
  - on `rectRoom(274, 300, 250)`, splitting the back wall reads in compare as "Added Wall 1." and "Changed the back wall from 274 cm to 137 cm.";
  - the floor area is 6.8 m².
  - The rectangle descriptions are byte-identical to today's.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full gate.**
- [ ] **Step 5: Commit.** `feat: describe and compare rooms of any shape`

### Task 11: Finish

**Files:**
- Modify: `README.md` (what it checks, plus a line on shaping the room) and the in-app hint, if it mentions only rectangles.

- [ ] **Step 1:** Run `npm test`, `npm run typecheck` and `npm run lint`. Record the test count.
- [ ] **Step 2:** Run `npm run build` and `npm run preview`. Then:
  - Turn the small-office preset into an L by splitting the front wall and dragging the new corner in.
  - Check the plan, the corner handles (mouse and keyboard), the Walls list, the elevations of every wall, the 3D view, SVG/PNG export (no handles in the export), print, a share-link round-trip, and compare with the ghost.
  - Run Lighthouse on desktop and mobile.

  Expected: everything matches the plan, Accessibility and Best Practices stay at 100, and there are no CSP violations. Restore the preview's saved plan afterwards.
- [ ] **Step 3: Commit.** `docs: shaping the room in the README`
