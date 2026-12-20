# Free rotation — design

## Intent

Today furniture and workstations turn only in 90° steps. The user wants to turn any floor item to any angle, the way you turn an image in Google Docs: select it, drag a round knob on a stem.

This is the first of three projects the user ordered:

1. Free rotation (this doc).
2. Rooms with straight walls at any angle (drawn outlines, not just rectangles).
3. Round walls, much later.

Free rotation comes first because a desk against an angled wall is useless if it can only face 0/90/180/270. It also moves the fit checks from straight-edged boxes to real turned shapes, which project 2 needs for "inside the room" and "distance to a wall".

The app is a measuring tool. The user chose the drafting-table look over the sketch look because the sketch "isn't accurate enough for measuring spaces in rooms". Accuracy is the point: the checks must measure turned items as they really are.

## Goals

- Every floor item (furniture, rugs) and every workstation can face any whole-degree angle, 0–359.
- The plan view shows a Google Docs–style rotate knob on the selected item. Dragging it turns the item, snapping every 15°; holding Shift turns it in 1° steps. The angle shows next to the knob while dragging. The checks update live.
- Keyboard and screen-reader users get the same power without the knob:
  - R turns by 90°, as now.
  - Shift+R turns by 15°.
  - The item panel has an angle field, typed in whole degrees.
- Every check measures the turned shape exactly: collisions, outside the room, clearance in front, walkway width, door swing, and the workstation's room behind the chair.
- The plan, the 3D view, wall elevations, SVG/PNG export, print, compare and the text description all show the turned item correctly.
- Every saved file and share link made before this change opens unchanged.

## Non-goals

- Resize handles on the selection frame. The user chose "rotate knob only". The frame is drawn so handles could be added later.
- Angled or round walls (projects 2 and 3).
- "Line up with the nearest wall". It belongs to project 2.
- Turning wall items (shelves, wall-mounted things) or wall features. They stay flat against their wall.
- Angles finer than 1°.

## Anti-goals

These count as failure even if rotation works:

- Any check gets less accurate for items at 0/90/180/270 than it is today. Every existing check test must pass unchanged.
- A turned item gets a box around it for any check. That reports clashes and blocked walkways that aren't there.
- An old file or link fails to open, or opens with items moved.
- Dragging the knob stutters. The checks run on every change, so the shape geometry must keep a knob drag smooth on the 5 cm walkway grid.
- The knob gets in the way of moving items, or is too small to grab on a phone.

## Approaches

1. **Real turned shapes everywhere (chosen).** Each scene item carries its angle and is measured as a turned rectangle (four corners). Each check moves from box arithmetic to shape arithmetic. It is the only option that stays exact, and it carries straight into project 2.
2. **A straight box around each turned item for the checks.** It is cheap, but the box is larger than the item, so it reports false clashes. Rejected: it breaks the measuring promise.
3. **Measure from each turned item's own angle, keeping the box arithmetic.** It works for one turned item against straight ones. It fails when two items are turned at different angles and for the walkway grid, and project 2 would have to rip it out. Rejected.

The user approved approach 1.

## Decisions

### Made by the user

- Free rotation goes before angled rooms; round walls come later still.
- The interaction follows a Google Docs image: a selection frame, plus one round knob on a short stem off the item's top edge. The frame and knob turn with the item.
- The knob only; no resize handles.
- The checks measure real turned shapes (approach 1).

### Proposed in conversation, not objected to

- Snapping every 15°, with Shift for a free angle (1° steps).
- The angle shows while dragging, and the checks update live.
- R turns by 90°, Shift+R by 15°, plus a typed angle field.
- A workstation turns as one unit: desk, chair, monitors and everything under the desk.

### My calls (the user can overturn them)

- **Angle values.** Rotation is a whole number of degrees, 0–359, clockwise seen from above, the same convention as today. Every value stored now (0, 90, 180, 270) keeps its meaning. Values are normalised into 0–359, so 360 is stored as 0 and −15 as 345.
- **Position.** An item's `x, y` stays the top-left corner of the straight box around the turned shape. The shape turns about that box's centre. For 0/90/180/270 this is exactly today's meaning, so old layouts need no position migration. Turning keeps the centre fixed, as the reducer already does.
- **Schema version.** It goes from 1 to 2, with an identity migration from 1. An older copy of the app then reports a newer file as "newer version" instead of rejecting it as invalid.
- **Edge snapping while moving.** A turned item that isn't at a multiple of 90° snaps by the straight box around it, against room edges and other items. Snapping to angled edges waits for project 2's "line up with the wall".
- **The knob's placement.** The stem comes off the item's back edge (the edge at the top of the screen at 0°), opposite the front the item faces. It stays a fixed size on screen at any zoom. Its touch target is at least 24 × 24 CSS px (WCAG 2.2 target size, which the Lighthouse 100 bar already holds).
- **Labels stay upright.** Text inside a turned item stays horizontal so it can be read.
- **The panel.** The angle field replaces the "Rotate 90° (now N°)" button's readout. A "Rotate 90°" button stays next to it.
- **Undo.** One knob drag is one undo step, the same as one move drag today.
- **Compare.** "…and turned it" gains the angles: "…and turned it from 0° to 32°". A move is measured by the item's centre, so a turn in place reports only the turn. This changes today's output for a 90° turn of a non-square item, which now reads "Moved … and turned it". The `diff.test.ts` expectations for that case change with it.
- **Sizes and gaps are true measurements.**
  - The selected item's width and depth dimension lines run along its turned edges, at true length.
  - Its gaps to the walls run from its nearest corner, square to each wall.
  - The item's `aria-label` and `describeLayout` give its true size plus its angle ("desk 120 × 60 cm, turned 32°"), not the straight box around it.
  - This follows from the app being a measuring tool.
- **The panel's position fields.**
  - "From the left wall" and "From the back wall" keep showing `x` and `y`. For a turned item that is the gap from the wall to the item's nearest point, which is still a true measurement.
  - Resizing a turned item, or changing a turned workstation's contents, keeps those two gaps fixed, the same as today. The item's centre may shift; the gaps it is placed by stay put.
- **R and Shift+R from an odd angle.** Each goes to the next multiple of its step: from 32°, R goes to 90° and Shift+R goes to 45°. Shift+R matches the knob's 15° snapping.
- **The knob is pointer and touch only.** It is not a tab stop and is hidden from assistive technology; keyboard and screen-reader users have R, Shift+R and the angle field. This keeps the arrow keys moving the selected item, as today. Its focus style is therefore not needed.
- **Overlap with a door, window or opening.** The amount is the larger of two lengths: how far the overlap runs along the wall, and how far it reaches into the room. At right angles this equals today's `max(o.w, o.d)`.

## How it fits the code today

- **Model.** `Rotation = 0 | 90 | 180 | 270` lives in `domain/model.ts`. It is used by `FurnitureItem.rotation` and `Workstation.placement.rotation`, and validated in `domain/schema.ts`. It widens to an integer 0–359.
- **The scene.**
  - `resolveScene` turns each item into a `SceneBox` holding an axis-aligned `Box3` and its `rotation`.
  - `rotatedFootprint` (`geometry/box.ts`) just swaps w and d.
  - The workstation's parts are placed through `scene/frame.ts`, a four-case switch.
  - Each scene item needs to carry its real turned shape. The existing `box` stays, as the straight box around it, for quick pre-checks and the elevations' height.
- **Checks to move to turned shapes:**
  - `collisions.ts`: overlap via `overlap2`, outside via `outsideAmount`.
  - `ahead.ts`: `frontEdge`, `aheadDistance` and `wallDistance` are four-case switches. They are used by `clearance.ts` and `workstation.ts`.
  - `walkway.ts` and `geometry/grid.ts`: `buildClearance` uses `pointBoxDistance`.
  - `geometry/doorSweep.ts`: the arc against box edges.
- **Views.**
  - `views/plan/PlanView.tsx` draws items and handles R and dragging (`useDrag`).
  - `views/three/meshes.ts` places meshes.
  - `domain/elevation.ts` projects items onto each wall.
  - `domain/compare/diff.ts` and `domain/describe.ts` describe changes and the layout.
  - `print` and the exporters reuse the plan view.
- **Panels.** `ui/ItemProps.tsx` and `ui/WorkstationForm.tsx` hold the Rotate 90° buttons. Both dispatch `rotateItem` / `rotateWorkstation` in `state/reducer.ts`.
- **Project docs.** The repo's `CLAUDE.md` says "Rotation is 0, 90, 180 or 270 only". That line changes to the new rule.
- **Presets and data.** `data/furniture.ts`, `data/workstation.ts` and `domain/presets/presets.ts` use only the existing four values. They stay valid.

## Behaviour of each check with turned shapes

The thresholds and messages stay as they are; only the geometry changes.

| Check | Measure on turned shapes |
|---|---|
| Overlap | Two solids clash when their turned shapes overlap and their heights overlap. The overlap amount is how far they go into each other: the smallest push that separates them. For two straight boxes this equals today's `min(o.w, o.d)`. |
| Opening overlap | Openings stay straight against their wall, and the turned item is measured against them exactly. The amount is the larger of the overlap's run along the wall and its reach into the room (see Decisions). |
| Outside the room | The amount is how far the furthest corner lies past the room's edge. For straight boxes this equals today's value. |
| Clearance in front | Measured from the item's real front edge, in the direction it faces, across that edge's width. The distance runs to the nearest obstacle inside that strip, or to the room's edge if nothing is closer. At 0/90/180/270 it equals today's `aheadDistance` / `wallDistance`. |
| Walkway | Each grid cell's clearance is its distance to the nearest turned shape, wall segment or door leaf. |
| Door swing | The leaf's arc stops at the first turned shape's edge or corner it meets. |
| Workstation checks | Measured in the workstation's own frame, which is unchanged, wherever only its own parts matter. Wherever they look at the room (room behind the chair), use the turned frame. |

## Plan view behaviour

- **Drawing.** Items draw rotated about their centre. The highlighter, the redline cloud and the warning lines follow the turned shape.
- **Selection.** A selected floor item or workstation shows a thin frame around its turned shape, plus the knob. Wall items show no knob.
- **Dragging the knob.**
  - The pointer's angle around the item's centre sets the rotation, rounded to 15° (or 1° with Shift).
  - A small readout ("32°") sits next to the knob.
  - Releasing the knob commits the turn as one undo step.
  - Escape during a drag cancels back to the starting angle.
- **Moving.** Dragging inside the item moves it, as today. Grabbing the knob never moves the item.
- **Touch.** It works the same with touch and pen through pointer events, as `useDrag` does now.

## What's left to the builder

- The names and shape of the turned-geometry helpers, and where they live (likely beside `geometry/box.ts`).
- How exactly each check finds distances to turned shapes, provided the results match the table above and today's values at 0/90/180/270.
- Whether `frame.ts` becomes a general rotation or keeps a fast path for the four right angles.
- The knob's visual details within the drafting-table look, for example a graphite stroke and a `--sheet` fill.
- How the elevation projects a turned item: the projected width along the wall, and its nearest distance to the wall.
- Performance: measure a knob drag on the busiest preset, and optimise only if it stutters.
