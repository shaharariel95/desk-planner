# Drafting table restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle Desk Planner as a drawing sheet on a drafting table (direction A), with a grouped toolbar, passing checks folded away, and a highlighter on the selected item.

**Architecture:** Mostly CSS in `src/index.css`, `src/ui/app.css`, `src/ui/Onboarding.css` and `src/views/plan/PlanView.css`. Markup changes are limited to a paper wrapper and the moved hint line in `App.tsx`, the toolbar groups in `Toolbar.tsx`, and a disclosure for passing checks in `ChecksList.tsx`.

**Tech Stack:** React 19, TypeScript strict, Vitest + Testing Library + axe-core, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-20-drafting-table-restyle-design.md`

## Global Constraints

- Tokens, exact: `--vellum #E3E8E6`, `--sheet #FBFCFA`, `--graphite #2B3036`, `--ink #1F4E79`, `--redline #B3261E`, `--ochre #8A5A00`, `--highlighter #F4D35E`. `--focus` becomes `var(--ink)`.
- No new fonts, no new dependencies, no new features beyond folding passing checks.
- Lines in drawings stay ruled; nothing sketchy.
- No decorative shadows, rounded cards or gradients. The sheet may have one paper-edge shadow.
- A status is never told by colour alone; every control stays labelled and keyboard operable; focus visible.
- Lighthouse Accessibility, Best Practices, SEO stay 100 (desktop and mobile); `public/_headers` unchanged.
- Exports and print keep today's behaviour.
- Every `if` has braces; comments 2 lines max; Edit tool for source edits.
- Each commit gated on `npm test`, `npm run typecheck`, `npm run lint`.

## Review Focus

- A check that turns from pass to fail while passes are folded must appear in the open list at once and still be announced.
- Zero passing checks, or only passing checks: no "Show 0" button and no empty list.
- Disabled quiet buttons (Redo at start, Export on the 3D tab) must still read as disabled.
- A selected item that also has a redline must show both the highlighter and the redline.
- The blue Share button's focus ring must stay visible against the button and the header.

---

### Task 1: Tokens and the drawing sheet

**Files:**
- Modify: `src/index.css` (tokens), `src/ui/app.css` (`.app-header`, `.sheet`, `.sheet-drawing`, `.view-tabs`, `.sheet-footer`, `.title-block`, `.as-text`, dialogs, `.panel`)
- Modify: `src/App.tsx` (paper wrapper, hint line)
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: CSS custom properties `--sheet`, `--ink`, `--highlighter` used by Tasks 2–5; class `.paper` wrapping the drawing and the title block; class `.sheet-hint` for the moved help line.

- [ ] **Step 1: Write the failing test** in `src/App.test.tsx`, a new `describe('drawing sheet')`:

```tsx
it('puts the drawing and its title block on one sheet, with the hint below it', () => {
  render(<App />)
  const paper = screen.getByRole('tabpanel').closest('.paper')
  expect(paper).not.toBeNull()
  expect(paper!.contains(screen.getByLabelText('Drawing details'))).toBe(true)
  const hint = screen.getByText(/Drag furniture on the plan/)
  expect(hint.closest('header')).toBeNull()
})
```

- [ ] **Step 2: Run it** — `npx vitest run src/App.test.tsx -t "one sheet"`. Expected: FAIL (`paper` is null).
- [ ] **Step 3: Markup.** In `App.tsx`, wrap the `sheet-drawing` div and the `TitleBlock` in `<div className="paper">`; the title block becomes the paper's last child, full width. Move "Layout as text" `<details>` out of the paper, after it. Move the hint `<p>` from the header to just after the paper, with `className="sheet-hint"`. Remove `.sheet-footer` if it is left empty (and its CSS).
- [ ] **Step 4: Tokens and CSS.** Set the tokens above in `index.css` (keep `--vellum-raised` for form fields; body background `--vellum`). `.paper`: `--sheet` background, 1px `#C9D1CE` border, one shadow `0 14px 30px -18px rgb(43 48 54 / 0.45)`. Title block: one row of five cells along the paper's bottom edge, 1.5px graphite top rule, wraps to two rows under 767px. Tabs: text tabs on the table, active tab `--ink` with a 3px underline. Header bottom rule 1px `#C9D1CE`. Dialogs and `.status-message` on `--sheet`. Height of `.sheet-drawing` keeps the plan fitting the viewport at 1280×800 with the title block visible.
- [ ] **Step 5: Run it** — same command. Expected: PASS. Then `npm test`, typecheck, lint. Expected: all green.
- [ ] **Step 6: Browser check** at 1280×800 and 360×800 (dev server): plan, elevations and 3D tabs each sit on the paper with the title block visible; no overflow.
- [ ] **Step 7: Commit** — `git commit -m "style: the drawing sits on a sheet on the drafting table"`

### Task 2: Toolbar grouping

**Files:**
- Modify: `src/ui/Toolbar.tsx`, `src/ui/app.css` (`.toolbar`, new `.tool-group`, `button.primary`, `button.quiet` reuse)
- Test: `src/ui/mobile.test.tsx` (wide and phone)

**Interfaces:**
- Consumes: `--ink` from Task 1.
- Produces: groups `role="group"` named `History` and `File`; `button.primary` class; `button.icon` class for icon-only buttons.

- [ ] **Step 1: Write the failing tests** in `src/ui/mobile.test.tsx`:

```tsx
it('groups the toolbar on larger screens', () => {
  phone(false)
  render(<App />)
  const toolbar = screen.getByRole('group', { name: 'Plan actions' })
  expect(within(toolbar).getAllByRole('button')[0]!.textContent).toBe('New plan')
  const history = within(toolbar).getByRole('group', { name: 'History' })
  expect(within(history).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Undo', 'Redo'])
  const file = within(toolbar).getByRole('group', { name: 'File' })
  expect(within(file).getAllByRole('button').map((b) => b.textContent)).toEqual(['Save file', 'Export SVG', 'Export PNG', 'Print'])
  expect(within(file).getByLabelText('Open file')).toBeTruthy()
  expect(within(toolbar).getByRole('button', { name: 'Share' }).classList.contains('primary')).toBe(true)
})

it('keeps the history pair and Share outside More on phones', () => {
  phone(true)
  render(<App />)
  const toolbar = screen.getByRole('group', { name: 'Plan actions' })
  expect(within(toolbar).getByRole('group', { name: 'History' })).toBeTruthy()
  expect(within(toolbar).getByRole('button', { name: 'Share' })).toBeTruthy()
  expect(within(toolbar).queryByRole('group', { name: 'File' })).toBeNull()
})
```

- [ ] **Step 2: Run them** — `npx vitest run src/ui/mobile.test.tsx`. Expected: FAIL (no History group).
- [ ] **Step 3: Implement.** Order: New plan (wide only), a flexible spacer, History group (Undo, Redo as `button.icon` with `aria-label` and `title`, inline stroke SVG, `aria-hidden`, keeping their `aria-keyshortcuts`), File group (wide only: Save file, Open file label, Export SVG, Export PNG, Print as `button.quiet`; the `.file-button` label styled to match), Share as `button.primary`. Phone keeps History, Share, More; the More menu holds New plan and the file actions as today.
- [ ] **Step 4: CSS.** `button.primary`: `--ink` background and border, white text. `button.icon`: 2.5rem square, `--vellum-raised` background, `#A9B3AF` border; the pair joins into one segmented control. Quiet disabled buttons: `--graphite-soft` text and `opacity: 0.55`, no filled background. Focus ring on `button.primary`: `outline-color: var(--graphite)` so it shows against the blue.
- [ ] **Step 5: Run** the tests, then `npm test`, typecheck, lint. Expected: green. Update any existing test that found Undo/Redo by text content rather than by name, and ledger it.
- [ ] **Step 6: Browser check** at 1280 and 360: Redo disabled at start and Export disabled on 3D both look disabled; Tab order is New plan, Undo, Redo, file actions, Share; focus ring visible on Share.
- [ ] **Step 7: Commit** — `git commit -m "style: group the toolbar, with Share as the one primary action"`

### Task 3: Fit checks as markup, passes folded

**Files:**
- Modify: `src/ui/ChecksList.tsx`, `src/ui/app.css` (`.check-item` and friends)
- Create: `src/ui/ChecksList.test.tsx`
- Modify if needed: `src/ui/a11y.test.tsx:134`

**Interfaces:**
- Consumes: `checkSummary`, `formatCheckValue`, `STATUS_WORD`, `announceChanges` (unchanged).
- Produces: a disclosure button labelled `Show N passing checks` / `Hide passing checks`, `aria-expanded`, `aria-controls` pointing at the passing list.

- [ ] **Step 1: Write the failing tests** in `src/ui/ChecksList.test.tsx` (`// @vitest-environment jsdom`), with `const checks = runChecks(resolveScene(presetById('small-office-after').layout()))` and `const passing = checks.filter((c) => c.status === 'pass').length`:

```tsx
it('shows failures and warnings, and folds the passing checks', () => {
  render(<ChecksList checks={checks} units="cm" />)
  expect(screen.getAllByText('Warning:').length).toBe(checks.filter((c) => c.status === 'warn').length)
  expect(screen.queryByText('Pass:')).toBeNull()
  const show = screen.getByRole('button', { name: `Show ${passing} passing checks` })
  expect(show.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(show)
  expect(screen.getAllByText('Pass:').length).toBe(passing)
  const hide = screen.getByRole('button', { name: 'Hide passing checks' })
  expect(hide.getAttribute('aria-expanded')).toBe('true')
  expect(document.getElementById(hide.getAttribute('aria-controls')!)).not.toBeNull()
})

it('has no fold button when nothing passes, and no empty list when everything passes', () => {
  const failing = checks.map((c) => ({ ...c, status: 'fail' as const }))
  const { container, rerender } = render(<ChecksList checks={failing} units="cm" />)
  expect(screen.queryByRole('button', { name: /passing/ })).toBeNull()
  rerender(<ChecksList checks={checks.map((c) => ({ ...c, status: 'pass' as const }))} units="cm" />)
  expect(container.querySelectorAll('ul:empty').length).toBe(0)
  expect(screen.getByRole('button', { name: `Show ${checks.length} passing checks` })).toBeTruthy()
})

it('shows a check that starts failing while passes are folded, and announces it', () => {
  const { rerender } = render(<ChecksList checks={checks} units="cm" />)
  const first = checks.find((c) => c.status === 'pass')!
  rerender(<ChecksList checks={checks.map((c) => (c === first ? { ...c, status: 'fail' as const } : c))} units="cm" />)
  expect(screen.getAllByText('Fail:').length).toBe(1)
  expect(document.querySelector('[aria-live]')!.textContent).toBe(`Fail: ${first.title}.`)
})
```

- [ ] **Step 2: Run them** — `npx vitest run src/ui/ChecksList.test.tsx`. Expected: FAIL (no fold button).
- [ ] **Step 3: Implement.** Split `sorted` into open (fail, warn) and passing. Render the open list only when it has items; render the button and, when expanded, the passing `<ul id={useId()}>` only when there are passes. Fold state is local `useState(false)`.
- [ ] **Step 4: CSS.** Check items lose the white card: no background, a 1px `#C9D1CE` rule between items. Fail and warn keep their colour on the icon and status word; the warning icon gets a dashed ring, the failure icon a solid redline ring. The fold button is `button.quiet` with a check icon and the label.
- [ ] **Step 5: Run** the tests, then `npm test`, typecheck, lint. If `a11y.test.tsx:134` now fails because the shown layout's checks are all passing, click the Show button in that test first and ledger the change.
- [ ] **Step 6: Browser check:** the panel and the phone sheet; fold and unfold by keyboard; axe clean.
- [ ] **Step 7: Commit** — `git commit -m "feat: fold passing fit checks behind a Show button"`

### Task 4: Selection highlighter and wordmark

**Files:**
- Modify: `src/views/plan/PlanView.css` (`.item.selected`, `.workstation.selected`), `src/ui/app.css` and `src/ui/Onboarding.css` (h1 wordmark)

**Interfaces:**
- Consumes: `--highlighter`, `--ink` from Task 1.

- [ ] **Step 1: Highlighter.** `.plan .item.selected .item-body` and `.plan .workstation.selected .ws-desk-top`: `fill: var(--highlighter)`, stroke `--ink` 1.8 as today. Focus without selection keeps the outline only. Redline marks draw above items already; confirm they stay above.
- [ ] **Step 2: Wordmark.** A dimension line under the `h1` in the app header and the wizard header, CSS only (`::after`: end ticks as side borders, a centred 1px line), in `--graphite-soft`, no markup change, so the heading's accessible name is unchanged.
- [ ] **Step 3: Run** `npm test`, typecheck, lint. Expected: green (CSS only; jsdom cannot see it).
- [ ] **Step 4: Browser check** (this is the verification for this task): computed `fill` of a selected item is `rgb(244, 211, 94)`; a selected item overlapping another shows both highlighter and redline; graphite label on the highlighter passes 4.5:1; export SVG of a selected item, then print, behave as today apart from the colour.
- [ ] **Step 5: Commit** — `git commit -m "style: highlighter on the selected item and a dimensioned wordmark"`

### Task 5: Wizard, dialogs, phone, checks and screenshots

**Files:**
- Modify: `src/ui/Onboarding.css`, `src/ui/app.css` (phone media query, dialogs, `.preset`)
- Modify: `docs/screenshots/*.png` (all six), `README.md` only if a caption no longer matches

- [ ] **Step 1: Wizard and dialogs.** The wizard step, the New plan dialog and the share dialog use `--sheet` with the paper border and shadow; Next/Finish and the dialogs' main button use `button.primary`; Skip and Cancel use `button.quiet`.
- [ ] **Step 2: Phone.** At 360×800: header wraps cleanly, the bottom sheet uses `--sheet`, the More menu uses `--sheet` with the paper border.
- [ ] **Step 3: Run** `npm test`, typecheck, lint. Expected: green.
- [ ] **Step 4: Checks.** Contrast of every token pair the spec lists, computed in the browser; production build + preview; CSP: no violations on load, 3D, export and print; Lighthouse desktop and mobile, wizard and workspace, 100/100/100; keyboard walkthrough of wizard → workspace → New plan → Share.
- [ ] **Step 5: Screenshots.** Retake the six README screenshots at the same sizes and states as before (plan, elevations, 3d, compare, mobile, onboarding).
- [ ] **Step 6: Commit** — `git commit -m "style: wizard, dialogs and phone on the sheet; new screenshots"`
