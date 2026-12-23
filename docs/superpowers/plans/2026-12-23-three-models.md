# 3D Models Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The 3D tab draws recognisable models instead of plain boxes: desks with their real leg style, towers, mini PCs, laptops, monitors, keyboards, mice, office chairs, sofas, a wall coat rack with coats, and doors. It also adds the new item types keyboard, mouse, sofa and wall coat rack.

**Architecture:**
- **Where the models live.** Every model is a React Three Fiber component under `src/views/three/models/`. Each is drawn in centimetres inside its item's real box: standing on y = 0, centred on x and z, with its front facing +z. That matches the approved spike at `spike/models.tsx` (untracked, in the main checkout), which is the visual reference to port from.
- **Choosing a model.** `sceneMeshes` gains a `model` field, chosen by a pure `modelFor(scene, box)`. `ThreeView` draws that model, or today's box when the field is `null`.
- **The new item types.** They go into the domain the same way existing ones did: the model type, the zod schema, the furniture library or the workstation layout, and the forms.

**Tech Stack:** React 19, TypeScript strict, three 0.187, @react-three/fiber 9, @react-three/drei 10 (already installed; `RoundedBox` and `Instances` come from drei), Vitest, oxlint.

**Spec:** none. The user chose to skip it. The decisions below come from the conversation of 2026-12-23 and the spike the user looked at.

## Global Constraints

- No new dependencies. Models are built from three/drei primitives (`boxGeometry`, `cylinderGeometry`, `sphereGeometry`, `torusGeometry`, `ExtrudeGeometry`, drei `RoundedBox`). No model files and no textures.
- Desktop Lighthouse Performance stays 100, and Accessibility stays 100. Model code is imported only from `src/views/three/**`, so it lands in the lazy `ThreeView` chunk. Nothing under `src/domain/`, `src/ui/` or `src/views/plan/` may import from `src/views/three/models/`.
- Every model stays inside its scene box (the box the checks use), with these two exceptions, both deliberate:
  - The chair's box ends at seat height, and its backrest rises above it.
  - The door leaf's detail follows the leaf's existing pose.
- A model may add decoration but never a measurement the model doesn't store. Hole patterns, key grids and vents are schematic and sized from the box.
- 1 unit = 1 cm in domain code. Models work in cm inside a group scaled by `M` (`src/views/three/space.ts`).
- Every `if` has braces. No `any`. Comments are at most 2 lines and never a changelog.
- The save format stays at the current `SCHEMA_VERSION`. Every new field is optional or has a zod `.default`, so old files and share links still load unchanged.
- Gate each commit on `npm test`, `npm run typecheck` and `npm run lint`.
- Work on branch `three-models`, cut from `master`, in the main checkout. The 2D symbols branch `plan-symbols` lives in its own worktree; don't touch `src/views/plan/`.

## Review Focus

1. **A workstation turned 90° or 15°.** Every part's model turns with it, and the chair still faces the desk (Task 4 test: `modelRotation` for the chair adds π to the part's angle).
2. **A closed laptop standing upright** (`laptopMode: 'closed-vertical'`). It gets the closed model, not an open lid floating in the air (Task 4 test).
3. **A portrait monitor, or a box at the 1 cm minimum.** Models must never build negative or zero-size geometry. Every helper clamps its sizes (Tasks 5 and 6 tests: `panelHoles` returns no holes and `keyGrid` returns no keys for tiny boxes).
4. **A failing or warning part.** Its model stays readable, but the status still shows in the 3D view, as a translucent status-coloured box over the model (Task 4 test on `statusOverlay`).
5. **An old saved file or share link** with no keyboard, mouse or `pattern` field. It loads with no keyboard and no mouse, and with solid panel legs (Tasks 2 and 3 schema tests).

---

### Task 1: Sofa and wall coat rack item types

**Files:**
- Modify: `src/domain/model.ts` (`FurnitureKind`)
- Modify: `src/domain/schema.ts` (the furniture `kind` enum)
- Modify: `src/data/furniture.ts` (`FurnitureTemplate`, `FURNITURE_LIBRARY`, `createItem`)
- Modify: `src/ui/insert/catalogue.ts` (the band for a wall item uses the template's height)
- Test: `src/data/furniture.test.ts`, `src/domain/schema.test.ts`, `src/ui/insert/catalogue.test.ts`

**Interfaces:**
- Produces: `FurnitureKind` gains `'sofa' | 'coat-rack'`. `FurnitureTemplate` gains `z?: number`, the default height of a wall item's bottom edge. `wallItemZ(t: FurnitureTemplate): number` returns `t.z ?? DEFAULT_WALL_ITEM_Z`.

- [ ] **Step 1: Write the failing tests**

```ts
// furniture.test.ts
it('has a sofa on the floor and a coat rack hung from 80 cm', () => {
  expect(templateFor('sofa')).toMatchObject({ label: 'Sofa', layer: 'floor', w: 200, d: 90, h: 85 })
  expect(templateFor('coat-rack')).toMatchObject({ label: 'Wall coat rack', layer: 'wall', w: 90, d: 30, h: 100, z: 80 })
  expect(createItem('coat-rack', { x: 0, y: 0 }, 'c', { wall: 'back', offset: 40 }).wall).toEqual({ wall: 'back', offset: 40, z: 80 })
  expect(createItem('tv', { x: 0, y: 0 }, 't', { wall: 'back', offset: 40 }).wall?.z).toBe(150)
})
// schema.test.ts
it('loads a saved sofa and coat rack', () => { /* a valid persisted state whose items are a sofa and a coat-rack parses ok */ })
// catalogue.test.ts
it('keeps a new coat rack clear of furniture at the wall between 80 and 180 cm', () => {
  // a 180 cm bookshelf at x 20 to 100 against the back wall: the coat rack goes at offset 100, not 20
})
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run src/data/furniture.test.ts src/domain/schema.test.ts src/ui/insert/catalogue.test.ts`
Expected: FAIL. The sofa and coat-rack kinds are unknown.

- [ ] **Step 3: Implement**
  - Add the two kinds to `FurnitureKind` and to the schema enum.
  - Add the two templates, with the values from the test.
  - Add `wallItemZ`. Use it in `createItem` and in `catalogue.ts`, where the band is `{ z: wallItemZ(t), h: t.h, depth: t.d }`.

- [ ] **Step 4: Run the gate**

Run: `npm test; npm run typecheck; npm run lint`
Expected: all pass.

- [ ] **Step 5: Commit** with the message `feat: sofa and wall coat rack furniture`.

### Task 2: Keyboard and mouse on the workstation

**Files:**
- Modify: `src/domain/model.ts` (`Workstation`)
- Modify: `src/domain/schema.ts` (the workstation object)
- Modify: `src/data/workstation.ts` (`defaultWorkstation`)
- Modify: `src/domain/scene/types.ts` (`WorkstationRole`)
- Modify: `src/domain/scene/workstationLayout.ts`
- Modify: `src/views/three/meshes.ts` (`TONES`)
- Modify: `src/ui/WorkstationForm.tsx`
- Modify: `src/domain/describe.ts`
- Test: `src/domain/scene/workstationLayout.test.ts`, `src/domain/schema.test.ts`, `src/domain/describe.test.ts`

**Interfaces:**
- Produces:
  - `Workstation.keyboard: { w: number; d: number; h: number } | null` and `Workstation.mouse: { w: number; d: number; h: number } | null`.
  - `WorkstationRole` gains `'keyboard' | 'mouse'`.
  - `KEYBOARD_EDGE_GAP = 10` (cm from the desk's front edge to the keyboard) and `MOUSE_GAP = 8` (cm from the keyboard's right end to the mouse), both exported from `workstationLayout.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
// workstationLayout.test.ts
it('puts the keyboard in front of the chair and the mouse to its right', () => {
  const ws = { ...defaultWorkstation('w', { x: 0, y: 0 }), keyboard: { w: 44, d: 14, h: 3 }, mouse: { w: 6, d: 11, h: 4 } }
  const parts = layoutWorkstation(ws).parts
  const kb = parts.find((p) => p.role === 'keyboard')!.box
  const mouse = parts.find((p) => p.role === 'mouse')!.box
  expect(kb).toEqual({ x: 48, y: 70 - 10 - 14, z: 74, w: 44, d: 14, h: 3 })
  expect(mouse).toEqual({ x: 48 + 44 + 8, y: 46 + (14 - 11) / 2, z: 74, w: 6, d: 11, h: 4 })
})
it('keeps a keyboard and mouse wider than the desk inside its ends', () => { /* a 40 cm desk: keyboard x >= 0 and mouse x + w <= 40 */ })
it('draws no keyboard or mouse when there are none', () => { /* keyboard: null, mouse: null: no such parts */ })
// schema.test.ts
it('loads an old workstation with no keyboard or mouse as having none', () => { /* parse a v-current file with those keys missing: both are null */ })
// describe.test.ts
it('mentions the keyboard and mouse', () => { /* the workstation sentence includes "keyboard and mouse" when both are set */ })
```

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run src/domain/scene/workstationLayout.test.ts src/domain/schema.test.ts src/domain/describe.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**
  - **Schema:** both fields are `z.object({ w: size, d: size, h: size }).nullable().default(null)`.
  - **New workstations:** `defaultWorkstation` gets `keyboard: { w: 44, d: 14, h: 3 }` and `mouse: { w: 6, d: 11, h: 4 }`.
  - **Placement:** the keyboard is centred on the chair centre (`chairCentre`, or the desk centre when there's no chair), clamped to `[0, desk.width - w]`. Its `y = desk.depth - KEYBOARD_EDGE_GAP - d` and `z = topZ`. The mouse sits `MOUSE_GAP` to the right of the keyboard, on the keyboard's centre line, clamped the same way.
  - **Weight and power:** neither gets `kg` or `watts`, since both are negligible and the load and power checks stay as they are.
  - **3D tones:** in `TONES`, `keyboard` and `mouse` map to `'computer'`.
  - **Form:** two checkboxes after "Include a chair", labelled "Include a keyboard" and "Include a mouse". Ticking one restores the default size, and unticking sets `null`.
  - **Text description:** `describe.ts` adds "keyboard and mouse", "keyboard" or "mouse" to the workstation's parts list.

- [ ] **Step 4: Run the gate.** Fix any existing test that lists `defaultWorkstation`'s parts so it includes the two new parts.

Run: `npm test; npm run typecheck; npm run lint`
Expected: all pass.

- [ ] **Step 5: Commit** with the message `feat: keyboard and mouse on a workstation`.

### Task 3: Panel legs with holes

**Files:**
- Modify: `src/domain/model.ts` (`Desk['legs']`)
- Modify: `src/domain/schema.ts`
- Modify: `src/domain/scene/types.ts` (`SceneWorkstation.desk`)
- Modify: `src/domain/scene/workstationLayout.ts`
- Modify: `src/ui/WorkstationForm.tsx`
- Test: `src/domain/scene/workstationLayout.test.ts`, `src/domain/schema.test.ts`

**Interfaces:**
- Produces: `Desk['legs'].pattern?: 'solid' | 'holes'`. `SceneWorkstation.desk.legs: { type: Desk['legs']['type']; pattern: 'solid' | 'holes' }`, where a missing pattern becomes `'solid'`.

- [ ] **Step 1: Write the failing tests**

```ts
it('carries the leg type and pattern into the scene', () => {
  const ws = defaultWorkstation('w', { x: 0, y: 0 })
  ws.desk.legs = { ...ws.desk.legs, type: 'panel', pattern: 'holes' }
  expect(layoutWorkstation(ws).desk.legs).toEqual({ type: 'panel', pattern: 'holes' })
  expect(layoutWorkstation(defaultWorkstation('v', { x: 0, y: 0 })).desk.legs).toEqual({ type: 'frame', pattern: 'solid' })
})
// schema: a saved desk with pattern 'holes' round-trips, and one with no pattern still parses
```

- [ ] **Step 2: Run them and watch them fail.** Expected: FAIL, because `desk.legs` is undefined in the scene.

- [ ] **Step 3: Implement**
  - Schema: `pattern: z.enum(['solid', 'holes']).optional()`.
  - Scene: copy the type and the pattern into the scene's desk.
  - Form: when the leg type is `panel`, show a checkbox "Holes through the panels" that sets `pattern`.

- [ ] **Step 4: Run the gate.** Expected: all pass.

- [ ] **Step 5: Commit** with the message `feat: panel desk legs can have holes through them`.

### Task 4: Choose a model per part, and draw it in the 3D view

**Files:**
- Create: `src/views/three/models/modelFor.ts`, `src/views/three/models/modelFor.test.ts`
- Create: `src/views/three/models/ItemModel.tsx` (a switch from `ModelKind` to a component; until Tasks 5 to 7, a kind with no component yet draws the plain box)
- Create: `src/views/three/models/parts.tsx` (the spike's `Box`, `Rounded` and `Cyl` primitives, taking cm)
- Modify: `src/views/three/meshes.ts` (`MeshSpec` gains `model`, `sizeCm` and `modelRotationY`)
- Modify: `src/views/three/ThreeView.tsx`
- Test: `src/views/three/meshes.test.ts`

**Interfaces:**
- Produces:
  - `type ModelKind = 'desk-top' | 'leg-frame' | 'leg-panel' | 'leg-panel-holes' | 'leg-pedestal' | 'leg-sitstand' | 'tower' | 'mini' | 'laptop-open' | 'laptop-closed' | 'monitor-panel' | 'monitor-stand' | 'chair' | 'keyboard' | 'mouse' | 'sofa' | 'coat-rack'`
  - `modelFor(scene: Scene, b: SceneBox): ModelKind | null`
  - `statusOverlay(status: CheckStatus | null): { color: string; opacity: number } | null`
  - On `MeshSpec`: `model: ModelKind | null`, `sizeCm: { w: number; d: number; h: number }` and `modelRotationY: number`.
  - `ItemModel({ kind, size }: { kind: ModelKind; size: { w: number; d: number; h: number } })`

- [ ] **Step 1: Write the failing tests**

```ts
it('picks a model from the role, the furniture kind and the desk legs', () => {
  // the demo workstation: desk-top → 'desk-top', legs → 'leg-frame', tower → 'tower', monitor panel and stand, chair
  // legs of type 'panel' with pattern 'holes' → 'leg-panel-holes'; 'sitstand' → 'leg-sitstand'; 'pedestal' → 'leg-pedestal'
  // a sofa item → 'sofa'; a coat-rack item → 'coat-rack'; a wardrobe, rug or socket → null
})
it('tells an open laptop from one closed upright', () => { /* laptop box h <= 5 → 'laptop-open'; laptopMode closed-vertical → 'laptop-closed' */ })
it('turns the chair to face the desk', () => { /* chair spec modelRotationY === rotationY + Math.PI; a monitor's equals rotationY */ })
it('marks failing and warning parts', () => {
  expect(statusOverlay('fail')).toEqual({ color: '#b3261e', opacity: 0.35 })
  expect(statusOverlay('warn')).toEqual({ color: '#c98a1a', opacity: 0.35 })
  expect(statusOverlay('pass')).toBeNull()
  expect(statusOverlay(null)).toBeNull()
})
```

- [ ] **Step 2: Run them and watch them fail.** Expected: FAIL, because the module doesn't exist.

- [ ] **Step 3: Implement**
  - **Model choice:** `modelFor` reads `b.role`, `b.kind` and, for `leg`, the workstation's `desk.legs` (found via `b.workstationId`). A laptop's box tells open from closed: an open laptop is `OPEN_LAPTOP.h` (2 cm) high, and anything taller is upright.
  - **Status colours:** move `STATUS_COLOURS` from `ThreeView.tsx` to `modelFor.ts` so both use one table.
  - **Drawing a model:** in `ThreeView`, a spec with a `model` draws a group at `position` minus half its height in y, turned by `modelRotationY`, scaled by `M`, containing `<ItemModel>`. When `statusOverlay` isn't null, add a box of the true size in the status colour, translucent, with status-coloured `Edges`.
  - **No model:** a spec without one draws exactly today's box.

- [ ] **Step 4: Run the gate.** Expected: all pass, with no visible change yet except the overlay.

- [ ] **Step 5: Commit** with the message `feat: the 3D view picks a model for each part`.

### Task 5: Desk models

**Files:**
- Create: `src/views/three/models/desk.tsx` (`DeskTop`, `FrameLeg`, `PanelLeg`, `PedestalLeg`, `SitStandLeg`), `src/views/three/models/geometry.ts`, `src/views/three/models/geometry.test.ts`
- Modify: `src/views/three/models/ItemModel.tsx`

**Interfaces:**
- Produces: `panelHoles(depth: number, height: number): { x: number; y: number; r: number }[]` (cm, in the leg's side plane: x across the depth from its centre, y up from the floor).

- [ ] **Step 1: Write the failing tests**

```ts
it('fills a panel leg with round holes kept 8 cm in from every edge', () => {
  const holes = panelHoles(60, 70)
  expect(holes.length).toBe(3 * 4)
  for (const h of holes) {
    expect(Math.abs(h.x) + h.r).toBeLessThanOrEqual(30 - 8)
    expect(h.y - h.r).toBeGreaterThanOrEqual(8)
    expect(h.y + h.r).toBeLessThanOrEqual(70 - 8)
  }
})
it('cuts no holes in a leg too small for one', () => { expect(panelHoles(15, 15)).toEqual([]) })
```

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Implement**
  - **The hole grid:** `panelHoles` uses a 12 cm pitch and radius `0.32 × min(pitch)`, as in the spike's `panelLegGeometry`, but returns `[]` when the area inside the margin is under 12 cm either way.
  - **The models:** each fills its own part's box.
    - `DeskTop`: a rounded slab, 0.6 cm radius.
    - `FrameLeg`: a front and a back post, the leg's full width, joined by a foot rail and a top rail.
    - `PanelLeg`: an `ExtrudeGeometry` slab, with holes when the kind is `leg-panel-holes`, built in `useMemo`.
    - `PedestalLeg`: a cabinet with three evenly spaced drawer fronts and bar handles.
    - `SitStandLeg`: the spike's two-stage column, with a foot running the box's depth.
  - **Colours:** `#a68a64` for the top, `#5b636c` for legs, and `#e9e6df` for panel legs.

- [ ] **Step 4: Run the gate.** Expected: all pass.

- [ ] **Step 5: Commit** with the message `feat: 3D desks with frame, panel, pedestal and sit-stand legs`.

### Task 6: Computer, monitor, keyboard and mouse models

**Files:**
- Create: `src/views/three/models/computers.tsx` (`Tower`, `MiniPc`, `Laptop`, `Keyboard`, `Mouse`), `src/views/three/models/monitor.tsx` (`MonitorPanel`, `MonitorStand`)
- Modify: `src/views/three/models/geometry.ts` and `geometry.test.ts`, `src/views/three/models/ItemModel.tsx`

**Interfaces:**
- Produces: `keyGrid(w: number, d: number, cols: number, rows: number): { x: number; z: number; w: number; d: number }[]`. The bottom row has a space bar in place of the middle keys, as in the spike's `KeyGrid`.

- [ ] **Step 1: Write the failing tests**

```ts
it('lays out keys with a space bar on the bottom row, inside the board', () => {
  const keys = keyGrid(40, 12, 15, 5)
  expect(keys.length).toBe(15 * 4 + 3 + 3 + 1)
  for (const k of keys) {
    expect(Math.abs(k.x) + k.w / 2).toBeLessThanOrEqual(20)
    expect(Math.abs(k.z) + k.d / 2).toBeLessThanOrEqual(6)
  }
})
it('lays out no keys on a board too small for them', () => { expect(keyGrid(2, 1, 15, 5)).toEqual([]) })
```

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Implement** by porting the spike's `Tower`, `MiniPc`, `Laptop`, `Keyboard`, `Mouse` and `Monitor`.
  - **Tower:** a hollow case with a glass side, and the board, graphics card and front fans inside.
  - **Laptop:** `laptop-open` hinges its lid at 110°. `laptop-closed` is a rounded slab standing upright, filling its box.
  - **Keys:** render them through drei `Instances`/`Instance`, one draw per keyboard or laptop.
  - **Monitor:** `MonitorPanel` is the bezel, screen face and back bulge, filling the panel box, so it works in portrait too. `MonitorStand` is the neck and foot plate, filling the stand box.

- [ ] **Step 4: Run the gate.** Expected: all pass.

- [ ] **Step 5: Commit** with the message `feat: 3D towers, laptops, monitors, keyboards and mice`.

### Task 7: Chair, sofa, coat rack and door models

**Files:**
- Create: `src/views/three/models/seating.tsx` (`Chair`, `Sofa`), `src/views/three/models/coatRack.tsx` (`CoatRack`, `Coat`), `src/views/three/models/doorLeaf.tsx` (`DoorLeafDetail`)
- Modify: `src/views/three/models/ItemModel.tsx`, `src/views/three/ThreeView.tsx` (`DoorLeaf` draws `DoorLeafDetail` in place of its plain box)
- Test: `src/views/three/models/geometry.test.ts`

**Interfaces:**
- Produces:
  - `CHAIR_BACK = 50`, the cm the backrest rises above the seat box.
  - `sofaSeats(innerWidth: number): number`, which returns 3 above 160 cm and 2 otherwise.

- [ ] **Step 1: Write the failing test**

```ts
it('splits a sofa into two or three seats', () => {
  expect(sofaSeats(164)).toBe(3)
  expect(sofaSeats(120)).toBe(2)
})
```

- [ ] **Step 2: Run it and watch it fail.**

- [ ] **Step 3: Implement** by porting the spike.
  - **Chair:** five-star base with casters, gas lift, the seat at the top of the box, armrests, and a curved backrest of `CHAIR_BACK` cm above it. Keep the spike's fix that puts the arc's axis one radius in front of the back.
  - **Sofa:** base, back, arms, feet, and `sofaSeats` seat and back cushions.
  - **Coat rack:** a wooden bar with 5 hooks, and 3 coats (camel `#7a5c48`, navy `#2f3e4e`, olive `#5c6650`), each with a collar, a flared body and sleeves. Leave out the spike's piece of wall, because the room's wall is there.
  - **Door leaf:** two raised panels on each face, lever handles on both sides, and two hinges, sized from `pose.width`, `pose.height` and `DOOR_THICKNESS`.

- [ ] **Step 4: Run the gate.** Expected: all pass.

- [ ] **Step 5: Commit** with the message `feat: 3D office chairs, sofas, wall coat racks and panelled doors`.

### Task 8: Check performance and the real render

**Files:** none changed, unless a check fails.

- [ ] **Step 1: Bundle.** Run `npm run build` on `master` and on the branch, and record the main `index-*.js` and `ThreeView-*.js` sizes, raw and gzip.
  - Expected: the main chunk grows by under 1 kB gzip (only the new kinds, fields and form controls).
  - Expected: `ThreeView` is still a separate chunk and is not in `index.html`'s preload list.
- [ ] **Step 2: Lighthouse.** Run desktop Lighthouse twice on `npm run preview` (port 4174). Expected: Performance 100 and Accessibility 100 on both runs.
- [ ] **Step 3: Browser check.** On the dev server, check these in the 3D tab:
  - the small office demo;
  - the L-shaped study with a workstation turned 15°;
  - a sit-stand desk, and a panel desk with holes;
  - an open laptop and a closed upright laptop;
  - a portrait monitor;
  - keyboard and mouse;
  - a sofa, a coat rack on a wall, and the door;
  - a failing part showing its overlay.

  Expected: every model sits in place, faces the right way, and turns with its item. Take a screenshot of each for the report.
- [ ] **Step 4: Report** the sizes before and after, the Lighthouse scores, the screenshots, and anything not verified.
