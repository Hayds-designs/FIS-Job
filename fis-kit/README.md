# FIS visual-language kit

The reusable half of the FIS job-page build: brand tokens, type scale, and five
components. **Visual language only** — none of the scroll choreography (pinned
carousels, gooey dot grids, scrollytelling) came across.

Vanilla Vite + plain ES modules. No framework, no build config.

## Getting started

```bash
npm install
npm run dev      # demo page at localhost:5173
npm run build    # must complete with zero warnings
```

`index.html` is a demo page exercising every component. It's also the **wiring
reference** — the markup there is what each component expects. Strip it out once
you've got your own page.

## What's in here

| File | What |
|---|---|
| `src/tokens.css` | Fonts, brand palette, `--gutter`, base reset. **Import first.** |
| `src/type.css` | The type scale as `.t-*` classes |
| `src/components.css` | Cursor, anchored CTA, nav arrows, apply pill, label + counter |
| `src/overlay.css` + `overlay.js` | **Opt-in** slide-up panel + form |
| `src/cursor.js` | Custom cursor. Side-effect import + exports two helpers |
| `src/cta.js` | Anchored contextual CTA |
| `src/hero-gradient.js` | WebGL mesh gradient. Zero dependencies |

## Required DOM hooks

Components find their own markup — there's no manual wiring beyond the two
`init` calls in `main.js`.

**Custom cursor** — put `data-cursor-label="…"` on anything. The pill expands
and shows that text.

```html
<a href="#" data-cursor-label="View location">…</a>
```

Its label goes white inside `.hero`. That selector is hardcoded in
`cursor.js` (`t.closest(".hero")`) — change it to match your own dark sections.

**Anchored CTA** — needs this exact markup once per page:

```html
<button id="anchor-cta" aria-label="Contextual action">
  <span class="anchor-cta__label"><span class="anchor-cta__text"></span></span>
</button>
```

Then label each section. `cta.js` picks whichever is at the reading line (78%
down the viewport) and rolls the label over; between sections it shrinks to a
dot.

```html
<section data-cta="Apply now" data-cta-target="apply">
```

`data-cta-target` is either an element `id` to smooth-scroll to, or the literal
`apply`, which dispatches an `open-apply` event instead.

**Hero gradient** — `<div id="hero-gradient"></div>`, absolutely positioned to
fill its parent. Silently no-ops if the element is absent.

**Overlay** — any `[data-apply-close]` inside `.apply-overlay` closes it, as
does Escape. Opened by the `open-apply` event.

## Two things to know

**1. The font is a TRIAL file.** `RoobertCollectionVF-TRIAL.woff2` is the only
face available, and all three `@font-face` weights point at it. **Resolve
licensing before anything client-facing.** When you have the licensed static
faces, drop them in `public/fonts/` and add them as the first `src` entry of
each rule in `tokens.css` — there's a comment marking the spot.

**2. The nav arrows ship position-neutral.** In the source project they were
absolutely positioned against a specific card image inset. Here `.nav-buttons`
is a plain flex row; you place it. `index.html` shows the pattern.

## Deliberately excluded

The scroll choreography (~900 lines of JS coupled to matching CSS), plus
`lenis` and `swiper` — the first was a dead dependency in the source project,
the second only served the carousel.

## Conventions

`CLAUDE.md` holds the conventions and a short list of CSS traps that cost real
debugging time in the source project. Worth reading before extending this —
especially if you're pointing Claude Code at it.
