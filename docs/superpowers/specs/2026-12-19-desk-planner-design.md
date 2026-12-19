# Desk Planner — design

Status: draft for approval · 2026-12-19

## 1. Intent

A free web app for planning a room around a multi-computer desk setup. You enter your room, furniture and gear in real centimetres. The app draws it to scale (a CAD-style plan view, a wall elevation for each wall, and a 3D view), tells you with real numbers what fits and what collides, and advises how to wire switching between computers.

It is a **portfolio piece**. It has to look and behave like a real product: onboarding for strangers, no hard-coded author room, a precise and printable CAD output, solid engineering (pure domain logic, tests, accessibility, performance). The author's own room ships only as a demo preset.

It grew out of planning a real setup (two towers, a laptop and two 27" monitors in a small room with an in-swinging door). The questions that came up there are the product's core: *How far does the door open now? How much legroom is left? Do the monitors overhang? Which KVM do I need?*

## 2. Goals

- Model a rectangular room with four walls, doors, windows and wall features, plus free-placed furniture and one or more "workstations" (desk + computers + monitors).
- Compute, never guess: every number on screen comes from the model.
- Live fit checks with pass / warn / fail and the actual number, readable by a screen reader.
- A KVM / switching advisor that gives a topology, required specs and a cable list, with no prices or shop links.
- Shareable by link, autosaved locally, exportable (SVG, PNG, true-scale print/PDF).
- Fast first paint; the 2D views work without WebGL.
- Usable on a phone.

## 3. Non-goals (v1)

- Non-rectangular rooms (L-shaped rooms, angled walls). Room is a rectangle.
- Arbitrary rotation. Items rotate in 90° steps only.
- Accounts, a backend, or cloud storage. Everything lives in the URL and localStorage.
- Prices, stock levels, affiliate links, or product recommendations by brand for KVMs.
- Electrical safety or structural engineering advice beyond clearly-labelled rules of thumb.
- Importing photos or tracing a floor plan.

## 4. Anti-goals (failure even if it "works")

- A number that isn't computed from the model, or a fit check that says "might not fit" without the value.
- Spec data (monitor sizes, stands) that is invented. Every catalogue entry has a source.
- A 3D toy where the plan view is an afterthought. The plan must be precise and printable.
- Looking like the author's room with the labels changed. A new visitor must land on onboarding, not on someone's bedroom.
- Colour-only status.

## 5. Constraints

- Zero running cost: static site on Cloudflare Pages, custom subdomain `desk.shaharariel.dev`. No server code.
- Vite + React + TypeScript (strict). No `any` without a justifying comment.
- Domain logic in pure TS modules with Vitest tests; components only render.
- No external requests at runtime (fonts self-hosted, no CDNs, no analytics in v1).
- Accessibility: WCAG 2.1 AA contrast, full keyboard operation, visible focus, `prefers-reduced-motion`.
- No horizontal scroll at 360 px wide.

## 6. Approaches considered

How items get positioned was the one real fork, once the scope grew from "one desk on one wall" to "a full room with beds, wardrobes, pictures".

- **A. Hybrid — chosen.** Room items (bed, wardrobe, drawers, fan, pictures…) are placed freely in the plan view: drag, snap to walls and other items, rotate in 90° steps, arrow-key nudge, or type exact x/y. A **workstation** is one smart object that is also placed freely (it snaps to walls), but everything inside it — legs, monitors, towers, laptop, chair, keyboard zone — is positioned by the model from parameters. This keeps the room flexible and keeps the computed answers (overhang, legroom, chair centred on the monitor seam) meaningful.
- **B. Everything parametric, no dragging.** Precise, but placing a bed by typing coordinates is tedious and doesn't feel like a planner.
- **C. Everything free-dragged, including monitors.** Most flexible, but loses the computed workstation answers, which are the point of the app.

Hosting: subdomain on Cloudflare Pages (chosen) vs. a path under the portfolio site. A path would need either copying the build into the Nuxt repo (couples releases) or a Worker proxy, and the app would have to live under the portfolio's CSP. The subdomain gains independence for one DNS record.

## 7. Decisions made with the owner

- Hybrid placement (A).
- Full rectangular room: doors, windows, sockets, radiators etc. on any wall; free-placed furniture including wall-mounted items such as pictures and wall shelves.
- Doors: on any wall, hinge at either end, swing into or out of the room, or no door.
- Monitors on their own stands are the default case. A catalogue of popular monitors with real stand footprint and height range, plus a custom entry.
- Units: cm in the model; cm/inch toggle for display and input.
- All six extra features are in: compare mode (before/after with ghost overlay and a "what changes" list), walkway check, ergonomics, load/sag rule of thumb, cable-length list, true-scale print with scale bar.
- Onboarding for new users; the author's room is demo-only.
- Separate repo `desk-planner`, hosted on Cloudflare Pages at `desk.shaharariel.dev`. The portfolio gets a project page linking to it (separate task in the portfolio repo).

## 8. The model

### 8.1 Coordinates and units

- 1 unit = 1 cm everywhere in the domain. Display conversion to inches happens only in the UI layer.
- Plan coordinates: origin at the inside back-left corner. `x` runs along the back wall to the right, `y` runs into the room (down in the plan view), `z` is height from the floor.
- Walls are identified as `back`, `right`, `front`, `left`. A position along a wall is an `offset` measured from that wall's start corner, going clockwise when seen from above (back: left→right, right: back→front, front: right→left, left: front→back).

### 8.2 State (what the user edits)

```ts
interface PlannerState {
  version: number;             // schema version, for migrations
  units: 'cm' | 'in';          // display only
  layouts: Layout[];           // 1 normally, 2 in compare mode ("before" / "after")
  activeLayoutId: string;
  person: Person;              // for ergonomics
  power: PowerSettings;
}

interface Layout {
  id: string; name: string;
  room: Room;
  openings: Opening[];         // doors and windows
  wallFeatures: WallFeature[]; // sockets, radiators, switches, pipes
  items: FurnitureItem[];      // free-placed floor and wall items
  workstations: Workstation[]; // usually one
}

interface Room { width: number; depth: number; height: number; floorTile?: { size: number } }

type Opening =
  | { kind: 'door'; id: string; wall: Wall; offset: number; width: number; height: number;
      hinge: 'start' | 'end'; swing: 'in' | 'out' }
  | { kind: 'window'; id: string; wall: Wall; offset: number; width: number;
      sill: number; height: number }
  | { kind: 'opening'; id: string; wall: Wall; offset: number; width: number; height: number }; // doorless passage

interface WallFeature { id: string; kind: 'socket' | 'radiator' | 'switch' | 'pipe' | 'other';
  wall: Wall; offset: number; width: number; z: number; height: number; protrusion: number; label?: string }

interface FurnitureItem {
  id: string; kind: FurnitureKind; label: string;
  layer: 'floor' | 'wall' | 'rug';   // rug never collides
  x: number; y: number; rotation: 0 | 90 | 180 | 270;   // floor/rug: footprint position
  w: number; d: number; h: number;
  wall?: { wall: Wall; offset: number; z: number };     // layer 'wall' only; d = protrusion
  doors?: { side: 'front' | 'left' | 'right'; swing: number }; // e.g. wardrobe doors need clearance
}

interface Workstation {
  id: string;
  placement: { x: number; y: number; rotation: 0 | 90 | 180 | 270 };  // back-left of the desk top
  desk: Desk;
  monitors: Monitor[];          // 0..4
  monitorGroup: { centreOffset: number; setback: number }; // offset from desk centre; distance of screen plane from desk back edge (arm) — stands use their base depth
  computers: Computer[];        // 0..4
  underDesk: UnderDeskUnit[];   // drawer units etc. attached under/beside the desk
  chair: { w: number; d: number; seatHeight: number } | null;
  peripherals: { keyboardWidth: number; mousePad?: { w: number; d: number } };
  kvm?: { location: 'under-desk' | 'on-desk' };
}

type Desk = {
  shape: 'rect' | 'L';
  width: number; depth: number; thickness: number;
  height: number | { min: number; max: number };   // range = sit-stand
  wing?: { side: 'left' | 'right'; length: number; depth: number };  // L-desk
  legs: { type: 'frame' | 'panel' | 'pedestal' | 'sitstand';
          width: number; depth: number; insetFromEnds: number; offsetFromBack: number;
          positions?: number[] };  // optional explicit leg x-positions along the desk
};

interface Monitor { id: string; catalogueId?: string; custom?: MonitorSpec;
  mount: 'stand' | 'arm'; orientation: 'landscape' | 'portrait' }
interface MonitorSpec { label: string; diagonalIn: number; width: number; panelHeight: number;
  depthNoStand: number; weightNoStand: number;
  stand?: { baseW: number; baseD: number; minTop: number; maxTop: number; weight: number };
  vesa?: string; inputs: VideoInput[]; resolution: [number, number]; maxRefresh: number;
  dpOutMst?: boolean; usbcUpstream?: 'data' | 'video+power' }

interface Computer { id: string; kind: 'tower' | 'mini' | 'laptop'; label: string;
  w: number; d: number; h: number;
  place: 'under-left' | 'under-right' | 'desk-left' | 'desk-right' | 'floor-left' | 'floor-right';
  laptopMode?: 'open' | 'closed-vertical';
  outputs: VideoOutput[];       // e.g. 2× DP 1.4, 1× HDMI 2.1, USB-C alt-mode DP 1.4
  watts?: number }
```

`Wall = 'back' | 'right' | 'front' | 'left'`. Exact field names are the builder's; the shape and the split (inputs vs. derived) are the decision.

### 8.3 Resolved scene (what everything renders)

`resolveScene(state): Scene` is a pure function. It turns the parametric state into absolute geometry: every object becomes one or more axis-aligned boxes `{x, y, z, w, d, h}` in room coordinates, tagged with its source id and a role (`desk-top`, `leg`, `tower`, `monitor-panel`, `monitor-stand`, `chair`, `door-leaf`, `wall-feature`, …). Door swings become arcs. Views (plan, elevations, 3D) and checks consume only the `Scene`; nothing downstream reads raw state.

Workstation layout rules (inside `resolveScene`):

- Legs at the desk ends (inset `insetFromEnds`) unless explicit `positions` are given; centred in depth by `offsetFromBack`.
- Towers placed under the chosen side, packed from the leg inward: 2 cm gap from the leg, 2 cm between towers (both configurable constants), 10 cm from the wall/back edge for cables.
- Monitors in a row, sides touching, centred on the desk centre + `centreOffset`. With stands, the screen plane sits at the back edge + stand base depth; with an arm, at `setback`.
- Laptop: open on the chosen side, or closed in a vertical dock (footprint ~9 × 28, from the computer's own size) on the chosen side.
- Chair centred on the monitor group's seam (for an even count) or on the middle monitor (odd), and on the knee zone if no monitors.
- Under-desk units (drawers) packed like towers, on their chosen side.

## 9. Fit checks

`runChecks(scene, state): CheckResult[]`, pure.

```ts
interface CheckResult { id: string; title: string; status: 'pass' | 'warn' | 'fail';
  value: number | null; unit: 'cm' | 'deg' | 'kg' | 'W' | 'm'; threshold: string;
  message: string;           // full sentence with the number, e.g. "Door opens to 82°, stopped by the drawer unit at 14 cm from the wall."
  involves: string[] }       // ids to highlight in the views
```

Every threshold lives in one `thresholds.ts` file, named and commented with its rationale. Thresholds marked *(rule of thumb)* are design choices, not standards; the UI says so.

| Check | How | Pass / warn / fail |
|---|---|---|
| **Door swing** (each door) | Leaf modelled as a line segment rotating around the hinge. Find the first floor box (any layer except `rug`, any item whose `z` < door height) the leaf tip or edge hits; analytical segment-vs-box sweep, not frame stepping. Report max angle, the blocker, and clearance at full open. | ≥ 90° pass · 75–90° warn · < 75° fail |
| **Door passage** | Clear width through the doorway with the leaf at its max angle. | ≥ 80 pass · 60–80 warn · < 60 fail *(rule of thumb)* |
| **Walkway** | 5 cm occupancy grid of the floor; distance transform gives clearance per cell; widest-path search from each door to each workstation chair zone and to each bed's long side. Report the bottleneck width and where it is. | ≥ 75 pass · 60–75 warn · < 60 fail *(rule of thumb)* |
| **Collisions** | Pairwise box overlap between floor items, workstations and wall features with protrusion; items outside the room; wall items overlapping windows/doors; wall items lower than the top of the floor item in front of them. | any overlap fail (amount in cm) |
| **Clearance zones** | Wardrobe/drawer front clearance (opening space), bed side access, radiator front clearance (10 cm), window blocked by furniture taller than the sill. | per-zone thresholds, warn on shortfall |
| **Legroom** | Free width under the desk between legs, towers, drawer units at knee height. | ≥ 70 pass · 55–70 warn · < 55 fail |
| **Under-desk height** | Desk underside minus tallest under-desk item; and knee clearance (underside ≥ 63 when sitting). For sit-stand use the min height. | ≥ 2 cm pass for items; knee < 63 warn |
| **Monitor fit** | Group width vs desk width; overhang per side; stand bases vs desk depth; arm needs a clampable back edge (no wall-flush lip conflict). | overhang 0 pass · ≤ 10 warn · > 10 fail |
| **Viewing distance** | Eye point = 10 cm behind the desk front edge (configurable, `person.eyeBehindDeskEdge`), measured to the screen plane. | 50–80 pass · otherwise warn *(rule of thumb, scaled for 32"+)* |
| **Screen height** | Top of the screen vs seated eye height; can the stand's range (or arm) reach it. | top 0–10 cm below eye pass · otherwise warn |
| **Chair pull-out** | Free depth behind the desk front to the nearest wall or item. | ≥ 90 pass · 75–90 warn · < 75 fail *(rule of thumb)* |
| **Load / sag** | Monitor + arm weight on the span between legs, by top material (chipboard/MDF, plywood/solid, steel-framed). | warn when span > 120 and load > 10 kg on chipboard/MDF, etc. *(rule of thumb, explicitly not engineering)* |
| **Power** | Sum of device watts (editable defaults) vs strip/circuit rating (presets 230 V/16 A, 120 V/15 A, custom). | < 80 % pass · 80–100 % warn · > 100 % fail |

Seated eye height: input in onboarding, derived from body height with a published anthropometric ratio (builder cites the source in code) and overridable.

## 10. KVM / switching advisor

Pure module `kvm/`. Inputs come from the workstation: computers and their video outputs, monitors and their inputs/resolution/refresh, plus a "how often do you switch" choice.

Rules:

- **Bandwidth.** For each monitor, required data rate = h_active × v_active × refresh × blanking factor (CVT-R2) × bits per pixel. Compare against link capacities: DP 1.2 (17.28 Gbit/s), DP 1.4 (25.92), DP 2.1 UHBR10/20, HDMI 1.4 (8.16), HDMI 2.0 (14.4), HDMI 2.1 FRL. Gives the minimum standard per link and flags any computer output that will cap the refresh rate (e.g. "Laptop HDMI 1.4 → this monitor runs at 60 Hz, not 120").
- **Topologies, ranked:**
  1. *Multi-monitor KVM*: ports ≥ computers, outputs = monitors, required DP/HDMI version from the bandwidth step, **EDID emulation** required (else windows reshuffle on every switch), USB 3.0 if any high-bandwidth peripheral. Warn that 4K60 HDMI KVMs cap 1440p/high-refresh monitors.
  2. *Monitor inputs + USB switch*: feasible when each monitor has enough inputs for all computers; cheaper; switching takes several steps.
  3. *Software keyboard/mouse sharing*: only when each computer keeps its own screen; mentioned, not ranked first.
  4. *MST daisy-chain* from a single USB-C/DP output when the monitor has DP-out with MST and the source supports MST (note: macOS does not support MST extended desktops). MST and a KVM are treated as either/or.
- **Adapters:** HDMI source → DP monitor needs an **active** converter; DP++ source → HDMI monitor can be passive; USB-C alt-mode → DP cable direct; USB-C without alt-mode can't drive a display (DisplayLink is out of scope, mentioned only).
- **Cable list per computer** with connector types and lengths from §11.
- Output is specs and topology only. No brands, prices or links.

## 11. Extras

- **Compare mode.** Two named layouts in one state (e.g. "before" / "after"). Split view or ghost overlay of the other layout in the plan. A "what changes" list derived by diffing the two scenes: items removed/added/moved/resized, new gear needed (arm, KVM, stands, adapters).
- **Cable lengths.** Route = Manhattan path along the desk underside and up the back edge, tower → KVM → each monitor input, +20 % slack, rounded up to standard lengths (0.5, 1, 1.5, 1.8, 2, 3, 5 m).
- **True-scale print.** A print stylesheet lays out plan + elevations + check summary on A4/Letter at 1:20 (fallback 1:25/1:50 when the room doesn't fit) with a scale bar. "Save as PDF" is the browser's print dialog; no PDF library.

## 12. Catalogue data

`src/data/monitors.json`: popular models (start with 15–25 across Dell, LG, Samsung, BenQ, ASUS, AOC) with the `MonitorSpec` fields above. **Each entry has `source` (manufacturer spec URL) and `checked` (date).** Entries whose figures can't be verified from an official source are left out. A small validation test checks every entry has a source and plausible ranges.

Generic furniture library (`furniture.ts`): bed sizes (single/double/queen/king in common EU and US sizes), wardrobe, drawer unit, bookshelf, nightstand, floor fan, armchair, plant, rug, picture, wall shelf, TV. These are labelled "typical size — edit to yours" and need no source.

## 13. Presets and onboarding

- First visit (no URL state, no autosave) → onboarding: room size → doors/windows → desk → monitors (catalogue) → computers → done. Each step skippable; "Try the demo instead" link.
- Presets:
  - **Demo — small office, before**: back wall 274, door 98 in the left wall hinged at the back corner, swinging in; drawer 40 × 38 × 56 at 97 from the corner touching the desk; desk 137 × 60 h74, frame legs 16; monitors 24" (55 wide) + 27" (61 wide), group offset so the 24" overhangs the left edge by 9; one tower on the desk; shelf 85 wide at h155; coats in the door zone. Room depth is not known from the source measurements and is set to an assumed 300 (labelled as assumed in the preset description).
  - **Demo — small office, after**: desk 155 × 80 pushed right (door zone 119), frame legs centred 10 cm off the wall, drawer removed, 2 × Dell U2724D (QHD 120 Hz) on a dual arm, laptop closed vertical at right, two towers 22 × 47 × 48 under the right end.
  - **Demo — bedroom office**: a bed, wardrobe and a compact desk, to show the full-room side.
  - **Blank room**.
- Required tests on the presets: door stops at 82° ± 1 (before; asin(97/98) = 81.8°), legroom 75 (after), monitor overhang 9 (before), door clear 21 at full open (after).

## 14. Views and interaction

- **Plan (SVG):** walls with thickness, openings, door arcs (solid to the max angle, dashed beyond if blocked), floor tiles (optional), items, workstation internals, dimension lines (auto-placed for the room, the workstation, and the selected item), check highlights. Drag with pointer events; snap to walls, item edges and a 1/5 cm grid (toggle); arrows nudge 1 cm, Shift+arrows 10 cm; `R` rotates; `Delete` removes; every action also reachable through the side panel's numeric fields.
- **Wall elevations (SVG):** one per wall, looking at it from inside the room, showing openings, wall features, wall items and the front faces of floor items within ~60 cm of the wall.
- **3D (lazy-loaded):** `@react-three/fiber` + `drei`; orbit/zoom/touch; presets isometric, top, front, chair POV; door animates to its computed max angle (instant under reduced motion); dimension labels. If WebGL fails, the 3D tab says so and the 2D views keep working.
- **Panel:** item list (keyboard-selectable), properties of the selection, the fit check list (an ARIA live region announces changes in status, not every number), KVM advisor tab.
- **Mobile:** view on top, panel in a bottom sheet; drag in plan by long-press to avoid fighting scroll.

## 15. Architecture

```
src/
  domain/          pure TS, no React
    model.ts       state types + defaults
    schema.ts      runtime validation (zod) + version migrations
    units.ts
    geometry/      boxes, segment/box sweep, arcs, occupancy grid, distance transform
    scene/         resolveScene + workstation layout
    checks/        one file per check + thresholds.ts
    kvm/           bandwidth, topology, adapters, cables
    compare/       scene diff
    presets/
  data/            monitors.json, furniture.ts
  state/           reducer, undo/redo history, URL + localStorage persistence
  views/
    plan/  elevation/  three/ (lazy)
  ui/              panel, onboarding, sheet, controls
```

- **State:** one `PlannerState`, a reducer of typed actions, undo/redo as a capped snapshot stack (state is small JSON, so snapshots are simpler than patches). Drag gestures commit one history entry on release.
- **Persistence:** autosave to localStorage (debounced). Share link = JSON → `CompressionStream('deflate-raw')` → base64url in the **hash** (`#s=…`), so the setup never reaches the server. All loaded state (URL, localStorage, file import) goes through `schema.ts` validation; invalid input shows a message and falls back, never crashes.
- **Export:** SVG (serialised view), PNG (SVG rasterised to canvas at 2×), print/PDF (§11), JSON file export/import.
- **Styling:** CSS modules or plain CSS with custom properties; CAD/blueprint visual language; self-hosted JetBrains Mono + Atkinson Hyperlegible (matches the portfolio).
- **Deploy:** Cloudflare Pages Git integration, `npm run build` → `dist`, custom domain `desk.shaharariel.dev`, `_headers` with a strict CSP (self only).

## 16. Testing

- Vitest on all of `domain/`: geometry primitives, workstation layout, each check including edge cases (no door, no monitors, zero computers, item touching but not overlapping, door blocked at 0°), KVM rules, schema validation and migrations, URL round-trip.
- The preset tests listed in §13.
- Component tests only where logic lives in components (ideally none).
- Each phase ends with a real browser check of the views, not only green tests.

## 17. Phases (a checkpoint and approval after each)

1. Repo + tooling; domain model, geometry, `resolveScene` for room/openings/furniture; collisions, door swing, walkway; plan view with drag/snap/keyboard; tests.
2. Workstation (rect + L), monitor catalogue (researched with sources), workstation checks, ergonomics, load, power.
3. Wall elevations, 3D view (lazy), camera presets, door animation.
4. KVM advisor + cable list.
5. Compare mode, persistence (URL, localStorage, undo/redo), export, print.
6. Onboarding, presets, mobile, accessibility pass, README with screenshots, Cloudflare deploy.

## 18. Left to the builder

- Exact type and field names, file splits within the structure above.
- Component library choice (none required; headless primitives allowed if small).
- Visual design details within the CAD/blueprint direction.
- Snapping tolerances, default furniture sizes, the walkway search algorithm details.
- Whether L-desk legs need extra rules beyond explicit `positions`.

## 19. Open, to confirm

- The "after" demo uses the final 155 × 80 layout from the planning conversation, not the earlier 155 × 60 one. The required tests (legroom 75, 21 cm door clearance) hold for both.
- The demo room's depth (300) is assumed.
