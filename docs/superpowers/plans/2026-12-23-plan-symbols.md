# Plan symbols Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draw schematic symbols inside workstation parts and five furniture kinds in the 2D plan, hidden when the plan is drawn too small, always present in export and print.

**Architecture:** `src/views/plan/symbolFor.ts` maps a `SceneBox` to a symbol name; `src/views/plan/ItemDetail.tsx` draws it in real centimetres inside a nested `<svg>` that clips to the item's box, wrapped in a `<g>` rotated like the item. `PlanView` renders it after each body rect. A `data-detail="coarse"` attribute on the plan root hides it with CSS below a px-per-cm threshold; `serializeSvg` un-hides `[data-export-show]` groups.

**Tech Stack:** React 19, TypeScript strict, Vitest + Testing Library (jsdom), oxlint.

**Spec:** `docs/superpowers/specs/2026-12-23-plan-symbols-design.md`

## Global Constraints

- View layer only: no changes to `src/domain/`, the save format or share links.
- No new dependencies, no images.
- Every `if` has braces. Comments at most 2 lines, never a changelog.
- Before every commit: `npm test`, `npm run typecheck`, `npm run lint` all pass. Stage only files this plan names.
- Main chunk growth under 10 kB gzip over 147.77 kB; `ThreeView` stays a separate lazy chunk.
- Lighthouse desktop Performance 100 and Accessibility 100.
- Detail groups are `aria-hidden="true"` and `pointer-events: none`.
- Every symbol stays at least 1 cm inside its box (`INSET = 1`).

## Review Focus

- A box smaller than 4 cm on either side (thin monitor panel, a 1 cm item after clamping): no detail, no negative sizes. Test in Task 1.
- A laptop stood closed-vertical (box about 3 × 33 cm): no key rows drawn sideways. Test in Task 1.
- An item mid-drag: the detail moves with the body (it uses the same shifted shape). Test in Task 2.
- A 90° item: the detail is rotated, not drawn on the straight box, so the chair back still faces away from the desk. Test in Task 1.
- Plan root coarse on a phone, then Export SVG: detail visible in the file. Test in Task 4.

---

### Task 1: Symbol mapping and drawings

**Files:**
- Create: `src/views/plan/symbolFor.ts` (mapping; kept apart from the component for oxlint's `only-export-components`)
- Create: `src/views/plan/ItemDetail.tsx` (drawings)
- Test: `src/views/plan/symbols.test.tsx` (jsdom)

**Interfaces:**
- Produces:
  - `symbolFor.ts`: `export type SymbolName = 'desk-top' | 'leg' | 'tower' | 'mini' | 'laptop' | 'monitor-panel' | 'monitor-stand' | 'chair' | 'under-desk' | 'bookshelf' | 'drawer-unit' | 'wardrobe' | 'armchair' | 'bed'`, `export function symbolFor(b: Pick<SceneBox, 'role' | 'kind'>): SymbolName | null`
  - `ItemDetail.tsx`: `export function ItemDetail({ name, shape, angle }: { name: SymbolName; shape: Quad; angle: number }): JSX.Element | null`, `export const INSET = 1`, `export const MIN_DETAIL_CM = 4`

- [ ] **Step 1: Write the failing tests**

```tsx
describe('symbolFor', () => {
  it('picks workstation parts by role', () => {
    for (const role of ['desk-top', 'leg', 'tower', 'mini', 'laptop', 'monitor-panel', 'monitor-stand', 'chair', 'under-desk'] as const) {
      expect(symbolFor({ role, kind: null })).toBe(role)
    }
  })
  it('picks furniture by kind, one symbol for every bed', () => {
    expect(symbolFor({ role: 'furniture', kind: 'bookshelf' })).toBe('bookshelf')
    expect(symbolFor({ role: 'furniture', kind: 'drawer-unit' })).toBe('drawer-unit')
    expect(symbolFor({ role: 'furniture', kind: 'wardrobe' })).toBe('wardrobe')
    expect(symbolFor({ role: 'furniture', kind: 'armchair' })).toBe('armchair')
    for (const kind of ['bed-single', 'bed-double', 'bed-queen', 'bed-king'] as const) {
      expect(symbolFor({ role: 'furniture', kind })).toBe('bed')
    }
  })
  it('leaves everything else a plain box', () => {
    for (const kind of ['nightstand', 'floor-fan', 'plant'] as const) {
      expect(symbolFor({ role: 'furniture', kind })).toBeNull()
    }
    expect(symbolFor({ role: 'rug', kind: 'rug' })).toBeNull()
    expect(symbolFor({ role: 'wall-item', kind: 'tv' })).toBeNull()
    expect(symbolFor({ role: 'wall-item', kind: 'wall-shelf' })).toBeNull()
    expect(symbolFor({ role: 'wall-feature', kind: null })).toBeNull()
  })
})

describe('ItemDetail', () => {
  // renderIn(el) renders inside <svg>; quadAt(x, y, w, d, angle) builds a shape with turnedRect.
  it.each([0, 90, 15])('turns with the item about its centre at %i°', (angle) => {
    const shape = quadAt(50, 40, 120, 60, angle)
    const c = quadCentre(shape)
    const g = renderIn(<ItemDetail name="desk-top" shape={shape} angle={angle} />).querySelector('g.plan-detail')!
    expect(g.getAttribute('transform')).toBe(`rotate(${angle} ${c.x} ${c.y})`)
    const inner = g.querySelector('svg')!
    expect(Number(inner.getAttribute('width'))).toBeCloseTo(120, 9)
    expect(Number(inner.getAttribute('height'))).toBeCloseTo(60, 9)
    expect(Number(inner.getAttribute('x'))).toBeCloseTo(c.x - 60, 9)
    expect(Number(inner.getAttribute('y'))).toBeCloseTo(c.y - 30, 9)
  })
  it('is hidden from assistive tech, marked for export and named', () => {
    const g = renderIn(<ItemDetail name="chair" shape={quadAt(0, 0, 50, 50, 0)} angle={0} />).querySelector('g.plan-detail')!
    expect(g.getAttribute('aria-hidden')).toBe('true')
    expect(g.hasAttribute('data-export-show')).toBe(true)
    expect(g.querySelector('svg')!.getAttribute('data-symbol')).toBe('chair')
  })
  it.each(ALL_SYMBOLS.map((n) => [n]))('draws %s at least 1 cm inside its box', (name) => {
    for (const [w, d] of [[160, 80], [45, 50], [8, 30]]) {
      const svg = renderIn(<ItemDetail name={name} shape={quadAt(0, 0, w, d, 0)} angle={0} />).querySelector('svg[data-symbol]')
      for (const p of drawnPoints(svg)) {  // rect corners, line ends, circle extents, path M/L/Q/C points
        expect(p.x).toBeGreaterThanOrEqual(INSET - 1e-9)
        expect(p.x).toBeLessThanOrEqual(w - INSET + 1e-9)
        expect(p.y).toBeGreaterThanOrEqual(INSET - 1e-9)
        expect(p.y).toBeLessThanOrEqual(d - INSET + 1e-9)
      }
    }
  })
  it('draws nothing on a box under 4 cm on a side', () => {
    expect(renderIn(<ItemDetail name="monitor-panel" shape={quadAt(0, 0, 60, 3, 0)} angle={0} />).querySelector('g.plan-detail')).toBeNull()
  })
  it('draws no keyboard on a laptop stood on its edge', () => {
    const svg = renderIn(<ItemDetail name="laptop" shape={quadAt(0, 0, 4, 33, 0)} angle={0} />)
    expect(svg.querySelector('.sym-keys')).toBeNull()
  })
  it('draws one pillow under 120 cm wide and two from 120 cm', () => {
    expect(renderIn(<ItemDetail name="bed" shape={quadAt(0, 0, 90, 200, 0)} angle={0} />).querySelectorAll('.sym-pillow')).toHaveLength(1)
    cleanup()
    expect(renderIn(<ItemDetail name="bed" shape={quadAt(0, 0, 120, 200, 0)} angle={0} />).querySelectorAll('.sym-pillow')).toHaveLength(2)
  })
  it('puts the chair back on the +y side, away from the desk', () => {
    const back = renderIn(<ItemDetail name="chair" shape={quadAt(0, 0, 50, 50, 0)} angle={0} />).querySelector('.sym-back')!
    expect(Math.min(...pathYs(back))).toBeGreaterThan(25)
  })
})
```

- [ ] **Step 2: Run** `npx vitest run src/views/plan/symbols.test.tsx` — expect FAIL (module not found).

- [ ] **Step 3: Implement `symbolFor.ts` and `ItemDetail.tsx`**

`symbolFor`: `WorkstationRole` values map to themselves; role `furniture` maps `bookshelf`, `drawer-unit`, `wardrobe`, `armchair`, and the four `bed-*` kinds to `bed`; everything else `null`.

`ItemDetail`: `w, d` from `quadSize(shape)`, centre from `quadCentre(shape)`. Return `null` if `Math.min(w, d) < MIN_DETAIL_CM` or the drawing is `null`. Otherwise:

```tsx
<g className="plan-detail" aria-hidden="true" data-export-show="" transform={`rotate(${angle} ${c.x} ${c.y})`}>
  <svg x={c.x - w / 2} y={c.y - d / 2} width={w} height={d} data-symbol={name}>{drawing}</svg>
</g>
```

A `DRAW: Record<SymbolName, (w: number, d: number) => ReactNode>` table, each drawing inside `[INSET, w − INSET] × [INSET, d − INSET]`, front at +y, using only `rect`, `line`, `circle` and `path` with absolute `M L Q C`. Proportions with caps (exact values are the implementer's, by eye): see the spec's symbol table. Class names tests rely on: `sym-keys` (laptop key rows), `sym-pillow` (each bed pillow), `sym-back` (chair back arc). Laptop returns `null`-keys when `w < 10`. Monitor-panel: one line 1 cm in from the +y edge. Chair: rounded seat `rect` with `rx`, back as a `Q` path in the +y half; no armrests. Monitor-stand: one rounded `rect` inset; no neck.

- [ ] **Step 4: Run** the test file — expect PASS. Then `npm test`, `npm run typecheck`, `npm run lint`.

- [ ] **Step 5: Commit** `feat: plan symbols for workstation parts and common furniture` (stage `symbolFor.ts`, `ItemDetail.tsx`, `symbols.test.tsx`, and the spec and this plan).

### Task 2: Draw the symbols in the plan

**Files:**
- Modify: `src/views/plan/PlanView.tsx` (item group around line 432, workstation parts around line 480)
- Modify: `src/views/plan/PlanView.css`
- Test: `src/views/plan/PlanView.test.tsx`

**Interfaces:**
- Consumes: `symbolFor` (`./symbolFor`), `ItemDetail` (`./ItemDetail`) from Task 1.

- [ ] **Step 1: Write failing tests** in a new `describe('plan symbols')`:
  - `'draws a symbol inside a bookshelf, before its label and its warn outline'`: render a layout with `testItem({ id: 'b', kind: 'bookshelf', w: 80, d: 30 })`; the item button contains `svg[data-symbol="bookshelf"]`; in document order the `.plan-detail` group comes after `.item-body` and before `.item-label`.
  - `'leaves a nightstand and a rug a plain box'`: no `.plan-detail` inside either button.
  - `'draws each workstation part with its own symbol'`: `renderWs()` (demoAfterWs): the workstation contains `svg[data-symbol="desk-top"]`, `"chair"`, `"leg"` and `"tower"`; the chair's `.plan-detail` group immediately follows the `.ws-chair` rect.
  - `'moves the symbol with an item being dragged'`: long-press drag a bookshelf (reuse the touch-drag helpers in this file) and assert the `.plan-detail` transform centre equals the body rect's centre during the drag.
  - `'keeps the ghost layout plain'`: render with `ghost`; `.ghost .plan-detail` is absent.

- [ ] **Step 2: Run** — expect FAIL.

- [ ] **Step 3: Implement.** In the item group, after `<rect … className="item-body" />`: `{name && <ItemDetail name={name} shape={shape} angle={b.angle} />}` with `const name = symbolFor(b)`. In the workstation parts map, wrap each part in a `<Fragment key={p.id}>` holding the existing rect and `ItemDetail` with `p.shape`, `p.angle`. CSS:

```css
.plan .plan-detail { pointer-events: none; }
.plan .plan-detail * { fill: none; stroke: var(--graphite-soft); stroke-width: 0.4; }
```

Monitor panel is filled graphite: give `.plan .plan-detail [data-symbol='monitor-panel'] *` stroke `var(--vellum-raised)`.

- [ ] **Step 4: Run** the PlanView tests, then the full gate (`npm test`, `npm run typecheck`, `npm run lint`).

- [ ] **Step 5: Commit** `feat: draw plan symbols inside items and workstation parts`.

### Task 3: Detail switch by screen scale, always in print

**Files:**
- Modify: `src/views/plan/PlanView.tsx` (props, root `<svg>`), `src/views/plan/PlanView.css`, `src/views/print/PrintSheet.tsx:67-75`
- Modify: `src/views/plan/ItemDetail.tsx` (add the threshold constant)
- Test: `src/views/plan/PlanView.test.tsx`, `src/views/print/PrintSheet.test.tsx`

**Interfaces:**
- Produces: `export const DETAIL_MIN_PX_PER_CM = 0.9` in `ItemDetail.tsx` (start value; Task 5 tuned it to 0.6); `PlanView` prop `detail?: 'auto' | 'always'` (default `'auto'`).

- [ ] **Step 1: Failing tests** (`describe('detail switch')`), each stubbing `SVGSVGElement.prototype.getScreenCTM` to return `{ a: scale } as DOMMatrix` and restoring the file's `() => null` stub after:
  - `'marks the plan coarse below the threshold'`: scale 0.7 → root `svg.plan` has `data-detail="coarse"`.
  - `'marks the plan fine at and above the threshold'`: scale `DETAIL_MIN_PX_PER_CM` and 1.2 → `data-detail="fine"`.
  - `'never goes coarse when detail is always'`: scale 0.5 with `detail="always"` → `"fine"`.
  - `'keeps the symbols in the DOM when coarse'`: scale 0.5 → `svg[data-symbol]` still present.
  - PrintSheet: `'prints the plan with detail'`: with the stub at 0.5, the print sheet's plan `svg.plan` has `data-detail="fine"`.

- [ ] **Step 2: Run** — expect FAIL.

- [ ] **Step 3: Implement.** In `PlanView`: a `useRef<SVGGElement | null>` on the grid `<g>`, `const pxPerCm = useScreenScale(gridRef)`, root attribute `data-detail={detail === 'always' || pxPerCm >= DETAIL_MIN_PX_PER_CM ? 'fine' : 'coarse'}`. CSS: `.plan[data-detail='coarse'] .plan-detail { display: none; }`. `PrintSheet` passes `detail="always"`.

- [ ] **Step 4: Run** the full gate.

- [ ] **Step 5: Commit** `feat: hide plan symbols when the plan is drawn too small to read them`.

### Task 4: Export keeps the detail

**Files:**
- Modify: `src/ui/exportDrawing.ts` (`serializeSvg`)
- Test: `src/ui/exportDrawing.test.ts`

- [ ] **Step 1: Failing tests:**
  - `'shows hidden detail in the exported drawing'`: from `planSvg()`, set `style.display = 'none'` on every `[data-export-show]` in the live SVG (jsdom loads no CSS, so this stands in for the coarse rule); `serializeSvg`'s output contains `data-symbol="desk-top"` and no `display:none` / `display: none`.
  - Inline strokes on symbol children can't be unit-tested (jsdom loads no CSS, so computed `stroke` is empty); Task 5 checks them in a real exported file.

- [ ] **Step 2: Run** — expect FAIL.

- [ ] **Step 3: Implement.** After the inlining loop, for each clone element matching `[data-export-show]`, remove the `display` declaration from its `style` attribute (drop the attribute if it ends up empty). Keep `data-export-show` and `data-symbol` in the output.

- [ ] **Step 4: Run** the full gate.

- [ ] **Step 5: Commit** `fix: export and PNG include plan symbols even when the screen hides them`.

### Task 5: Browser check, threshold, budget

No commit unless the threshold changes (then: update `DETAIL_MIN_PX_PER_CM` and its test values, commit `tune: plan symbol threshold`).

- [ ] **Step 1:** `npm run dev`; open the app in the built-in browser at desktop width. Read `svg.plan.getScreenCTM().a` for the small office and the bedroom presets. Screenshot.
- [ ] **Step 2:** Resize to 360 px wide; read the scale; screenshot. Pick the threshold by eye between the two and record why.
- [ ] **Step 3:** Turn a bookshelf to 90° and 15° and a workstation to 15°; select each; check the focus outline isn't covered. Run compare; the ghost stays plain. Open the print preview and an exported SVG (inspect its markup for `data-symbol` with inline strokes).
- [ ] **Step 4:** `npm run build`; record main chunk raw and gzip against 487.16 / 147.77 kB and that `ThreeView-*.js` is still separate. `npx vite preview` (installed), Lighthouse desktop: Performance and Accessibility 100.
- [ ] **Step 5:** Report; detach the worktree (leave the branch).
