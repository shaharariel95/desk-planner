# Plan symbols — design

## Intent

The 2D plan draws every item as a plain box with a label. A desk, a chair and a PC tower look the same. This change draws a small, schematic symbol inside each common item's box so the plan reads at a glance, the way an architect's furniture symbols do.

First pass: the plan view only. Elevations come later, if the plan result looks worth it.

## Goals

- Workstation parts get a symbol, chosen by `SceneBox.role` (`WorkstationRole`): `desk-top`, `leg`, `tower`, `mini`, `laptop`, `monitor-panel`, `monitor-stand`, `chair`, `under-desk`.
- Five furniture symbols, chosen by `SceneBox.kind`: bookshelf, drawer-unit, armchair, wardrobe, and one bed symbol for `bed-single`, `bed-double`, `bed-queen` and `bed-king`.
- Everything else stays a plain box: nightstand, floor fan, plant, rug, wall items (picture, wall shelf, TV) and wall features.
- Each symbol is sized to the item's real width and depth, turns with the item, and never draws outside its box.
- Detail shows when the plan is drawn large enough to read it, and always in SVG/PNG export and print.

## Non-goals

- Elevations and the 3D view.
- New item types (keyboard, mouse, sofa, coat rack). Another session owns those and the 3D models.
- Any change to `src/domain/`, the save format or share links. This is view-layer only.
- New dependencies or images.

## Anti-goals

These count as failure even if the symbols look good:

- Detail that implies data the model doesn't store. No window mullions, no leg or stand-neck positions that look measured, no armrests, no drawer counts.
- Any change in behaviour: focus, drag, arrow keys, the rotate knob, the selection highlight, compare ghost, grayscale print, the plan's text description.
- Lighthouse desktop Performance or Accessibility dropping below 100.
- More than 10 kB gzip added to the main chunk, or `ThreeView` leaving its own lazy chunk.

## Design

### Drawing: a nested `<svg>` per item, in real centimetres

The original spec suggested one `<defs>` block of `<symbol>`s with a normalised viewBox, placed with `<use>`. I recommend a nested `<svg>` per item instead, drawn by a small function of the item's width and depth in cm. Reasons:

1. **Export.** `serializeSvg` (`src/ui/exportDrawing.ts`) copies every element's *computed* `fill`, `stroke`, etc. into an inline style. Children of a `<symbol>` compute their inherited values from `<defs>`, not from the `<use>` that shows them, so the inliner would stamp them with the wrong (or no) stroke. Plain elements in the item's own group compute correctly, so export needs no new special case for styling. (Reasoned from the code; I will confirm it in the browser with the exported file.)
2. **True proportions.** A normalised viewBox stretched to a 200 × 90 cm bed turns the pillow corners and the chair's back arc into ellipses. Drawing in cm keeps curves round and stroke widths even without `vector-effect`.
3. **Clipping for free.** A nested `<svg>` clips to its own width and height by default, so no per-item `clipPath`.

The cost is a few more DOM nodes per item (roughly 3–15) instead of one `<use>`. For the presets (under 30 items) that is a few hundred nodes. I'll check Lighthouse stays at 100.

If you'd rather keep `<symbol>`/`<use>`, it works if every symbol child carries its colours as fixed CSS on the `<defs>` side. Then the detail can't change colour per item.

### Placement and rotation

`bodyOf` (`src/views/plan/PlanView.tsx:52`) draws a turned item as a rect of its true size with `rotate(angle cx cy)`, but at multiples of 90° it draws the straight bounding box with no transform. A symbol can't use that shortcut, because at 90° it must still turn (the chair back must point away from the desk). So the detail always uses the local frame:

```
<g class="plan-detail" aria-hidden="true" transform="rotate(angle cx cy)">
  <svg x={cx - w/2} y={cy - d/2} width={w} height={d}> …symbol in 0..w, 0..d… </svg>
</g>
```

`w` and `d` come from `quadSize(shape)`, `cx, cy` from `quadCentre(shape)`, the same as `bodyOf`. The transform sits on a `<g>` because Chrome doesn't honour `transform` on a nested `<svg>`. In the local frame the front faces +y (`Quad` in `src/domain/geometry/shape.ts`); for workstation parts +y is towards the person.

Draw order inside each item's group stays: body rect, then the new detail, then the label, then the redline cloud or warn outline. For workstations, each part's detail is drawn right after its own rect, inside the existing layer sort, so the desk top's 75% fill still fades what's under it.

Wall items and wall features are untouched.

### Selection highlight

The selected item's highlighter fill is the body rect's fill, so it sits under the detail; the focus outline is the body rect's stroke. To keep the outline fully visible, every symbol stays at least 1 cm inside its box (the focus stroke is 1.8 wide, so 0.9 falls inside). The redline and warn outlines are drawn after the detail, so they stay on top.

I read "selection highlight drawn above the detail" as "the selection outline is never covered". If you meant the yellow tint must also be on top, say so: it would need a second, translucent overlay rect.

### Symbols

All lines use one style: thin (0.4 cm), `--graphite-soft`, no fill unless stated. Sizes below are proportions of the box with small caps and floors, so a symbol degrades on a tiny box rather than spilling.

| Item | Symbol | Left out (would imply data we don't store) |
|---|---|---|
| `desk-top` | An edge band: an outline inset ~2.5 cm. The L-desk wing gets its own, which reads as the board seam. | — |
| `leg` | A cross corner to corner, the plan convention for a post. | Feet, frame shapes. |
| `tower` | A front-panel band along the +y edge, a small power-button circle on it, three vent slots on the back half. | Which way the case really faces (model doesn't store it; +y towards the person is assumed). |
| `mini` | Vent slots and a power-button circle. | As tower. |
| `laptop` | A hinge line near the back, three key rows, a trackpad at the front centre. | — |
| `monitor-panel` | A screen-face line along the +y (person) side. The panel is only 2–6 cm deep, so this is subtle. | — |
| `monitor-stand` | A rounded foot plate inset in the stand box. | The neck: its position on the foot isn't stored. |
| `chair` | A rounded seat, a back arc along the +y edge (away from the desk). | Armrests (the model doesn't say if the chair has them), castors, a gas-lift circle. |
| `under-desk` | An inset carcass outline. | Drawers: the unit is user-labelled and its kind isn't stored. |
| bookshelf | A back-panel line and book ticks spaced evenly along the width. | Shelf count. |
| drawer-unit | A front band with one handle tick at the centre. | Drawer count (not visible from above anyway). |
| wardrobe | A hanging rail along the middle with hanger ticks, and a door line at the front. | Door count or hinge side. |
| armchair | A back band at −y, arm bands on both sides, a seat cushion. | — (armchair arms are part of the item, unlike desk chairs). |
| beds | Pillows at the head (−y), one under 120 cm wide and two from 120 cm, and a turned-down duvet line. | — |

Bed width rule: `bed-single` defaults are under 120 cm, the others above. The rule uses the real width, so a resized bed gets the pillow count its width suggests.

### Detail switch

The plan fits its panel; there's no zoom. `useScreenScale` (`src/views/plan/useScreenScale.ts`) gives screen px per cm, and 1 in jsdom. The brief puts desktop at about 1.2 px/cm for a 420 cm room and a phone at about 0.7.

Chosen by eye: **0.6 px/cm** (`DETAIL_MIN_PX_PER_CM`). Measured, the small office is 1.21 px/cm at 1024 px wide, and the bedroom office is 0.98 at 1024, 0.72 at 360 and 0.63 at 320.
- At 0.72 and 0.63 the bed pillows, chair back and wardrobe rail still read clearly, and phones draw them at 2–3 device pixels per CSS px. Only the small parts under the desk (tower vents, leg crosses) blur to grey, which is faint rather than noisy.
- So phones keep the detail for ordinary rooms. It hides when a big room is squeezed onto a phone (about a 5 m room at 360 px).

Mechanism: the detail is always in the DOM. The plan's root `<svg>` gets a `data-detail="coarse"` attribute below the threshold, and CSS hides `.plan-detail` there. Hiding with CSS rather than not rendering it is what lets export include it:

- **Export.** `serializeSvg` copies the live SVG, so on a phone the clone would carry the hidden group's inline `display: none`. The detail groups carry `data-export-show`, and `serializeSvg` removes the inlined `display` from those after inlining. Small, generic, tested.
- **Print.** `PrintSheet` mounts its own `PlanView` while hidden on screen, where `getScreenCTM` is null and the scale falls back to 1. Rather than rely on that, `PlanView` gets an optional `detail?: 'auto' | 'always'` prop, and `PrintSheet` passes `'always'`.

### Unchanged behaviour

- The detail group is `aria-hidden="true"` and `pointer-events: none`, so hit-testing, drag, focus and the knob still target the item group and its body rect.
- The compare ghost keeps drawing plain dashed rects, with no detail, so it can't read as a real layout.
- Grayscale print: the detail is graphite-soft, which prints as grey.
- The text description (`describeLayout`) and every aria-label are untouched.

### Performance budget

Baseline from `npm run build` on master `70947ba`:

| Chunk | Raw | Gzip |
|---|---|---|
| `index-*.js` (main) | 487.16 kB | 147.77 kB |
| `index-*.css` | 45.73 kB | 19.32 kB |
| `ThreeView-*.js` (lazy) | 963.65 kB | 255.74 kB |

Limit: main chunk growth under 10 kB gzip; I expect 2–4 kB. `ThreeView` must stay a separate chunk. Lighthouse desktop Performance and Accessibility stay at 100, measured on the production build.

## Testing

Vitest with Testing Library, in `PlanView.test.tsx` or a new `planSymbols.test.tsx`:

- The right symbol for each workstation role and each of the five furniture symbols (all four bed kinds), found by a `data-symbol` attribute on the nested `<svg>`.
- Plain-box fallback: nightstand, plant, rug, wall items and wall features have no detail.
- The switch: stub `getScreenCTM` to return a scale below and above the threshold; the root carries `data-detail="coarse"` only below. `detail="always"` never goes coarse.
- Rotation at 0°, 90° and 15°: the detail group's transform is `rotate(angle cx cy)` about the item's centre, and the nested svg's width and height equal the item's true width and depth (so it clips to the box).
- Every detail group is `aria-hidden="true"`; the existing axe test still passes.
- Export: `serializeSvg` on a coarse plan keeps the detail visible and carries its stroke inline.
- The existing PlanView, print, export, a11y and mobile tests pass unchanged.

In the browser: desktop width and 360 px wide, items at 0°, 90° and 15°, select one and check the outline, run compare, open an exported SVG, print preview.
