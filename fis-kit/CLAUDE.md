# Conventions for this project

Extracted from the FIS job-page build. Read `README.md` first for what the kit
contains and how components wire up.

## House style

- **Vanilla.** Plain ES modules, no framework, no build config. Keep it that way
  unless there's a real reason not to.
- **Comments explain WHY, not what.** The source project's CSS is unusually
  well-commented and that's deliberate — several rules look arbitrary or
  wrong-headed until you know what they're working around (see the traps below).
  If you find yourself writing a rule that looks odd, leave the reason.
- **Tokens over literals.** Colours come from `--fis-*`, never a hex literal.
  Horizontal page inset is `--gutter`, never a hardcoded `16px`.
- **Type is fluid.** Every size is `clamp(min, Xvw, max)`. When changing one,
  shift *all three* bounds so the whole curve moves — changing only the max
  leaves small screens untouched and vice versa.
- **British English** in copy.

## Non-obvious traps

Every one of these cost real debugging time. None are guessable from reading the
code.

### 1. Never drive a transitioned `transform` from an unregistered custom property

```css
/* BROKEN: Chrome serves a stale matrix that stops tracking --stack */
.card { transform: translateX(calc(var(--stack) * 8px)); transition: transform .5s; }
```

Substitution of an unregistered property is a raw token swap that doesn't
reliably re-trigger the transition. The computed transform silently detaches
from the property — cards render at arbitrary offsets, or not at all. Fix by
registering it, which also makes it genuinely animatable:

```css
@property --stack { syntax: "<number>"; inherits: false; initial-value: 0; }
```

### 2. Scrolling fires no pointer events

The page moves under a stationary mouse and `clientX/clientY` never change, so
nothing fires. Any hover-driven effect goes stale: a cursor label keeps showing
the old text, a proximity effect stays cold until you twitch the mouse.

`cursor.js` exports two helpers for this:

- `getPointer()` → `{ x, y, known }` — last known viewport position. `known` is
  false until the mouse has moved at least once.
- `refreshCursor()` — re-resolves the pill against whatever is under the pointer
  now. **Call it whenever you add or remove a `data-cursor-label`.**

For scroll-linked hover effects, re-resolve on scroll using `getPointer()` plus
`document.elementFromPoint()` — the latter respects overlays, which raw
bounding-box maths does not.

### 3. Absolute offsets resolve against the padding box

`left`/`bottom` on an absolutely positioned child are measured from the parent's
padding box, so the parent's own `padding` does **not** add to them. A card with
`padding: 4rem` and a child at `bottom: 1rem` puts that child 1rem from the card
edge, not 5rem.

### 4. Negative-`z-index` pseudo-elements paint above the background, below the content

This is the whole trick behind `.nav-btn`'s white hover fill: `::before` at
`z-index: -1` covers the element's own frosted-glass background while staying
*behind* the arrow glyph. Remove the negative z-index "for clarity" and the fill
covers the arrow. Don't tidy it away.

### 5. Grid-stacked panels need explicit `align-items`

When several panels share one cell (`grid-area: 1 / 1`) to cross-fade, the cell
sizes to the **tallest** one and every panel stretches to that height. Whatever
`align-items` you set then positions each panel's content within the tallest
panel's box — so `center` makes short content drift toward the middle while long
content sits still. Set `flex-start` or `flex-end` explicitly.

### 6. Measure the active element, not the first one

Related to the above: inactive cross-fade panels usually carry an offset
transform (`translateY(16px)`). Measuring one of those for layout gives you a
number that's wrong by exactly that offset. Always measure the element that's
currently visible.

### 7. Cascade order carries meaning

The mobile-gutter block sits **last** in the source stylesheet on purpose: it
must win over earlier, wider-breakpoint media queries that still match at those
widths. Same-specificity rules resolve by order. Don't reorder blocks to "group
things logically" without checking what that breaks.

## Responsive

- `--gutter: 16px` is the single horizontal inset at ≤768px. Apply it with
  `padding-inline` / `margin-inline` so vertical rhythm is untouched.
- Breakpoints in use: **768px** (mobile) and **820px** (where two-column layouts
  stack). The source project used both; pick one and stick to it if you can.
- Hide cursor-driven affordances on touch via `@media (hover: none)`, and gate
  pointer logic in JS with `matchMedia("(hover: hover)")`.
