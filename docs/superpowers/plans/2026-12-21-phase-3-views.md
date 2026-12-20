# Desk Planner — Phase 3: Wall elevations, 3D view, camera presets, door animation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two more ways to see the room, both rendered only from the `Scene`. The first is a wall elevation for each wall, as SVG. The second is a lazy-loaded 3D view with orbit/zoom/touch controls, four camera presets, doors that swing to their computed maximum angle, and dimension labels.

**Architecture:**
- **Elevations.** A pure `elevationOf(scene, wall)` projects openings and the boxes within 60 cm of a wall onto that wall's plane, in viewer coordinates: `u` runs left to right seen from inside the room, `z` runs up. An SVG `ElevationView` draws the result.
- **3D, pure parts.** Every computed part of the 3D view lives in pure TS modules under `src/views/three/` that never import `three`: meshes, wall planes, cameras, door pose, labels and animation steps. These are unit-tested.
- **3D, rendering.** The single file that imports `three`, `@react-three/fiber` and `@react-three/drei` is `ThreeView.tsx`, loaded with `React.lazy`. A small `ThreeTab` in the main bundle owns WebGL detection, an error boundary and the preset buttons.
- **Tabs.** The sheet gets ARIA tabs: Plan, Wall elevations, 3D.

**Tech Stack:** As phase 2, plus `three@^0.187`, `@react-three/fiber@^9.8` (its peer range is `react >=19 <19.4`; we have 19.3.1), `@react-three/drei@^10.7`, and `@types/three@^0.187` as a dev dependency. These are the spec's own choices (§14). They are the only new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-desk-planner-design.md` (§4 anti-goals, §5 constraints, §8.3, §14 views, §15 architecture, §17 phase 3)

## Global Constraints

- Everything in the earlier phases' Global Constraints and `CLAUDE.md` still holds: cm in the domain, the coordinate conventions, clockwise wall offsets, braces on every `if`, no `any`, a pure domain, and comments of 2 lines or fewer.
- Views read only the `Scene` (plus `CheckResult[]` for highlights); none reads `Layout` (§8.3).
- No external requests at runtime (§5). In particular, do not use drei's `Text`/`Text3D` (troika fetches fonts from a CDN), `Environment`/`Sky`/`useGLTF` with remote URLs, or any CDN asset. Labels use drei `Html`.
- The 3D view is lazy: `three`, `@react-three/fiber` and `@react-three/drei` must not end up in the entry chunk (§14). The pure modules in `src/views/three/*.ts` must not import them either.
- If WebGL is unavailable or the 3D view throws, the 3D tab says so in plain words, without raw error text, and the plan and elevations keep working (§14).
- Under `prefers-reduced-motion: reduce`, doors jump to their angle with no animation (§5, §14).
- Status is never shown by colour alone (§4). A highlight in the elevation or 3D view supplements the text check list; it is not the only signal.
- No horizontal scroll at 360 px. Lighthouse Accessibility stays at 100 (`CLAUDE.md`).
- Units: elevation dimensions and 3D labels go through `formatLength`, so inches work.

## Review Focus

1. **Mirroring.** A workstation or item rotated against the right or left wall must appear on that wall's elevation at the correct `u`, with left and right as seen from inside, and the 3D scene must not be a mirror image of the plan. → Task 1 test (right/left walls at 90°/270°), Task 3 axis-handedness test.
2. **Door hinge side and swing.** A door hinged at either end, or swinging out, gets its hinge marker on the correct side in the elevation. In 3D, an outward leaf ends up outside the room. → Task 1 and Task 3 tests.
3. **Empty room.** No items, no workstation and no openings: the elevation shows only the wall, nothing throws, and the chair preset is simply unavailable. → Task 1 and Task 3 tests.
4. **Draw order in the elevation.** Seen from inside, an item standing in front of a wall item (a wardrobe in front of a picture) covers it, not the reverse. → Task 1 test.
5. **No WebGL / failed 3D.** The message shows, the raw error is not shown, and the entry chunk contains no three.js. → Task 4 tests and build check.

---

### Task 1: Elevation geometry and description

**Files:**
- Create: `src/domain/elevation.ts`, `src/domain/elevation.test.ts`
- Modify: `src/domain/describe.ts`, `src/domain/describe.test.ts`

**Interfaces:**
- Produces in `elevation.ts`:
  - `ELEVATION_DEPTH = 60`: how far from the wall a box can be and still appear (§14, "~60 cm").
  - `interface ElevationRect { u: number; z: number; w: number; h: number }`
  - `interface ElevationFace extends ElevationRect { id; sourceId; role: SceneRole; label; distance: number; front: number }`. Here `distance` is the gap between the box and the wall, and `front` is the far side's distance from the wall.
  - `interface ElevationOpening extends ElevationRect { id; kind: 'door' | 'window' | 'passage'; hinge: 'left' | 'right' | null }`
  - `interface Elevation { wall: Wall; length: number; height: number; openings: ElevationOpening[]; faces: ElevationFace[] }`
  - `elevationOf(scene: Scene, wall: Wall): Elevation`
  - `wallPanels(e: Pick<Elevation, 'length' | 'height' | 'openings'>): ElevationRect[]`
- Produces in `describe.ts`: `describeElevation(scene: Scene, wall: Wall, units: Units): string`

**Projection rules:**
- Use `wallFrame(room, wall)`. Then `u = dot(p − start, dir)`, so `u` runs left to right as seen from inside (the clockwise wall offsets already give that).
- A box's `u`/`w` is the min and span of its corners' `u`.
- `distance` per wall: back `y`; right `width − (x + w)`; front `depth − (y + d)`; left `x`. Add the box's extent along `inward` to get `front`.
- Faces include every box except `role: 'rug'` with `distance ≤ ELEVATION_DEPTH`. A `wall-feature` appears only on its own `feature.wall`.
- Sort faces by `front` ascending. The viewer stands in the room, so the face nearest the wall is drawn first and the faces further out cover it.
- Doors use `hinge` and `hinge + closedDir·width`. `hinge` is `'left'` when the hinge's `u` is the smaller one. Windows run from `from`/`to` at `z = sill`. Passages and doors sit at `z = 0`.
- `wallPanels` returns the wall rectangle minus the openings: vertical strips between openings, plus a panel above each opening and below each window. Openings are sorted by `u` and clipped so they don't overlap. Zero-size panels are dropped.

- [ ] **Step 1: Write the failing tests** in `elevation.test.ts`:
  - `describes the demo after's back wall`: `length` 274 and `height` 250. There is a `desk-top` face with `u` 119 and `w` 155, and two `monitor-panel` faces.
  - `puts the demo after's door on the left wall, hinged on the right seen from inside`: `{ kind: 'door', u: 202, w: 98, z: 0, hinge: 'right' }`.
  - `shows a workstation rotated 90° on the right wall's elevation, and at 270° on the left`. A desk of width 140 placed against the right wall with `placement.y = 50` gives `u` 50 and `w` 140 on `'right'`. The same desk against the left wall at 270° and `y = 50` gives `u = depth − 190` on `'left'`.
  - `includes a box 60 cm from the wall and leaves out one at 61`.
  - `draws a wardrobe 30 cm out after a picture on the wall`: the picture's index is smaller than the wardrobe's.
  - `shows a socket only on its own wall`.
  - `has no faces or openings in an empty room` (blank layout; nothing throws, for all four walls).
  - `wallPanels`:
    - A 300 × 250 wall with one window (`u` 100, `w` 100, sill 90, height 120) gives exactly `[{u:0,z:0,w:100,h:250},{u:200,z:0,w:100,h:250},{u:100,z:0,w:100,h:90},{u:100,z:210,w:100,h:40}]` (order-free comparison).
    - A full-height door produces no panel above it.
    - Two overlapping openings produce no negative or overlapping panels.
  - `describeElevation` in `describe.test.ts`: a blank room plus one window, one wardrobe against the back wall, and units `cm` gives exactly `Back wall elevation: 300 by 250 cm. Window 100 cm wide, sill at 90 cm. In front of the wall: Wardrobe, 0 to 200 cm high.` For `in`, the same lengths are given in inches.
- [ ] **Step 2:** Run `npx vitest run src/domain/elevation.test.ts src/domain/describe.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `elevation.ts` and `describeElevation` as above. The description uses the wall names from `doorLabel`'s wording, lists openings in `u` order, then lists faces deduplicated by `sourceId` in draw order. With no faces it says `Nothing stands within 60 cm of the wall.`
- [ ] **Step 4:** Run the same command. Expected: PASS. Then run `npm test`, `npm run typecheck` and `npm run lint`, all green.
- [ ] **Step 5: Commit** `feat: project each wall's openings and nearby items into an elevation`

### Task 2: View tabs and the elevation view

**Files:**
- Create: `src/ui/ViewTabs.tsx`, `src/views/elevation/ElevationView.tsx`, `src/views/elevation/ElevationView.css`, `src/views/elevation/ElevationView.test.tsx`, `src/views/status.ts`
- Modify: `src/App.tsx`, `src/ui/TitleBlock.tsx`, `src/views/plan/PlanView.tsx` (import `worstStatusById` from `status.ts`), `src/ui/a11y.test.tsx`, `src/ui/app.css`

**Interfaces:**
- `status.ts`: `worstStatusById(checks: CheckResult[]): Map<string, CheckStatus>`, moved from `PlanView.tsx` unchanged.
- `ViewTabs({ view, onChange }: { view: SheetView; onChange: (v: SheetView) => void })` with `type SheetView = 'plan' | 'elevation' | '3d'`. It follows the ARIA tabs pattern: a `role="tablist"` labelled "Drawing", tab labels `Plan` and `Wall elevations` (Task 4 adds `3D`, so no tab ever opens onto placeholder text), `aria-selected`/`aria-controls`, roving `tabIndex`, and ArrowLeft/ArrowRight/Home/End with automatic activation.
- `ElevationView({ scene, checks, wall, onWall, units }: { …; wall: Wall; onWall: (w: Wall) => void; units: Units })` contains:
  - A radio group legend `Looking at` with `Back wall`, `Right wall`, `Front wall` and `Left wall`.
  - One SVG, `role="img"`, with `<title>` `<Wall> wall elevation, <length> by <height>` and `<desc>` = `describeElevation`.
- `TitleBlock` takes a new prop `drawing: string` and renders `{layout.name}, {drawing}`. App passes `plan view` or `<wall> wall elevation` (Task 4 adds `3D view`).
- `App` keeps `view` and `wall` in `useState`; they are view state, not layout. Only the active tab panel renders.

**Drawing rules (SVG units are cm, with svg `y = height − z`):**
- Wall panels are drawn filled and openings as outlines. A door gets the standard elevation swing mark: two dashed lines from the corners on the non-hinge side, meeting at mid-height on the hinge side. A window gets its sill line.
- Faces are drawn in `faces` order with a class per role (`.el-desk-top`, `.el-monitor-panel`, …). A face whose `sourceId` has a warn/fail status also gets `.flagged-warn`/`.flagged-fail`, as in the plan. Faces at least 30 cm wide carry their label as text.
- Dimensions: the wall length below, the ceiling height at the left, and each window's sill height. All go through `formatLength`.

- [ ] **Step 1: Write the failing tests:**
  - `ElevationView.test.tsx`:
    - `titles the drawing by wall and size`.
    - `marks the door's hinge on the right for the demo after's left wall`: the swing lines meet at the opening's right edge.
    - `flags a face whose item fails a check`.
    - `switches wall from the radio group` (calls `onWall('right')`).
  - `a11y.test.tsx`:
    - `switches drawing with the arrow keys`: from Plan, ArrowRight selects `Wall elevations` and shows the elevation SVG; Home goes back to `Plan`.
    - The title block reads `…, back wall elevation`.
    - The axe run stays clean with the elevation tab open.
- [ ] **Step 2:** Run `npx vitest run src/views/elevation src/ui/a11y.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement the components, then move `worstStatusById`.
- [ ] **Step 4:** Run the same command. Expected: PASS. Run the full suite, typecheck and lint, all green.
- [ ] **Step 5:** Browser check (`desk-planner-dev`). Add a workstation and a window, then open each wall. Faces must sit where the plan says, and nothing scrolls sideways at 360 px. Take a screenshot.
- [ ] **Step 6: Commit** `feat: add wall elevations behind drawing tabs`

### Task 3: Pure 3D modules (no three.js)

**Files:**
- Create: `src/views/three/space.ts`, `meshes.ts`, `cameras.ts`, `door.ts`, `labels.ts`, `env.ts`, and one `*.test.ts` per module (except `space.ts`, tested in `meshes.test.ts`).

**Interfaces:**
- `space.ts`:
  - `M = 0.01`: one three.js unit is 1 m.
  - `toThree(p: { x; y; z }): [number, number, number]` returns `[x·M, z·M, y·M]`. Domain (x, y, z-up) is left-handed and three.js is right-handed with Y up, so this swap is a proper rotation, not a mirror. A test pins that.
- `meshes.ts`:
  - `interface MeshSpec { id; sourceId; tone: 'furniture' | 'rug' | 'wall-item' | 'feature' | 'desk' | 'leg' | 'computer' | 'screen' | 'stand' | 'chair'; position: [n,n,n] /* centre */; size: [n,n,n]; status: CheckStatus | null }`
  - `sceneMeshes(scene: Scene, checks: CheckResult[]): MeshSpec[]`: one per `SceneBox`.
  - `interface PlaneSpec { id; position; size: [w, h]; rotationY }`
  - `wallPlanes(scene: Scene): PlaneSpec[]`: `wallPanels(elevationOf(scene, w))` for each wall, as inward-facing planes. Their back faces are culled, so outside cameras see through the near walls.
  - `floorPlane(scene)`
- `cameras.ts`:
  - `type CameraPreset = 'isometric' | 'top' | 'front' | 'chair'`
  - `cameraFor(scene: Scene, preset: CameraPreset): { position: [n,n,n]; target: [n,n,n] } | null`
  - The target is the room centre at half the ceiling height. Isometric sits at `(1.6w, 2.2h, 1.6d)`. Top sits above the centre at `1.8·max(w, d)`, offset by 1 cm in z so `lookAt` is defined. Front sits at `(w/2, 160, d + 0.9·max(w, d))`.
  - Chair uses the first workstation with a chair. The eye is at local `(chair centre x, desk.depth + person.eyeBeyondDeskEdge, seatedEyeHeight(person))`. The target is local `(chair centre x, 0, eye − 15)`. Both go through `workstationToRoom` on zero-size boxes. It returns `null` when there is no chair.
- `door.ts`:
  - `doorLeafPose(door: SceneDoor, angleDeg: number): { hinge: [n,n,n]; rotationY: number; width; height }`. The leaf is modelled along local +X from the hinge, with `rotationY = atan2(−dy, dx)` for the leaf direction `(dx, dy) = unit(leafEnd − hinge)`. An outward door uses the mirrored `openDir`, so the leaf lies outside the room.
  - `stepAngle(current: number, target: number, dtS: number, reduced: boolean): number`. It moves at most `DOOR_SPEED_DEG_S = 120` per second, never overshoots, and returns `target` when `reduced` is true.
- `labels.ts`: `dimensionLabels(scene: Scene, units: Units): { id; text; position }[]`. It labels the room width (above the back wall's top edge), the depth (above the left wall), the ceiling height (back-left corner, mid-height) and each workstation's desk width (above its front edge).
- `env.ts`:
  - `canUseWebGL(doc: Document = document): boolean`: try `webgl2`, then `webgl`, catching errors → `false`.
  - `prefersReducedMotion(win: Window = window): boolean`: guarded `matchMedia`.

- [ ] **Step 1: Write the failing tests:**
  - `meshes.test.ts`:
    - `maps the plan without mirroring`: the cross product of `toThree` east and `toThree` up equals `toThree` south.
    - `turns a box into a centred mesh in metres`.
    - `gives each wall an inward-facing plane`: `[sin r, cos r]` matches the wall's `inward` in (x, y) for all four walls.
    - `cuts the window out of the wall planes`.
    - `tints a failing item`.
  - `cameras.test.ts`:
    - `puts the chair camera at seated eye height in front of the desk` (demo after: y = 125.3·M, and domain y > desk depth).
    - `mirrors the chair camera for a desk turned 180°`.
    - `has no chair camera without a chair`.
    - `places every outside preset outside the room`.
  - `door.test.ts`:
    - `lays the leaf along the wall when closed and along openDir at 90°`.
    - `puts an outward leaf outside the room`.
    - `steps toward the target without overshooting`.
    - `jumps straight to the target under reduced motion`.
  - `labels.test.ts`: `labels the room and the desk in the chosen units` (inches give `108″`, for example).
  - `env.test.ts`: `reports no WebGL in jsdom`, and `reports reduced motion from matchMedia` (pass a fake window object, not a mock library).
- [ ] **Step 2:** Run `npx vitest run src/views/three`. Expected: FAIL.
- [ ] **Step 3:** Implement the modules. `grep -rE "from '(three|@react-three)" src/views/three/*.ts` must print nothing.
- [ ] **Step 4:** Run the same command. Expected: PASS. Run the full suite, typecheck and lint, all green.
- [ ] **Step 5: Commit** `feat: compute 3D meshes, cameras, door poses and labels from the scene`

### Task 4: The lazy 3D view

**Files:**
- Modify: `package.json`, `package-lock.json`, `src/App.tsx`, `src/ui/ViewTabs.tsx` (add the `3D` tab; `End` reaches it), `src/ui/app.css`, `src/ui/a11y.test.tsx`
- Create: `src/views/three/ThreeView.tsx` (the only file that imports three/R3F/drei), `src/views/three/ThreeTab.tsx`, `src/views/three/ThreeTab.test.tsx`, `src/views/three/ErrorBoundary.tsx`

**Interfaces:**
- `ThreeTab({ scene, checks, units, description }: { …; description: string })`:
  - A `Camera` group of toggle buttons (`aria-pressed`): `Isometric`, `Top`, `Front` and `From the chair`. The last is left out when `cameraFor(scene, 'chair')` is `null`, and the note `Add a workstation with a chair to see the view from the chair.` takes its place.
  - The drawing is a `figure` with an `aria-label` of `3D view of the room` and a visually hidden description (the plan's `describeLayout` text).
  - Without WebGL it shows: `The 3D view needs WebGL, which this browser has turned off or doesn't support. The plan and wall elevations still work.`
  - Inside an `ErrorBoundary`, it shows `Suspense` with the fallback `Loading the 3D view…` around `lazy(() => import('./ThreeView'))`.
- `ErrorBoundary({ fallback, children })`: a class component. It renders `fallback` on any error, including a failed chunk load, and never the error text. `ThreeTab`'s fallback is `The 3D view couldn't start. The plan and wall elevations still work.`
- `ThreeView` (default export) `({ scene, checks, units, preset })` contains:
  - A `Canvas` with `dpr={[1, 2]}`, ambient plus directional light, and no environment maps.
  - Mesh boxes coloured by `tone`, with `status` tinted warn/fail.
  - Wall planes using `side: FrontSide`, and the floor.
  - drei `OrbitControls` with `makeDefault`.
  - A `CameraRig` that moves the camera to `cameraFor(...)` when the preset changes.
  - `DoorLeaf` per door: `useFrame` calls `stepAngle` toward `sweepSceneDoor(scene, door).maxAngle`, with `reduced` from `prefersReducedMotion()`.
  - drei `Html` labels from `dimensionLabels`.

- [ ] **Step 1:** Run `npm install three@^0.187 @react-three/fiber@^9.8 @react-three/drei@^10.7` and `npm install -D @types/three@^0.187`. Expected: no peer-dependency errors. Record the resolved versions in the ledger.
- [ ] **Step 2: Write the failing tests:**
  - `ThreeTab.test.tsx`:
    - `explains that 3D needs WebGL when it is missing` (jsdom has none).
    - `hides the chair camera without a chair, and says why`.
    - `offers the chair camera for the demo after` (render the buttons only: pass `webgl={false}`, so the buttons still show above the message).
  - `ErrorBoundary`: `shows the fallback, not the error text, when a child throws`.
  - `a11y.test.tsx`: the 3D tab's fallback passes axe.
- [ ] **Step 3:** Run `npx vitest run src/views/three src/ui/a11y.test.tsx`. Expected: FAIL.
- [ ] **Step 4:** Implement `ErrorBoundary`, `ThreeTab` (with an optional `webgl` prop that defaults to `canUseWebGL()`) and `ThreeView`. Wire `ThreeTab` into the `3d` tab panel.
- [ ] **Step 5:** Run the same command. Expected: PASS. Run the full suite, typecheck and lint, all green.
- [ ] **Step 6:** Run `npm run build`. Expected: a separate `ThreeView-*.js` chunk. `grep -l "WebGLRenderer" dist/assets/*.js` must list only that chunk, never `index-*.js`. `grep -rE "Text3D|<Text|Environment|useGLTF|cdn\." src/views/three` must print nothing.
- [ ] **Step 7:** Browser check (`desk-planner-preview`).
  - On first load of the plan, the network panel shows no ThreeView chunk.
  - Opening 3D loads it. Every request is same-origin.
  - Orbit, zoom and each preset work. The door swings to its angle (demo before: about 82°).
  - With reduced motion emulated, the door appears already at its angle.
  - Take a screenshot.
- [ ] **Step 8: Commit** `feat: add the lazy 3D view with camera presets and door animation`

### Task 5: Verification

- [ ] **Step 1:** Run `npm test && npm run typecheck && npm run lint`. Expected: all green.
- [ ] **Step 2:** Browser check (`desk-planner-dev`).
  - Build demo after through the UI.
  - Its left-wall elevation shows the door hinged on the right. Its back-wall elevation shows the desk at 119 with two monitors on the arm.
  - In 3D, the chair view looks at the monitor seam.
  - Rotate the workstation 90°: the elevation it shows up on changes accordingly.
  - Switch to inches, and check 360 px wide for each tab.
  - Take screenshots for the checkpoint.
- [ ] **Step 3:** Run `npm run build`, then Lighthouse mobile on `desk-planner-preview` with the plan tab open. Expected: Accessibility 100, Best Practices ≥ 95, SEO ≥ 95. Record a performance trace. Note the entry chunk size against phase 2's 302 kB (gzip 92.5 kB); it should barely change.
- [ ] **Step 4:** Commit any fixes, and ledger the results.
