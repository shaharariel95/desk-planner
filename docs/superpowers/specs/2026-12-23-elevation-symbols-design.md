# Elevation symbols — design

## Intent

The plan view now draws schematic symbols inside items (`2026-12-23-plan-symbols-design.md`). This brings the same idea to the wall elevations, so a face seen from the room reads as a monitor, a tower or a bed instead of a plain box.

It follows the plan work's rules:
- view layer only: no change to `src/domain/`, the save format or share links
- no new dependencies or images
- detail is `aria-hidden="true"` and `pointer-events: none`
- detail hides below 0.6 px/cm, and always shows in print and export
- main chunk growth stays under 10 kB gzip; Lighthouse desktop Performance and Accessibility stay at 100

## The constraint that shapes this

An elevation shows heights, and the model stores few heights inside an item. It doesn't store shelf counts or positions, drawer or door counts, mattress thickness, seat height of an armchair, or a desk chair's backrest (a desk chair's box ends at its seat height). Drawing any of those would look measured when it isn't.

So elevation symbols are deliberately sparse:
- they show parts every item of that kind has, in proportions that read as schematic (like the plan's pillows and hanger ticks)
- they never show counts or positions of parts the model could plausibly store

## When a face gets a symbol

Only when the viewer sees the item's **front**, the item is **square to the wall**, and the face **isn't clipped**:

- **Front:** the item's front normal, `turnPoint({x: 0, y: 1}, box.angle)`, points along the wall's `inward` (dot product within 1e-6 of 1). Furniture against a wall faces into the room, so its front is what that wall's elevation shows. A workstation part's front faces the person; the viewer stands behind them and sees the screen, the tower front and the chair.
- **Square to the wall:** this follows from the front test. A turned item's face is a projection wider than any of its sides, so a front symbol stretched over it would lie. Turned items stay plain boxes.
- **Not clipped:** `face.w` equals the item's true width (`quadSize(shape).w`) within 1e-6. A face cut at a wall end stays plain.

Sides and backs stay plain boxes. The view finds each face's `SceneBox` by `face.id`, the same id `elevationOf` copies from it, so no domain change is needed.

## Drawing

As in the plan, a nested `<svg>` per face draws in real cm and clips to the face:

```
<g class="el-detail" aria-hidden="true" data-export-show="">
  <svg x={f.u} y={H − f.z − f.h} width={f.w} height={f.h} data-symbol={name}> … </svg>
</g>
```

Faces never rotate, so there's no transform. Local x runs left to right as seen from the room; local y runs down from the top of the face. Every symbol stays `INSET` (1 cm) inside its face, and faces under `MIN_DETAIL_CM` (4 cm) on a side get none. Both values are shared with the plan.

The detail sits after the face's rect and before its label. `.el-face rect` styles every rect in the face, so the detail's CSS uses a more specific selector to stay thin and unfilled.

## Symbols (front view only)

| Item | Front symbol | Left out |
|---|---|---|
| `tower` | Front bezel inset outline; power button circle near the top centre | Drive bays, ports, vents |
| `mini` | Power button circle; three short vent lines | Ports |
| `laptop` | Base slab line near the bottom; screen inset (bezel) above it. Only when the face is at least 10 cm wide (not a laptop stood on edge). | Keyboard (not visible from the front) |
| `monitor-panel` | Screen inset (bezel) | Stand neck |
| `chair` | Seat pad band along the top | Backrest, gas lift and base: the box ends at the seat, and the base shape isn't stored |
| `under-desk` | Inset carcass outline | Drawers |
| bookshelf | Carcass inset and plinth line | **Shelves:** their count and spacing aren't stored |
| drawer-unit | Carcass inset and plinth line | **Drawer fronts:** count not stored |
| wardrobe | Carcass inset, plinth line and top band | **Doors and handles:** count not stored |
| armchair | Arms on both sides, a seat line and back cushion above, all as proportions of the face | — |
| beds | Duvet band along the top | Mattress and frame split, headboard |

These stay plain in elevation:
- `desk-top`: an edge-on slab, under 4 cm high
- `leg`, `monitor-stand`, nightstand, floor fan, plant, rug
- wall items and wall features

## Detail switch, print and export

- `ElevationDrawing` measures px per cm with `useScreenScale` on its own group and sets `data-detail="fine" | "coarse"` on its root, with the threshold `DETAIL_MIN_PX_PER_CM`.
- CSS rule: `.elevation-drawing[data-detail='coarse'] .el-detail { display: none }`.
- `ElevationDrawing` takes `detail?: 'auto' | 'always'`, and `PrintSheet` passes `'always'`.
- Export serializes the drawing on screen, so the plan work's `data-export-show` handling in `serializeSvg` covers it unchanged.

## Testing

- `elevationSymbolFor`: the front of each symbol role or kind gets its symbol. Its back and side, a 15° turn and a clipped face get none. Sides, legs, desk top, stand and other kinds get none.
- Drawings: each stays inside `[1, w − 1] × [1, h − 1]`, and draws something on a typical face.
- `ElevationDrawing`: a bookshelf against the back wall shows `svg[data-symbol="bookshelf"]` at its face's position and size. The same bookshelf in the left-wall elevation (seen from the side) shows none. The detail is `aria-hidden`, and comes after its rect and before its label.
- Switch: `data-detail` is coarse below the threshold and fine at or above it. `detail="always"` is fine; print is fine.
- The existing elevation, print, export and a11y tests still pass.
- Browser: desktop and 360 px, the demo and bedroom presets, export SVG markup with the drawing forced coarse, Lighthouse Accessibility.
