# Desk Planner — Phase 2: Workstation, monitors, ergonomics, load and power

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a parametric workstation (rectangular or L desk, legs, monitors from a sourced catalogue, computers, under-desk units, chair) whose internals the model lays out, drawn in the plan and edited from the panel, with live checks for legroom, under-desk height, monitor fit, viewing distance, screen height, chair pull-out, load/sag, power and clearance zones.

**Architecture:** The workstation is laid out in its own local frame (x along the desk from its left end seen from the chair, y from the back edge toward the user, z up) by a pure `layoutWorkstation`, then transformed into room boxes by `resolveScene`. The `Scene` gains `workstations: SceneWorkstation[]` carrying the local parts and derived facts, so workstation checks stay simple and still read only the `Scene`. Person and power settings join `EditorState`.

**Tech Stack:** As phase 1 (Vite, React 19, TypeScript strict, Vitest, oxlint, axe-core). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-desk-planner-design.md` (§8.2 Workstation, §8.3 layout rules, §9 checks table, §12 catalogue, §13 preset tests)

## Global Constraints

- Everything in phase 1's Global Constraints and `CLAUDE.md` still holds (cm in the domain, coordinates, clockwise wall offsets, braces on every `if`, no `any`, pure domain, comments ≤ 2 lines).
- Every new threshold goes in `src/domain/checks/thresholds.ts`, named, with its rationale; rules of thumb say so in the comment and in the check's `threshold` text (§9).
- Load/sag is labelled "rule of thumb, not engineering" in its threshold text (§9).
- Every catalogue entry has `source` (manufacturer spec URL) and `checked` (date). Figures that can't be verified from the manufacturer are left out, never estimated (§12).
- Seated eye height uses a published anthropometric ratio, cited in a code comment, and can be overridden (§9).
- No brands in check messages except the monitor's own catalogue label.

## Review Focus

1. **Rotated workstation.** A workstation at rotation 90/180/270 must give the same legroom, overhang and viewing distance as at 0, and its room boxes must sit inside the same footprint. → Task 3 test.
2. **Empty workstation.** No monitors, no computers, no chair: no check throws; monitor, viewing and screen-height checks are absent rather than reporting 0. → Task 5 and Task 6 tests.
3. **Too much under the desk.** Towers and drawers wider than the space between the legs must give legroom fail with value 0 (never negative), and the parts must not be placed outside the desk. → Task 3 and Task 5 tests.
4. **Sit-stand desk.** Height as a range uses the minimum for knee and under-desk clearance and the range for screen height reachability. → Task 5 and Task 6 tests.
5. **Custom monitor with no stand data.** A custom monitor on `stand` without stand figures must fall back to a stated default and say so, not produce NaN. → Task 3 test.

---

### Task 1: Workstation model, defaults and reducer actions

**Files:**
- Modify: `src/domain/model.ts`, `src/state/actions.ts`, `src/state/reducer.ts`, `src/state/reducer.test.ts`
- Create: `src/data/workstation.ts` (defaults)

**Interfaces:**
- Produces (in `model.ts`), following spec §8.2 with these phase-2 decisions:
  - `Layout.workstations: Workstation[]` (`blankLayout()` returns `[]`).
  - `Workstation { id; label; placement: { x; y; rotation: Rotation }; desk: Desk; monitors: Monitor[]; monitorGroup: { centreOffset; setback }; computers: Computer[]; underDesk: UnderDeskUnit[]; chair: { w; d; seatHeight } | null }`. `placement.x/y` is the top-left of the rotated footprint, the same meaning as a furniture item. Rotation 0 = back edge against the back wall, the user facing −y.
  - `Desk { shape: 'rect' | 'L'; width; depth; thickness; height: number | { min; max }; material: 'chipboard' | 'plywood' | 'steel-frame'; wing?: { side: 'left' | 'right'; length; depth }; legs: { type: 'frame' | 'panel' | 'pedestal' | 'sitstand'; width; depth; insetFromEnds; offsetFromBack } }`.
  - `Monitor { id; catalogueId?: string; custom?: MonitorSpec; mount: 'stand' | 'arm'; orientation: 'landscape' | 'portrait' }`; `MonitorSpec` as spec §8.2 plus `typicalWatts: number`.
  - `Computer { id; kind: 'tower' | 'mini' | 'laptop'; label; w; d; h; place: 'under-left' | 'under-right' | 'desk-left' | 'desk-right'; laptopMode?: 'open' | 'closed-vertical'; watts?: number }` (floor places are phase 4 with cables).
  - `UnderDeskUnit { id; label; w; d; h; side: 'left' | 'right' }`.
  - `Person { stature: number; seatHeight: number; eyeHeightOverride: number | null; eyeBeyondDeskEdge: number }`; `PowerSettings { preset: '230v-16a' | '120v-15a' | 'custom'; ratingW: number }`.
- Produces (in `data/workstation.ts`): `defaultWorkstation(id: string, at: Vec2): Workstation` (desk 140 × 70 × 2.5, height 74, chipboard, frame legs 6 × 60 inset 5 from ends, offsetFromBack 5; no monitors, no computers; chair 50 × 50 seat 45), `defaultPerson(): Person` (175, 45, null, 10), `POWER_PRESETS` (`230v-16a` 3680 W, `120v-15a` 1800 W).
- Produces (actions): `addWorkstation { at }`, `moveWorkstation { id, x, y }`, `rotateWorkstation { id }`, `updateWorkstation { id, patch }` (desk/monitorGroup/chair/label), `removeWorkstation`, `addMonitor { workstationId, monitor }`, `updateMonitor`, `removeMonitor`, `addComputer`, `updateComputer`, `removeComputer`, `addUnderDesk`, `updateUnderDesk`, `removeUnderDesk`, `updatePerson { patch }`, `setPower { patch }`. `EditorState` gains `person` and `power`.

- [ ] **Step 1: Write the failing tests** in `reducer.test.ts`:
  - adds a workstation, selects it, and `rotateWorkstation` keeps the footprint centre: 140 × 70 at (0, 0) → rotation 90 at (35, −35), no clamping (same as rotating an item).
  - `updateWorkstation` clamps desk width/depth/thickness and leg sizes to ≥ 1, and a height range with `min > max` is swapped.
  - at most 4 monitors and 4 computers: a 5th `addMonitor` is ignored.
  - `setPower { preset: '120v-15a' }` sets `ratingW` 1800; `{ preset: 'custom', ratingW: 2500 }` keeps 2500.
- [ ] **Step 2:** `npm test -- src/state/reducer.test.ts` → FAIL (unknown action types).
- [ ] **Step 3:** Implement the types, defaults and reducer cases. Existing `fitOpenings` is unchanged.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat: add workstation model, defaults and actions`.

### Task 2: Monitor catalogue

**Files:**
- Create: `src/data/monitors.json`, `src/data/monitors.ts` (typed loader `MONITORS: CatalogueMonitor[]`, `monitorById(id)`), `src/data/monitors.test.ts`

**Interfaces:**
- Produces: `CatalogueMonitor = MonitorSpec & { id: string; brand: string; model: string; source: string; checked: string }`; `monitorById(id: string): CatalogueMonitor | undefined`; `resolveMonitorSpec(m: Monitor): MonitorSpec | null` (catalogue entry or `custom`).

- [ ] **Step 1: Write the failing test** `monitors.test.ts`: at least 12 entries; ids unique; every entry has an `https://` `source` on the manufacturer's own domain (dell.com, lg.com, samsung.com, benq.com, asus.com, aoc.com) and an ISO `checked` date; plausible ranges (diagonal 21–49″, width 45–125 cm, panel height 25–60, weight 2–15 kg, stand `minTop < maxTop`, base fits within 15–40 × 15–35, typicalWatts 10–120, refresh 50–360); `U2724D` is present.
- [ ] **Step 2:** `npm test -- src/data/monitors.test.ts` → FAIL.
- [ ] **Step 3:** Research and fill the catalogue from manufacturer spec pages (fetch each page; record the URL and today's date). Candidates, in this order, until ≥ 12 verify and ideally 15–25: Dell U2724D, U2723QE, P2425H, S2725DS; LG 27UP850N, 27GP850, 32UN880 (arm); Samsung S27A600, Odyssey G5 27″; BenQ PD2705U, GW2790; ASUS ProArt PA278CV, VG27AQ; AOC 24G2, Q27P2. Stand `minTop`/`maxTop` = top of the panel at the stand's lowest/highest setting; if the manufacturer only gives overall height with stand and height adjustment, compute `maxTop = minTop + adjustment` and note "derived" in the entry's `note` field. Leave out any model missing width, panel height, weight or stand figures.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add sourced monitor catalogue`.

### Task 3: Workstation layout and scene

**Files:**
- Create: `src/domain/scene/workstationLayout.ts`, `src/domain/scene/workstationLayout.test.ts`, `src/domain/scene/frame.ts`, `src/domain/scene/frame.test.ts`
- Modify: `src/domain/scene/types.ts`, `src/domain/scene/resolveScene.ts`, `src/domain/checks/testLayouts.ts`

**Interfaces:**
- Produces (`types.ts`): `SceneRole` adds `'desk-top' | 'leg' | 'tower' | 'mini' | 'laptop' | 'monitor-panel' | 'monitor-stand' | 'chair' | 'under-desk'`; `SceneBox.workstationId?: string`.
  `SceneWorkstation { id; label; footprint: Box2 (room); rotation: Rotation; desk: { width; depth; thickness; topZ; minTopZ; maxTopZ; material; shape }; parts: LocalPart[]; supports: number[] (local x of each leg's centre along the main top); monitors: SceneMonitor[]; chair: Box3 | null (local) }`,
  `LocalPart { id; sourceId; role; label; box: Box3 (local); watts?: number; kg?: number }`,
  `SceneMonitor { id; label; diagonalIn; panel: Box3 (local, y = screen plane); mount; stand: { minTop; maxTop } | null; standAssumed: boolean; kg; watts }`. `Scene.workstations: SceneWorkstation[]`.
- Produces (`frame.ts`): `localToRoom(box: Box3, size: { w: number; d: number }, placement: Workstation['placement']): Box3` — rotates the local footprint (size = local desk bounding size) by `rotation` and offsets it to `placement`.
- Produces (`workstationLayout.ts`): `layoutWorkstation(ws: Workstation): Omit<SceneWorkstation, 'footprint'>`, constants `TOWER_GAP_FROM_LEG = 2`, `TOWER_GAP = 2`, `CABLE_GAP_FROM_BACK = 10`, `DEFAULT_STAND = { baseW: 25, baseD: 20, minTop: 40, maxTop: 52, weight: 2 }` (custom monitor without stand data; sets `standAssumed`).

Layout rules (spec §8.3): legs at the ends inset by `insetFromEnds`, centred in depth at `offsetFromBack + legs.depth / 2`; towers, minis and under-desk units packed from the chosen side's leg inward with the gaps above, `CABLE_GAP_FROM_BACK` from the back edge, and clipped never to pass the desk's opposite leg (a part that doesn't fit is placed after the last one and flagged by the legroom check, not moved outside); monitors in a row, sides touching, centred on `width / 2 + centreOffset`, screen plane at `stand.baseD` (stand) or `setback` (arm), panel bottom at `topZ + (minTop − panelHeight)` for a stand at its lowest; portrait swaps width and panel height; laptop open = 33 × 23 × 2 on the desk at the chosen side, closed-vertical = its own `d` × `h` footprint 3 cm deep stood on its edge; chair centred on the group seam (even) or middle monitor (odd), else the desk centre, its back edge 5 cm in front of the desk front edge. L desk: the wing is a second top attached at the chosen end, running toward the user (local +y) with its own leg at the far corner; parts never go under the wing.

- [ ] **Step 1: Write the failing tests**:
  - `frame.test.ts`: a 10 × 5 local box at (0, 0) in a 140 × 70 desk at placement (100, 0, 0) → (100, 0, 10, 5); rotation 90 maps the desk's back-left corner to the footprint's top-right; rotation 180 maps local (0, 0) to the footprint's bottom-right; the four rotations of a full-desk box give the full footprint.
  - `workstationLayout.test.ts`: demo "after" (desk 155 × 80, frame legs 6 wide inset 10, two towers 22 × 47 × 48 under-right) → leg centres at local x 13 and 142; towers at x 115–137 and 91–113, both y = 10 (so 91 − 16 = 75 cm free); demo "before" monitors 24″ (55) + 27″ (61) with `centreOffset −19.5` → group from x −9 to 107; a custom stand-mounted monitor without stand data uses `DEFAULT_STAND` and `standAssumed: true`; three 50 cm towers under a 140 desk are all inside x ∈ [0, 140].
  - Add `withWorkstation(layout, ws)` and `demoBeforeWs()` / `demoAfterWs()` to `testLayouts.ts` (before: desk 137 × 60 h 74 at (137, 0), frame legs 16 wide per §13, two monitors as above, one tower on the desk right; after: desk 155 × 80 at (119, 0), legs 6 × 70 inset 10 offsetFromBack 5, 2 × U2724D on an arm with setback 15, two towers under-right, laptop closed-vertical desk-right). The standalone desk/drawer furniture items in `demoBefore`/`demoAfter` stay for phase 1 tests.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `frame.ts`, `layoutWorkstation`, and in `resolveScene` push each part as a room `SceneBox` (`sourceId` = workstation id, `workstationId` set, label "Desk", "Tower 1", the monitor's label, …) plus the `SceneWorkstation`.
- [ ] **Step 4:** Rotated-workstation test: the same workstation at rotations 0/90/180/270 has identical `parts` and its room boxes all lie inside its `footprint`. `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: lay out workstation parts and add them to the scene`.

### Task 4: Workstation in the plan view

**Files:**
- Modify: `src/views/plan/PlanView.tsx`, `src/views/plan/PlanView.css`, `src/views/plan/dimensions.ts`, `src/views/plan/dimensions.test.ts`, `src/views/plan/useDrag.ts`, `src/domain/describe.ts`, `src/domain/describe.test.ts`

**Interfaces:**
- Consumes: `Scene.workstations`, `SceneBox.workstationId`.
- Produces: `dimensionLines` adds, for a selected workstation, desk width and depth, the gap to each wall, and the legroom span (local x between the obstacles either side of the chair, transformed to room).

- [ ] **Step 1: Write the failing tests**: `dimensions.test.ts` — selecting demo-after's workstation gives lines labelled 155, 80 and 119 (left wall gap); `describe.test.ts` — demo-after reads "Workstation: desk 155 by 80 cm, against the back wall, 119 cm from the left wall; 2 monitors, 2 computers under the right end."
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Draw each workstation as one `<g role="button" tabIndex=0>` labelled like the item buttons: desk top outline, legs filled, towers and units hatched, monitor panels as thick lines at the screen plane with stand bases dashed, chair as a rounded outline. Drag moves the whole workstation (`moveWorkstation`, same snap rules as items using its footprint); arrows nudge; `r` rotates; Delete removes. Parts are not separately focusable (hybrid placement, spec §7).
- [ ] **Step 4:** `npm test && npm run typecheck && npm run lint` → PASS.
- [ ] **Step 5:** Commit `feat: draw and move the workstation in the plan`.

### Task 5: Desk checks

**Files:**
- Create: `src/domain/checks/workstation.ts`, `src/domain/checks/workstation.test.ts`
- Modify: `src/domain/checks/thresholds.ts`, `src/domain/checks/runChecks.ts`, `src/domain/checks/walkway.ts`, `src/domain/checks/walkway.test.ts`

**Interfaces:**
- Produces: `workstationChecks(scene: Scene): CheckResult[]` with ids `legroom:<ws>`, `under-desk:<ws>:<part>`, `knee:<ws>`, `monitor-fit:<ws>`, `monitor-depth:<ws>`, `chair-pullout:<ws>`.
- Thresholds (spec §9): `LEGROOM_PASS 70`, `LEGROOM_WARN 55`; `UNDER_DESK_GAP 2`; `KNEE_CLEARANCE 63`; `OVERHANG_WARN 10` (0 pass, ≤ 10 warn, > 10 fail); `CHAIR_PULLOUT_PASS 90`, `CHAIR_PULLOUT_WARN 75` (rule of thumb); `KNEE_HEIGHT 60` (parts reaching above this count against legroom).

- [ ] **Step 1: Write the failing tests**:
  - Legroom = widest free local-x interval under the main top, between legs, towers, minis and under-desk units taller than `KNEE_HEIGHT`, containing the chair centre (or the widest one with no chair). Demo after → **75**, pass (§13). Too many towers → value 0, fail, never negative.
  - Under-desk: part height vs underside (`minTopZ − thickness`) — a 72 cm tower under a 74 cm desk with 2.5 top → −0.5 → fail; 48 cm → pass. Knee: sit-stand `{ min: 62, max: 125 }` with 2.5 top → underside 59.5 → warn.
  - Monitor fit: demo before → overhang **9** on the left, warn (§13); a group 10 wider than the desk on each side → value 10 warn; 11 → fail. Stand base deeper than the desk → `monitor-depth` fail.
  - Chair pull-out: free depth from the desk front edge to the nearest wall or box across the chair's width; a wall 85 cm in front → warn.
  - No monitors / no chair → no `monitor-fit` / `chair-pullout` results, no throw.
  - Walkway: each workstation with a chair adds a target, the 30 cm strip behind the chair (same goal-region search as beds).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement in local coordinates from `SceneWorkstation`; `involves` = the workstation id plus the offending part ids. Messages carry the number, e.g. "75 cm free between the left leg and Tower 1."
- [ ] **Step 4:** `npm test` → PASS (the phase 1 suite stays green).
- [ ] **Step 5:** Commit `feat: add legroom, under-desk, monitor fit and chair checks`.

### Task 6: Ergonomics

**Files:**
- Create: `src/domain/ergonomics.ts`, `src/domain/ergonomics.test.ts`, `src/domain/checks/ergonomics.ts`, `src/domain/checks/ergonomics.test.ts`
- Modify: `src/domain/scene/types.ts` (`Scene.person`), `src/domain/scene/resolveScene.ts` (`resolveScene(layout, person)`), `thresholds.ts`, `runChecks.ts`, `src/App.tsx`

**Interfaces:**
- Produces: `seatedEyeHeight(person: Person): number` = override, else `seatHeight + EYE_ABOVE_SEAT_RATIO × stature`, the ratio taken from a published anthropometric table cited in the comment (fetch it in Step 3; record the figure and source). `viewingDistance(ws, person)` = screen-plane distance from the eye, where the eye is `eyeBeyondDeskEdge` cm outside the desk front edge.
- Produces: `ergonomicsChecks(scene)` with ids `viewing:<ws>:<monitor>`, `screen-height:<ws>:<monitor>`.
- Thresholds: `VIEWING_MIN 50`, `VIEWING_MAX 80`, and for 32″ and larger `VIEWING_MIN_LARGE 60`, `VIEWING_MAX_LARGE 100` (rule of thumb, pass inside, warn outside); `SCREEN_TOP_BELOW_EYE_MAX 10` (top 0–10 cm below eye pass, else warn).

- [ ] **Step 1: Write the failing tests**: the default person's eye height lands in 115–125 cm and the override wins; demo after (arm, setback 15, desk 80, eye 10 beyond) → viewing distance 75, pass; a 34″ entry at 55 → warn; screen top above eye → warn "Top of the screen is 4 cm above eye height"; a stand whose `maxTop` can't reach eye − 5 → warn naming the stand's range; sit-stand desk uses its range for reachability; no monitors → no results.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; fetch the anthropometric source and cite it.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add viewing distance and screen height checks`.

### Task 7: Load / sag and power

**Files:**
- Create: `src/domain/checks/load.ts`, `src/domain/checks/load.test.ts`, `src/domain/checks/power.ts`, `src/domain/checks/power.test.ts`
- Modify: `thresholds.ts`, `runChecks.ts` (`runChecks(scene, power)`), `src/App.tsx`

**Interfaces:**
- Produces: `loadChecks(scene)` id `load:<ws>`; `powerChecks(scene, power: PowerSettings)` id `power`.
- Thresholds (rule of thumb, not engineering): `SAG_LIMITS = { chipboard: { span: 120, kg: 10 }, plywood: { span: 150, kg: 20 }, 'steel-frame': { span: Infinity, kg: 50 } }` → warn when span > limit and load > limit, else pass (never fail); `POWER_WARN 0.8`, `POWER_FAIL 1.0`; default watts `tower 350`, `mini 65`, `laptop 90`.
- Load = monitor panels + stands (or + 4 kg per arm, `ARM_KG`) + laptops on the top; span = largest gap between adjacent `supports`.

- [ ] **Step 1: Write the failing tests**: chipboard, span 129, load 12 kg → warn with "rule of thumb, not engineering" in `threshold`; steel-frame same load → pass; power: two towers + two monitors (catalogue watts) on 120 V/15 A = value in W, status by share; 0 devices → pass 0 W; a device total of 3700 W on 230 V/16 A → fail.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add load and power checks`.

### Task 8: Clearance zones and wall features

**Files:**
- Create: `src/domain/checks/clearance.ts`, `src/domain/checks/clearance.test.ts`, `src/ui/WallFeaturesForm.tsx`
- Modify: `src/domain/model.ts` (`FurnitureItem` unchanged; front clearance comes from kind), `thresholds.ts`, `runChecks.ts`, `actions.ts`/`reducer.ts` (`addWallFeature`, `updateWallFeature`, `removeWallFeature`), `src/ui/Panel.tsx`

**Interfaces:**
- Produces: `clearanceChecks(scene)` ids `front-clearance:<item>`, `radiator:<feature>`, `window-blocked:<window>:<box>`.
- Thresholds: `FRONT_CLEARANCE = { wardrobe: 60, 'drawer-unit': 45 }` (rule of thumb: room to open a door or drawer and stand at it); `RADIATOR_CLEARANCE 10`; `WINDOW_ZONE 10` (furniture taller than the sill within 10 cm of a window warns). An item's front is its local +y (rotation 0 faces into the room), rotated with the item.

- [ ] **Step 1: Write the failing tests**: a wardrobe with a bed 40 cm in front → warn "40 cm in front of Wardrobe, needs 60"; rotated 180 the zone is on the other side; a desk 5 cm from a radiator → warn; a 120 cm bookshelf under a 90 cm sill → warn; a 60 cm nightstand there → pass; reducer adds, clamps and removes a radiator.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the check, the reducer cases and a small form (kind socket/radiator/switch/pipe/other, wall, offset, width, z, height, protrusion) reusing `LengthInput` and `SelectField`. Bed side access stays with the walkway check.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add clearance zones and wall features`.

### Task 9: Workstation panel

**Files:**
- Create: `src/ui/WorkstationForm.tsx`, `src/ui/MonitorsForm.tsx`, `src/ui/ComputersForm.tsx`, `src/ui/UnderDeskForm.tsx`, `src/ui/PersonForm.tsx`, `src/ui/PowerForm.tsx`
- Modify: `src/ui/Panel.tsx`, `src/ui/ItemList.tsx` (workstations listed and selectable), `src/ui/a11y.test.tsx`, `src/ui/app.css`

- [ ] **Step 1: Write the failing tests** in `a11y.test.tsx`: after "Add workstation", adding a U2724D from the catalogue and a tower, axe reports no violations; every new control has an accessible name; the monitor picker lists catalogue labels grouped by brand and a "Custom monitor" option that reveals the custom fields.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Build the forms (the selection's properties show the workstation form when a workstation is selected): desk shape, size, thickness, fixed or sit-stand height, material, legs; monitor group offset and arm setback; monitors (catalogue select with brand groups, custom fields, mount, orientation, remove; max 4); computers (kind, size, place, laptop mode, watts; max 4); under-desk units; chair; person (stature, seat height, eye override, eye distance); power (preset or custom W). Every number field uses `LengthInput` (or a plain labelled number input for kg/W).
- [ ] **Step 4:** `npm test && npm run typecheck && npm run lint` → PASS.
- [ ] **Step 5:** Commit `feat: add workstation, monitor, computer, person and power forms`.

### Task 10: Verification

- [ ] **Step 1:** `npm test && npm run typecheck && npm run lint` → all green.
- [ ] **Step 2:** Browser check (`desk-planner-dev`): build the demo "after" through the UI (room 274 × 300, left door, desk 155 × 80 at 119, legs inset 10, 2 × U2724D on an arm, two towers under the right end). Expect legroom 75 pass, door clear 21, viewing distance 75. Rotate the workstation 90°: same numbers. Drag it into a wardrobe: collision appears and is announced. Switch to inches. 360 px width: no horizontal scroll. Screenshot for the checkpoint.
- [ ] **Step 3:** `npm run build`, Lighthouse mobile on `desk-planner-preview`: Accessibility 100, Best Practices ≥ 95, SEO ≥ 95. Also record a performance trace (the earlier Lighthouse tool skipped Performance).
- [ ] **Step 4:** Commit any fixes; ledger the results.
