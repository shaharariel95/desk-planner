# Insert Toolbar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A CAD-style tool rail beside the drawing. Each of its icon menus inserts something into the plan: furniture, doors, windows, patio doors, sockets and services, wall items such as pictures, and workstations with their computers and screens.

**Architecture:** Everything a menu can insert lives in one catalogue, `src/ui/insert/catalogue.ts`. Each entry turns the editor state into either a ready-made reducer action plus a sentence to announce, or a reason it can't be inserted right now. A pure helper, `freeWallSpot`, finds the first free stretch of wall, so wall things never stack on top of one another. The rail is a WAI-ARIA toolbar of menu buttons. Patio doors are a new opening kind, built first so the catalogue can insert them.

**Tech Stack:** React 19, TypeScript strict, Vitest (jsdom where a test renders), zod 4, axe-core.

**Spec:** none. The user asked for the plan directly (2026-12-20), with frontend-design for the look. The **Design calls** below take the spec's place, and the user approves them with this plan.

## Design calls

1. **Where it sits.**
   - A vertical tool rail runs down the left edge of the workspace, beside the drawing sheet, like a drafting tool palette. The header keeps the file actions.
   - On phones (`max-width: 767px`) the rail becomes one row that scrolls sideways, above the view tabs.

   ```
   ┌ Desk Planner ──────────── ↶ ↷  Save  Open  Export…  Share ┐
   ├──────┬────────────────────────────────────┬────────────────┤
   │ [▭]  │ Plan   Wall elevations   3D        │ Fit checks     │
   │Furni-│ ┌────────────────────────────────┐ │                │
   │ ture │ │                                │ │                │
   │ [⌒]  │ │          drawing               │ │                │
   │Doors,│ │                                │ │                │
   │windws│ └────────────────────────────────┘ │                │
   │ [⏀]  │ title block                        │                │
   │Power │                                    │                │
   │ [▣]  │                                    │                │
   │ Wall │                                    │                │
   │ [⌸]  │                                    │                │
   │ Desk │                                    │                │
   └──────┴────────────────────────────────────┴────────────────┘
   ```

2. **The menus.** There are five, in this order:

   | Menu (button label) | Entries |
   |---|---|
   | Furniture | the 12 floor and rug kinds of `FURNITURE_LIBRARY`, in library order |
   | Doors and windows | Door, Patio door, Open doorway, Window |
   | Power and pipes | Socket, Light switch, Radiator, Pipe |
   | On the wall | Picture, Wall shelf, Wall TV |
   | Desk | Workstation, Monitor, Tower PC, Mini PC, Laptop |

   - The wall feature kind `other` stays in the panel only.
   - Each entry shows its label on the left and, in the figures face, the size it will insert, in the user's units: "80 × 200 cm", or "W × D" for floor things. The Desk entries for parts show no size.
   - When an entry can't be inserted, it stays in the menu and focusable, marked `aria-disabled`, with its reason as a second line, linked by `aria-describedby`.

   ```
   [⌒]▸┌───────────────────────────────┐
       │ Door             80 × 200 cm  │
       │ Patio door      180 × 210 cm  │
       │ Open doorway     90 × 200 cm  │
       │ Window          100 × 120 cm  │
       └───────────────────────────────┘
   ```

3. **The look.** The boldness goes into the icons and nowhere else.
   - Each menu button's icon is that thing's own plan symbol, drawn as the plan draws it: a 24-unit box, stroke 1.5, no fill, round caps:
     - Furniture: a bed seen from above.
     - Doors and windows: a door leaf with its quarter swing arc.
     - Power and pipes: the drafting socket symbol, a circle with two short prongs.
     - On the wall: a frame inside a frame.
     - Desk: a desk top with a monitor bar along its back edge.
   - Each icon has a short visible label beneath it, at `--step--1`. The rail is not icon-only.
   - The menu panel reuses existing tokens, with no new colours:
     - `--sheet` background, a 1.5px `--graphite` border and a 3px radius;
     - a hard `0 2px 0 rgb(0 0 0 / 0.06)` shadow, the same as the phone sheet's.
   - The open button takes the `--highlighter` fill, the same as `button.quiet[aria-pressed='true']`.
   - No motion.
4. **Keyboard and pointer**, following the WAI-ARIA toolbar and menu-button patterns:
   - The rail has `role="toolbar"`, `aria-label="Insert"` and `aria-orientation` (vertical, or horizontal on phones), with a roving tabindex across the five buttons. The arrow keys along the rail and Home/End move between buttons.
   - Each button has `aria-haspopup="menu"` and `aria-expanded`.
   - Enter, Space or ArrowDown opens the menu on its first entry; ArrowUp opens it on its last.
   - In the menu:
     - Up and Down wrap, and Home/End jump to the ends.
     - Enter or Space inserts and closes the menu, returning focus to the button.
     - Escape closes and returns focus. Tab closes without moving focus back.
   - A pointer press outside closes the menu, and opening one menu closes any other.
5. **Where things land.**
   - **Floor furniture:** centred on `interiorPoint(room)`, as the panel does today.
   - **Workstation:** at today's `workstationSpot`. It moves from AddFurniture into the catalogue module, and AddFurniture imports it from there.
   - **Openings, wall features and wall items:** at `freeWallSpot`. The preferred wall is the one shown when the Wall elevations tab is open; otherwise there is none.
   - **Monitors and computers** go to a workstation:
     - the selected workstation;
     - otherwise the only workstation;
     - otherwise none, and the entry is disabled.
   - Furniture and workstations end up selected, as today. Openings and features can't be selected on the plan, so the announcement tells you where they went.
6. **Defaults.** A new entry's sizes are exactly the panel's today, except for the new parts:
   - **Patio door:** 180 × 210, `opens: 'start'`.
   - **Light switch:** 8 × 8, at z 105.
   - **Radiator:** 100 wide, at z 15, 60 high, 10 deep.
   - **Pipe:** 4 wide, at z 0, 250 high (the room height), 4 deep.
   - **Mini PC:** 12 × 12 × 5 on `desk-right`.
   - **Laptop:** 31 × 22 × 2 on `desk-right`, `laptopMode: 'open'`.
   - **Monitor:** `MONITORS[0]` on a stand, landscape, as MonitorsForm adds by default.
7. **Announcements.** One polite live region in the rail speaks these:
   - Furniture or a workstation: "Added {label}. It's selected, so you can drag it or use the arrow keys."
   - An opening or a feature: "Added {label} on {wallRef}, {offset} from the corner with {startRef}."
   - A monitor or computer: "Added {part label} to {workstation label}."

   Disabled reasons:
   - "Add a workstation first."
   - "Select a workstation first."
   - "This workstation has 4 monitors, the most it takes."
   - "This workstation has 4 computers, the most it takes."
8. **The panel stays.** Its add buttons keep working. The Doors and windows and Wall features sections switch from "first wall, 20 cm" to `freeWallSpot`, so the two routes place things the same way. Removing the panel's "Add furniture" section is left for the user to decide after trying the rail.
9. **Patio door model.**
   - `{ kind: 'patio'; id; wall; offset; width; height; opens: 'start' | 'end' }`. It has two equal panels, and `opens` names the half that slides open; `'start'` is the half nearer the wall's start corner.
   - Checks treat that clear half as a walkway opening. The whole width counts as solid for collisions.
   - The plan draws it, and so does the elevation, as glazing to the floor with a centre mullion.
   - The 3D view doesn't draw it. It doesn't draw windows or open doorways either.
   - Schema: an additive union member, so `SCHEMA_VERSION` stays 3.

## Global Constraints

- **Units and frame.** 1 unit = 1 cm. Plan `x` runs right and `y` runs down. Wall offsets run clockwise from the wall's start corner.
- **Rectangles unchanged.** Every existing check value, description, export and test result stays as it is. The only exceptions are the panel's new placement of added openings and features, and the Task 1 fix.
- **No new dependencies.**
- **Code style.**
  - Every `if` has braces; no inline ifs.
  - Comments: 2 lines max, no changelog comments.
  - Edit with targeted replacements.
- **Accessibility.**
  - axe stays clean, and every control is keyboard operable and labelled.
  - Results are announced as text.
  - `prefers-reduced-motion` is respected; there is no motion to begin with.
- **Gates.** Each commit is gated on `npm test`, `npm run typecheck` and `npm run lint`.

## Review Focus

1. **Wall things on a non-rectangular room.** A picture, socket or door inserted into a room with no `back` wall lands on a wall that exists and renders. Pinned in Tasks 1 and 4.
2. **No room left on any wall.** When every wall is full, inserting a door still works. It falls back to the preferred or first wall at 20 cm and doesn't throw. Pinned in Task 4.
3. **Which workstation gets the monitor.** With two workstations and none selected, Monitor is disabled with "Select a workstation first." With the fifth monitor, the entry is disabled. Pinned in Task 4.
4. **Menu focus.** Escape and inserting both return focus to the menu button. Opening a second menu closes the first. A click outside closes it. Pinned in Task 5.
5. **Undo.** One insert is one undo step, even for a door, which is not selected. Pinned in Task 6.

---

### Task 1: Wall items land on a wall that exists

The live bug: `createItem` mounts every wall item on `'back'`. After that corner is removed, `resolveScene` throws "No wall back in this room".

**Files:**
- Modify: `src/data/furniture.ts` (`createItem`), `src/state/actions.ts` (`addItem`), `src/state/reducer.ts` (`case 'addItem'`)
- Test: `src/state/reducer.test.ts`

**Interfaces:**
- Produces:
  - `createItem(kind: FurnitureKind, at: Vec2, id: string, mount?: { wall: Wall; offset: number }): FurnitureItem`;
  - the action `{ type: 'addItem'; kind: FurnitureKind; at: Vec2; mount?: { wall: Wall; offset: number } }`.

- [ ] **Step 1: Write the failing tests** in `reducer.test.ts`:
  - `'hangs a wall item on a wall the room still has'`:
    - start from `initialEditorState()`;
    - `removeCorner` `'back'`, then `addItem` `picture` at (50, 50);
    - expect `resolveScene(state.layout)` not to throw, and the item's `wall.wall` to be `'right'`, the room's first wall.
  - `'hangs a wall item where the action says'`: `addItem` `picture` with `mount: { wall: 'left', offset: 40 }` gives `wall: { wall: 'left', offset: 40, z: 150 }`.
- [ ] **Step 2: Run** `npx vitest run src/state/reducer.test.ts`. Expected: FAIL. The first test throws "No wall back in this room".
- [ ] **Step 3: Implement.**
  - `createItem` takes `mount` and falls back to `{ wall: 'back', offset: at.x }` only when `mount` is absent.
  - The reducer passes `action.mount ?? { wall: layout.room.corners[0]!.id, offset: action.at.x }`, then runs the new item through `fitOpenings` so the offset is clamped to the wall's length.
- [ ] **Step 4: Run** the file, then the gate. Expected: PASS; the full suite is green.
- [ ] **Step 5: Commit** `fix: wall items hang on a wall the room has`.

### Task 2: Patio doors in the model, checks and text

**Files:**
- Modify:
  - model: `src/domain/model.ts` (`Opening`) and `src/domain/schema.ts`;
  - scene: `src/domain/scene/types.ts` (`ScenePatio`, `Scene.patios`) and `src/domain/scene/resolveScene.ts`;
  - checks: `src/domain/checks/collisions.ts`, `src/domain/checks/walkway.ts` and `src/domain/checks/labels.ts`;
  - text: `src/domain/describe.ts` and `src/domain/compare/diff.ts` (`OPENING_NAMES`);
  - panel: `src/ui/OpeningsForm.tsx`.
- Test: `src/domain/scene/resolveScene.test.ts`, `src/domain/checks/walkway.test.ts`, `src/domain/checks/collisions.test.ts`, `src/domain/describe.test.ts`, `src/domain/schema.test.ts` and `src/ui/room.test.tsx`

**Interfaces:**
- Produces:
  - `Patio = Extract<Opening, { kind: 'patio' }>`;
  - `ScenePatio { id: string; wall: Wall; from: Vec2; to: Vec2; height: number; clearFrom: Vec2; clearTo: Vec2 }`;
  - `Scene.patios: ScenePatio[]`;
  - `patioLabel(room, wall): string`, which returns "Patio door on {wallRefOf}".

- [ ] **Step 1: Write the failing tests:**
  - **resolveScene:** a patio door on the back wall of `rectRoom(300, 300, 250)`, at offset 60, width 180, `opens: 'start'`, gives `from` (60, 0), `to` (240, 0), `clearFrom` (60, 0) and `clearTo` (150, 0). With `opens: 'end'`, it gives `clearFrom` (150, 0) and `clearTo` (240, 0).
  - **walkway:** the walkway check from a patio door's clear half to a chair reports that route, the same as it would from an open doorway with the same clear half.
  - **collisions:** a wardrobe in front of the fixed half collides with "Patio door on the back wall".
  - **describe:** "Patio door on the back wall, 180 cm wide, opening 90 cm."
  - **schema:** a layout with a patio door parses. A patio door missing `opens` doesn't.
  - **room.test:** OpeningsForm has an "Add patio door" button. The added patio door's fieldset has a "Slides open" select whose options read "By the left wall" and "By the right wall".
- [ ] **Step 2: Run** the six files. Expected: FAIL, on type errors and the missing kind.
- [ ] **Step 3: Implement.**
  - The model: the union member, the zod member, and `resolveScene` filling `scene.patios`.
  - The walkway: cut out and start from `clearFrom`–`clearTo`, alongside `scene.passages`.
  - Collisions: add `openingSolid` over `from`–`to`, from z 0 to `height`, labelled with `patioLabel`.
  - Text: a describe line, after the open doorways, and `OPENING_NAMES.patio = 'Patio door'`.
  - The panel:
    - `KIND_LABEL.patio = 'Patio door'`;
    - a "Slides open" `SelectField` over `opens`, with labels `By ${neighbourRef(room, wall, side)}`;
    - the add button.
  - The compiler's exhaustive `Record<Opening['kind'], …>` errors list any other touchpoints. Handle each the way `'opening'` is handled.
- [ ] **Step 4: Run** the files, then the gate. Expected: PASS.
- [ ] **Step 5: Commit** `feat: patio doors in the model, checks and text`.

### Task 3: Draw patio doors on the plan, elevations and print

**Files:**
- Modify:
  - plan: `src/views/plan/PlanView.tsx` and `src/views/plan/PlanView.css`;
  - elevation: `src/domain/elevation.ts` (`ElevationOpening.kind` gains `'patio'`) and `src/views/elevation/ElevationView.tsx`.
- Test: `src/views/plan/PlanView.test.tsx`, `src/domain/elevation.test.ts` and `src/views/elevation/ElevationView.test.tsx`

**Interfaces:**
- Consumes: `Scene.patios` (Task 2).

- [ ] **Step 1: Write the failing tests:**
  - **PlanView:** a layout with one patio door renders one `g.patio`, holding an `.opening-cut` and two pane `line`s.
  - **elevationOf:** the wall with the patio door gets an opening of kind `'patio'` at z 0, with h 210.
  - **ElevationView:** the patio door renders a glazing rect and a mullion line at its centre.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Plan:** cut the wall across the full width.
    - Draw two pane lines, at wall depths 3.5 and 6.5, the same as the window's.
    - The opening half's pane sits on the inner line. Each pane runs half the width plus a 5 cm overlap at the centre.
  - **Elevation:** draw it as the window is drawn, but from the floor, with a vertical line at the centre.
  - The print sheet reuses ElevationView, so it needs no change.
- [ ] **Step 4: Run** them, then the gate. Expected: PASS.
- [ ] **Step 5: Commit** `feat: draw patio doors`.

### Task 4: The insert catalogue and wall placement

**Files:**
- Create: `src/domain/placement.ts`, `src/ui/insert/catalogue.ts`
- Modify: `src/ui/AddFurniture.tsx` (imports `workstationSpot`), `src/ui/OpeningsForm.tsx` and `src/ui/WallFeaturesForm.tsx` (both add via `freeWallSpot`)
- Test: `src/domain/placement.test.ts`, `src/ui/insert/catalogue.test.ts`

**Interfaces:**
- Consumes: `createItem`'s `mount` and `addItem.mount` (Task 1); the `Patio` kind (Task 2).
- Produces:
  - `freeWallSpot(layout: Layout, width: number, blockers: 'opening' | 'feature' | 'wall-item', prefer: Wall | null): { wall: Wall; offset: number }`;
  - `workstationSpot(room: Room): Vec2`;
  - `interface InsertEntry { id: string; label: string; size: { w: number; h: number } | null; build(ctx: InsertContext): InsertResult }`;
  - `interface InsertContext { state: EditorState; preferWall: Wall | null }`;
  - `type InsertResult = { ok: true; action: Action; announce: string } | { ok: false; reason: string }`;
  - `interface InsertGroup { id: 'furniture' | 'openings' | 'services' | 'wall' | 'desk'; label: string; entries: InsertEntry[] }`;
  - `INSERT_GROUPS: readonly InsertGroup[]`.

`freeWallSpot` rules:
- It tries walls in this order: `prefer` first, if the room has it, then the room's walls in order.
- On each wall, it tries offsets from 20 in 5 cm steps, while `offset + width <= length − 20`. It returns the first offset that doesn't overlap a blocker's stretch on that wall; touching is fine.
- What blocks what:
  - an `'opening'` is blocked by openings, wall features and wall items;
  - a `'feature'` is blocked by openings and features;
  - a `'wall-item'` is blocked by openings and wall items.
- If no wall has room, it returns `{ wall: prefer ?? corners[0].id, offset: 20 }`.

- [ ] **Step 1: Write the failing tests:**
  - **placement.test:**
    - `rectRoom(300, 300, 250)` with a door at back 20–100: a new 80 cm door lands at back, offset 100.
    - With `prefer: 'left'`, it lands at left, offset 20.
    - On `lRoom()` with `prefer` `'back'` after `removeCorner` `'back'` (so `back` is gone), it lands on the first wall the room has.
    - A socket beside a picture is not blocked by the picture.
    - When every wall is full, it returns the fallback.
  - **catalogue.test:**
    - The group labels, the entry labels and the order are exactly as in Design call 2. Furniture has 12 entries.
    - On a layout with `rectRoom(300, 300, 250)` and no openings, Door `build` → `addOpening` at `freeWallSpot`, announcing "Added Door on the back wall, 20 cm from the corner with the left wall."
    - Monitor with no workstation → `{ ok: false, reason: 'Add a workstation first.' }`.
    - Monitor with two workstations and none selected → `'Select a workstation first.'`.
    - With one workstation, it targets that workstation even when it isn't selected.
    - With four monitors → "This workstation has 4 monitors, the most it takes."
    - Picture on `lRoom()` → an `addItem` carrying a `mount` on an existing wall.
    - Patio door `build` → width 180, height 210, `opens: 'start'`.
    - Light switch, radiator and pipe carry the sizes in Design call 6.
- [ ] **Step 2: Run** both files. Expected: FAIL, because the modules don't exist yet.
- [ ] **Step 3: Implement** both modules.
  - Announcements use `formatLength` in `state.units`, and `wallRefOf` / `neighbourRef` for the wall words.
  - Move `workstationSpot` out of AddFurniture.
  - Switch OpeningsForm's and WallFeaturesForm's `add` to `freeWallSpot(…, null)`.
  - Update any existing panel test that relied on "first wall, 20 cm" for a *second* added opening, and ledger each one.
- [ ] **Step 4: Run** the files, then the gate. Expected: PASS.
- [ ] **Step 5: Commit** `feat: insert catalogue and free wall placement`.

### Task 5: The menu button

**Files:**
- Create: `src/ui/insert/InsertMenu.tsx`
- Test: `src/ui/insert/InsertMenu.test.tsx`

**Interfaces:**
- Consumes: `InsertGroup` and `InsertResult` (Task 4).
- Produces: `InsertMenu(props: { group: InsertGroup; ctx: InsertContext; units: Units; icon: ReactNode; open: boolean; onOpenChange(open: boolean): void; onInsert(result: Extract<InsertResult, { ok: true }>): void; tabIndex: 0 | -1; buttonRef: Ref<HTMLButtonElement> })`. Open state is lifted to the rail, so only one menu is open at a time.

- [ ] **Step 1: Write the failing tests** (user-event):
  - The button has `aria-haspopup="menu"` and `aria-expanded="false"`, and its accessible name is the group label.
  - Enter opens it, and focus goes to the first `menuitem`. ArrowUp on the closed button focuses the last item.
  - ArrowDown on the last item wraps to the first.
  - Enter on an item calls `onInsert` once with that entry's result. The menu closes, and focus returns to the button.
  - Escape closes the menu and focuses the button.
  - A disabled entry has `aria-disabled="true"` and is described by its reason. Enter on it calls nothing.
  - The sizes read "80 × 200 cm" in cm. In inches, each figure is `formatLength`'s own output for 80 and for 200; build the expected string from it.
  - A `pointerdown` outside calls `onOpenChange(false)`.
  - axe finds no violations with the menu open.
- [ ] **Step 2: Run** it. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The menu is `<div role="menu" aria-labelledby={buttonId}>` holding `<button role="menuitem" tabIndex={-1}>` entries.
  - Each entry contains a label `span` and a `span.figures` for the size.
  - Each disabled entry has a `span.hint` with an id, for its reason.
- [ ] **Step 4: Run** it, then the gate. Expected: PASS.
- [ ] **Step 5: Commit** `feat: insert menu button`.

### Task 6: The tool rail in the app

**Files:**
- Create: `src/ui/insert/InsertRail.tsx`, `src/ui/insert/icons.tsx`, `src/ui/insert/insert.css`
- Modify: `src/App.tsx` (renders the rail first in `.workspace` and passes `preferWall`) and `src/ui/app.css` (the `.workspace` columns become `auto minmax(0, 1fr) 24rem`, with the phone rules)
- Test: `src/ui/insert/InsertRail.test.tsx`, `src/App.test.tsx` and `src/ui/a11y.test.tsx`

**Interfaces:**
- Consumes: `InsertMenu` (Task 5), `INSERT_GROUPS` (Task 4).
- Produces: `InsertRail(props: { state: EditorState; dispatch(a: Action): void; preferWall: Wall | null; orientation: 'vertical' | 'horizontal' })`.

- [ ] **Step 1: Write the failing tests:**
  - **InsertRail:**
    - `role="toolbar"` with name "Insert" holds 5 buttons in Design call 2's order.
    - Only one of them has `tabIndex` 0. ArrowDown moves it (ArrowRight when horizontal), and End goes to the last button.
    - Opening Desk closes Furniture.
    - After an insert, the live region holds the announcement.
  - **App.test:**
    - Inserting Furniture → Single bed adds a selected bed. One undo removes it.
    - Inserting a Door adds a door, and one undo removes it.
    - With the Wall elevations tab showing the right wall, Socket lands on the right wall.
  - **a11y.test:** the app with the rail stays axe-clean.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The five icons, as in Design call 3, each with `aria-hidden="true"`.
  - The rail's layout and the menus' flyout (to the right on desktop, below on phones), with the open state and roving focus.
  - App:
    - pass `preferWall={view === 'elevation' ? wall : null}`;
    - pass `orientation={phone ? 'horizontal' : 'vertical'}`.
- [ ] **Step 4: Run** them, then the gate. Expected: PASS.
- [ ] **Step 5: Check it in the browser** on the dev server:
  - the rail at desktop width and at 375 px;
  - every menu by mouse and by keyboard;
  - a patio door on the plan and in the elevation;
  - a monitor added to a workstation;
  - the focus rings.

  Take a screenshot of each state and fix what looks wrong.
- [ ] **Step 6: Commit** `feat: insert tool rail`.

### Task 7: Finish

**Files:**
- Modify: `README.md`, with one sentence on the Insert rail beside the drawing.

- [ ] **Step 1:** Run `npm run build` and the preview server.
  - Check the same flows as Task 6 Step 5, and that SVG/PNG export and print contain no rail.
  - Run Lighthouse on desktop and mobile. Accessibility and Best Practices must be 100, with no console or CSP errors.
  - Restore the preview's saved plan afterwards.
- [ ] **Step 2: Commit** `docs: the insert rail in the README`.
