# Wall Interactions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the plan, click a wall to select it and see its length and position, drag doors, windows and other wall-mounted things along their wall, and drag a wall to move it while the walls either side change length.

**Architecture:** A selected wall is view state (`selectedWall`) beside `selectedId`. Sliding a mount and moving a wall are two new room edits in `roomEdit.ts`, each an absolute target (an offset, a line the wall passes through), so a live drag can dispatch on every pointer move and a refused step changes nothing. Live drags merge into one undo step by gesture id, as corner drags do; a gesture that ends where it began leaves no undo step.

**Tech Stack:** React 19, TypeScript strict, Vitest + jsdom with `fireEvent`, axe-core.

**Spec:** none written. The user's request (2026-12-21): "dragging walls to move them (make the connected ones length different) / move wall mounted things with drag like wall tv or a window / clicking a wall to highlight its data (length and position)". It was approved with a green light to plan and build. The overall spec is `docs/superpowers/specs/2026-12-19-desk-planner-design.md`, and the repo CLAUDE.md conventions apply.

## Design calls

1. **Selection.** `EditorState.selectedWall: Wall | null` is a view setting that is never saved. `selectWall` sets it and clears `selectedId`. `select` clears it. Escape, or a click on empty plan, clears both.
2. **Wall targets.** Each wall gets a band polygon over its drawn thickness (floor edge to outer edge), which is focusable, a `role="button"` with `aria-pressed`, and labelled `"{Wall name}, {length}, from {x}, {y} to {x}, {y}"` with `formatLength`. The bands sit above the wall fill and below the openings, so a door is still grabbed by its own target.
3. **Wall data.**
   - The selected band is drawn with the highlighter.
   - Its length dimension is drawn when the room's default dimensions don't already show it.
   - The panel shows a "Selected wall" section where the item fields go: the wall name as heading, the text `Starts at x {x}, y {y} and ends at x {x}, y {y}.`, then the same length, corner angle, split and remove fields as the Room panel (`WallFields`, exported from `RoomForm.tsx`).
4. **Mounts.**
   - Openings, wall features and wall items are "mounts".
   - Each opening gets a focusable target over its cut, labelled `"{Kind} on {wall ref}, {width} wide, {offset} from the corner with {start neighbour ref}"`.
   - Selecting any mount draws two dimensions along the inner face of its wall: one from the wall's start to the mount, one from the mount to the wall's end.
5. **Sliding.**
   - Dragging a mount moves it along its wall only: `offset = startOffset + (pointer − pointerStart) · wall.dir`. It is rounded to the snap grid when the grid is on, and to 1 cm when it is off.
   - The reducer clamps it to the wall with `fitOpenings`.
   - Floor items keep their free drag.
6. **Moving a wall.**
   - Only while "Edit room shape" is on, like corners.
   - Dragging a wall band moves the wall's line along its inward normal by `d = round((pointer − pointerStart) · inward)`.
   - Each end corner slides along its neighbouring wall's line, so the neighbours keep their direction and change only length. A neighbour parallel to the wall falls back to moving that corner along the normal.
   - Mounts on the moved wall move with it. Mounts on the next wall keep their plan position, because their offset is corrected for the moved start. Mounts on the previous wall are unaffected, since its start doesn't move.
   - The result must pass `isValidRoom`, or the step is refused.
   - Without room editing, a click on a wall only selects it.
7. **Keyboard.**
   - On a focused mount or wall, an arrow moves it by its projection on the axis: the wall direction for mounts, the inward normal for walls.
   - An arrow whose projection is under 0.3 in size does nothing. The step is 1 cm, or 10 cm with Shift.
   - Each press is its own undo step, as corner arrows are.
   - Floor items' arrows are unchanged.
8. **Gestures.** A live drag passes a gesture id. Edits with the same gesture merge however long the pauses. Escape mid-drag sends the start position under the same gesture. When a merged gesture edit leaves the layout equal to the snapshot before the gesture, that snapshot is dropped, so no empty undo step remains. This applies to corners, the rotate knob, sliding and wall moves.
9. **Threshold.** A pointer must move 3 px before a mount or wall drag starts, so a click selects without nudging.

## Global Constraints

- 1 unit = 1 cm in domain code; inches only through `formatLength` / `LengthInput`.
- Wall offsets run clockwise from the wall's start corner; a wall's id is its start corner's id.
- Every `if` has braces; no `any` without a justifying comment; comments 2 lines max, no changelog comments.
- Every control keyboard operable and labelled, focus visible, axe clean; Lighthouse Accessibility 100.
- Every number shown is computed from the model.
- Gate each commit on `npm test`, `npm run typecheck`, `npm run lint`.

## Review Focus

1. **A wall pulled too far.** If a wall is dragged past the opposite wall, or far enough that a neighbour would be shorter than 20 cm, the move is refused, the room keeps its last valid shape, and the drag continues from there. Pinned in Task 4.
2. **Things near a moved wall.** A window on a neighbouring wall stays where it was on the plan, a door on the moved wall moves with it, and nothing ends past its wall's end. Pinned in Task 4.
3. **Slanted neighbours.** Moving one wall of an L room or a room with a 120° corner keeps both neighbours' directions, and only their lengths change. Pinned in Task 4.
4. **Sliding off the end.** A mount dragged past either end of its wall stops at that end, and a wall item wider than its wall stays at offset 0. Pinned in Task 3.
5. **A selected wall that disappears.** Removing the selected wall's corner, undoing a split, or switching to the compare layout clears the selection, and the panel never throws `No wall … in this room`. Pinned in Task 2.

---

### Task 1: A gesture that ends where it began leaves no undo step

**Files:**
- Modify: `src/state/history.ts`
- Test: `src/state/history.test.ts`

**Interfaces:**
- Produces: a gesture's merge key is `${prefix}:${id}:${gesture}`, and the prefixes `turn`, `corner`, `slide` and `wall` merge regardless of time (`GESTURE_PREFIXES`). Tasks 3 and 4 add `slide` and `wall` keys to `mergeKey`.

- [ ] **Step 1: Write the failing tests** in `history.test.ts`:
  - `'drops the undo step of a corner drag that Escape put back'`: from a rect layout, edit `moveCorner` right→{300,10} (gesture g) then right→{274,0} (gesture g). Expect `past.length` to be 0 and `present.layout` to equal the start layout.
  - `'drops the undo step of a knob turn put back to its start'`: `turnItem` 15, 30, then 0, same gesture. Expect `past.length` to be 0.
  - `'keeps the earlier undo step when a gesture returns to its start'`: first a separate `updateRoom` edit, then a corner gesture out and back. Expect `past.length` to be 1, holding the state before `updateRoom`.
- [ ] **Step 2: Run** `npx vitest run src/state/history.test.ts`. Expected: the three new tests FAIL, for example "expected 1 to be 0".
- [ ] **Step 3: Implement** it in `applyEdit`. On a same-gesture merge, when `JSON.stringify(next.layout) === JSON.stringify(h.past.at(-1)?.layout)`, return `{ past: h.past.slice(0, -1), present: next, future: [], lastKey: null, lastAt: at }`. Replace the `turn:` / `corner:` check with `GESTURE_PREFIXES`.
- [ ] **Step 4: Run** the file. Expected: PASS. Then run the full gate.
- [ ] **Step 5: Commit** `fix: a gesture that ends where it began leaves no undo step`.

### Task 2: Select a wall and show its length and position

**Files:**
- Modify: `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/history.ts`, `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`, `src/views/plan/dimensions.ts`, `src/ui/RoomForm.tsx` (export `WallFields`), `src/ui/Panel.tsx`
- Create: `src/views/plan/WallTargets.tsx`, `src/ui/WallProps.tsx`
- Test: `src/state/reducer.test.ts`, `src/state/history.test.ts`, `src/views/plan/PlanView.test.tsx`, `src/views/plan/dimensions.test.ts`, `src/ui/a11y.test.tsx`

**Interfaces:**
- Produces:
  - `EditorState.selectedWall: Wall | null`, initially `null`;
  - the action `{ type: 'selectWall'; wall: Wall | null }`, a view action;
  - `WallTargets({ scene, state, dispatch })`, rendering `g.wall-target` bands with `data-wall={id}`, which Task 4 extends with dragging;
  - `dimensionLines(scene, selectedId, focus?: { wall?: Wall | null; mount?: { wall: Wall; offset: number; width: number } | null })`.

- [ ] **Step 1: Write the failing tests.**
  - reducer:
    - `'selecting a wall clears the item selection and selecting an item clears the wall'`.
    - `'a removed or split-away selected wall is no longer selected'`: removeCorner on the selected wall gives `selectedWall === null`. Every room edit goes through `withLayout`, which clears a `selectedWall` the new room lacks.
    - `replacePlan` and `switchLayout` keep `selectedWall` only if the new room has it.
  - history:
    - `'undo keeps the selected wall only if the restored room has it'`: after a split, select the new wall, then undo. Expect `selectedWall` to be null.
  - PlanView (with the history `Harness`):
    - `'selects a wall by clicking its band, and Escape clears it'`. The band is named `Back wall, 274 cm, from 0, 0 to 274, 0` and has `aria-pressed="true"` after a pointer down. The panel heading "Back wall" shows in App with the text `Starts at x 0 cm, y 0 cm and ends at x 274 cm, y 0 cm.`
    - `'focusing a wall band selects it'`.
  - dimensions:
    - `'draws the selected wall of a rectangle when the room dimensions do not'`: the front wall selected adds one line from (274,300) to (0,300) with label 274. The back wall selected adds nothing.
  - a11y:
    - `'keeps axe clean with a wall selected'`.
- [ ] **Step 2: Run** these files. Expected: FAIL, because `selectWall` is an unknown action and the band can't be found.
- [ ] **Step 3: Implement.**
  - Add `selectWall` to `VIEW_ACTIONS`.
  - `restore` keeps `selectedWall` only when the snapshot's room has it.
  - `WallTargets` draws each band as the polygon `floor[i], floor[i+1], outer[i+1], outer[i]`, from `roomPolygon` and `offsetPolygon(floor, WALL)`. It dispatches `selectWall` on pointer down and on focus. It calls `e.stopPropagation()` on pointer down, so the plan's empty-click handler doesn't clear the selection. Escape on a band dispatches `select` with null.
  - In PlanView, render `<WallTargets>` straight after `path.wall`.
  - `WallProps` returns null when no wall is selected or the room lacks it. It renders a `section.panel-section` with the heading, the position sentence (`formatLength` for each coordinate) and `WallFields`.
  - In Panel, render `WallProps` before the item and workstation forms when `selectedWall` is set.
  - CSS:
    - `.plan .wall-target` has fill `transparent` and `cursor: pointer`;
    - `.selected` has fill `var(--highlighter)` at opacity 0.6;
    - `:focus-visible` has a 1.5 px graphite outline stroke.
- [ ] **Step 4: Run** the files. Expected: PASS. Then run the full gate.
- [ ] **Step 5: Commit** `feat: select a wall to see its length and position`.

### Task 3: Drag wall-mounted things along their wall

**Files:**
- Modify: `src/domain/roomEdit.ts`, `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/history.ts`, `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`, `src/views/plan/dimensions.ts`
- Create: `src/views/plan/useGestureDrag.ts`, `src/views/plan/arrows.ts`
- Test: `src/domain/roomEdit.test.ts`, `src/views/plan/PlanView.test.tsx`, `src/views/plan/dimensions.test.ts`, `src/views/plan/arrows.test.ts`

**Interfaces:**
- Consumes: `GESTURE_PREFIXES` (Task 1), `dimensionLines`'s `focus` (Task 2).
- Produces:
  - `mountOf(layout: Layout, id: string): { wall: Wall; offset: number; width: number } | null` and `slideMount(layout: Layout, id: string, offset: number): Layout | null` in `roomEdit.ts`. `slideMount` returns null for an id with no mount.
  - The action `{ type: 'slideMount'; id: string; offset: number; gesture?: string }`, with merge key `slide:${id}:${gesture}`.
  - `arrowAlong(key: string, axis: Vec2): -1 | 0 | 1` in `arrows.ts`.
  - `useGestureDrag<T>({ onMove(start: T, delta: Vec2, gesture: string): void; onCancel(start: T, gesture: string): void })`, which returns `{ begin(e, start: T), move(e), end(e) }`. Coordinates are in SVG cm through `toSvgPoint`. The 3 px threshold is measured on client coordinates. Escape is caught in the capture phase while a drag is under way.

- [ ] **Step 1: Write the failing tests.**
  - roomEdit:
    - `'slides an opening, a wall feature and a wall item along their wall'`;
    - `'stops a slid mount at either end of its wall'`: offset −50 gives 0, and 9999 gives `length − width`;
    - `'keeps a wall item wider than its wall at offset 0'`;
    - `'refuses to slide something that does not hang on a wall'`: a floor item id gives null.
  - arrows:
    - on axis (1,0), ArrowRight is 1 and ArrowLeft is −1;
    - on axis (−1,0), ArrowRight is −1;
    - on axis (1,0), ArrowUp is 0;
    - on axis (0.707,0.707), ArrowDown is 1.
  - PlanView:
    - `'drags a window along its wall as one undo step, and Escape puts it back'`. The window target is named `Window on the back wall, 100 cm wide, 87 cm from the corner with the left wall` for the blank layout's window; read the real values from `blankLayout()` when writing the test. Pointer from x=150 to x=180 gives an offset 30 cm larger. Undo restores it. A second drag followed by Escape restores it and leaves no new undo step.
    - `'slides a wall item along its wall with the arrow keys'`: a picture on the front wall, ArrowRight decreases its offset by 1, and Shift+ArrowLeft increases it by 10.
    - `'a click on a mount selects it without moving it'`.
  - dimensions:
    - `'draws the gaps either side of a selected mount'`: a 100-wide window at offset 87 on the 274 back wall gives lines labelled 87 and 87.
- [ ] **Step 2: Run** these files. Expected: FAIL, because `slideMount` doesn't exist and the opening target can't be found.
- [ ] **Step 3: Implement.**
  - `slideMount` sets the mount's offset and returns `fitOpenings(...)`.
  - In PlanView:
    - Openings get a `g.mount-target` hit rect over each cut, using `wallCut` with height `WALL`, drawn after the doors.
    - The kind names come from `OpeningsForm`'s labels. Export them from there if they aren't already. The open doorway reads "Open doorway".
    - Wall items and wall features keep their `g.item`, but their pointer down starts `useGestureDrag` instead of the floor drag.
    - All mounts use `arrowAlong` on the wall's `dir` for arrows, and dispatch `slideMount` without a gesture.
    - Selecting a mount dispatches `select`.
    - `dimensionLines` gets `mount: mountOf(layout, selectedId)`. It adds `line(wallStart, mountStart, -ITEM_OFFSET)` and `line(mountEnd, wallEnd, -ITEM_OFFSET)`, skipping any line shorter than 1 cm.
  - CSS: `.mount-target` has a transparent fill and a move cursor; `.selected` and `:focus-visible` have a highlighter stroke.
- [ ] **Step 4: Run** the files. Expected: PASS. Then run the full gate.
- [ ] **Step 5: Commit** `feat: drag doors, windows and wall things along their wall`.

### Task 4: Drag a wall to move it

**Files:**
- Modify: `src/domain/roomEdit.ts`, `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/history.ts`, `src/views/plan/WallTargets.tsx`
- Test: `src/domain/roomEdit.test.ts`, `src/views/plan/PlanView.test.tsx`, `src/state/history.test.ts`

**Interfaces:**
- Consumes: `useGestureDrag` and `arrowAlong` (Task 3), `WallTargets` (Task 2).
- Produces:
  - `moveWall(layout: Layout, wall: Wall, through: Vec2): Layout | null` in `roomEdit.ts`, which puts the wall on the line through `through` in its own direction;
  - the action `{ type: 'moveWall'; wall: Wall; through: Vec2; gesture?: string }`, with merge key `wall:${wall}:${gesture}`.

- [ ] **Step 1: Write the failing tests** in roomEdit:
  - `'moves the back wall of a rectangle and the side walls change length'`. On a 274×300 rect, moving `back` through (0,20) gives corners back (0,20), right (274,20), front (274,300), left (0,300).
  - `'keeps the neighbours' directions when they are slanted'`. Take a room whose left neighbour of `back` runs at 120°. After the move, the neighbour's `dir` is unchanged to 1e-9, and its length differs.
  - `'refuses a move that would cross the opposite wall or leave a neighbour under 20 cm'`. Moving `back` through (0,290) or (0,300) gives null.
  - `'keeps things on the next wall where they were, and moves things on the moved wall with it'`.
    - A window on `right` at offset 100. After moving `back` through (0,20), its offset is 80, so its plan point is unchanged.
    - A door on `back` at offset 20 stays at offset 20, and its plan point moves 20 down.
  - `'moves a wall of an L room'`: `lRoom()` wall c3 moved through (170,150) keeps a valid room.

  In PlanView (Harness with `editingRoom: true`):
  - `'drags a wall as one undo step, and Escape puts it back'`. The back band, from pointer y=−5 to y=15, gives the back wall at y=20. Undo restores y=0. Escape mid-drag restores it and leaves no new undo step.
  - `'moves a wall with the arrow keys while editing the room'`. On the right wall band, ArrowLeft moves it to x=273 and Shift+ArrowRight to x=283. ArrowUp does nothing.
  - `'does not move a wall when room editing is off'`.

  In history:
  - `'merges one wall drag into one undo step'`.
- [ ] **Step 2: Run** these files. Expected: FAIL, because `moveWall` doesn't exist.
- [ ] **Step 3: Implement `moveWall`.**
  - Intersect the shifted line with each neighbour's line, falling back to the normal when `|cross(neighbour.dir, wall.dir)| < 1e-9`.
  - Correct the offsets on the next wall by `(newEnd − oldEnd) · next.dir`, subtracted.
  - Finish with `withCorners` for validity and fitting.
  - In `WallTargets`, while `state.editingRoom` is on, pointer down also begins `useGestureDrag`. `onMove` dispatches `moveWall` through `start + inward × d`, and `onCancel` dispatches it through `start`. Arrows use `arrowAlong(key, inward)`, through `current start + inward × sign × step`.
- [ ] **Step 4: Run** the files. Expected: PASS. Then run the full gate.
- [ ] **Step 5: Commit** `feat: drag a wall to move it`.

### Task 5: Browser check, README and audits

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** On the dev server, at desktop width and at 375 px, check:
  - selecting a wall: the highlight, the panel section and the dimension;
  - dragging a window, a door, a picture and a socket along their walls;
  - dragging the back wall of the rectangle demo and a wall of the L demo while editing the room;
  - Escape and undo on each;
  - focus rings.

  Back up and restore the saved plan, as in earlier phases.
- [ ] **Step 2:** In the README, add one sentence on selecting and dragging walls and wall-mounted things.
- [ ] **Step 3:** Run `npm run build` and the preview. Run Lighthouse on desktop and mobile; Accessibility and Best Practices must be 100, with no console errors. Restore the preview's saved plan.
- [ ] **Step 4: Commit** `docs: wall selection and dragging in the README`.
