/* Gooey dot-hover canvas for the CTA banner.
 * A quiet grid of small dots; near the cursor they grow and shift toward
 * brand green, and a CSS blur+contrast filter fuses nearby dots into soft
 * blobs (the "gooey" merge). Dots ease back to rest when the cursor leaves.
 *
 * ---- Tuning constants (adjust these) ---------------------------------- */
const DOT_SPACING = 26; // px between dots (smaller = denser grid)
const BASE_RADIUS = 5; // resting dot radius (quiet texture)
const MAX_RADIUS = 10; // radius of a dot right under the cursor
const HOVER_RADIUS = 120; // px falloff — how far the cursor's influence reaches
const EASE = 0.15; // grow/shrink smoothing (higher = snappier)
const BLUR = 3; // px canvas blur — the "spread" of the gooey merge
const CONTRAST = 13; // canvas contrast — how hard the blobs fuse
const REST_COLOR = "#3d3f6b"; // muted navy-grey at rest
const HOVER_COLOR = "#4bcd3e"; // brand green under the cursor
const BG_COLOR = "#ffffff"; // canvas fill (must match the section background)
/* ---------------------------------------------------------------------- */

const hexToRgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const REST = hexToRgb(REST_COLOR);
const HOVER = hexToRgb(HOVER_COLOR);

export function initCtaDots(section) {
  if (!section) return;
  const canvas = section.querySelector(".cta-banner__dots");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The gooey merge — a CSS filter on the canvas, not per-dot opacity.
  canvas.style.filter = `blur(${BLUR}px) contrast(${CONTRAST})`;

  let w = 0, h = 0, dots = [], mx = -9999, my = -9999, running = false;

  function build() {
    const r = section.getBoundingClientRect();
    w = r.width;
    h = r.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    dots = [];
    const cols = Math.max(1, Math.round(w / DOT_SPACING));
    const rows = Math.max(1, Math.round(h / DOT_SPACING));
    const gx = w / cols;
    const gy = h / rows;
    for (let iy = 0; iy <= rows; iy++) {
      for (let ix = 0; ix <= cols; ix++) {
        dots.push({ x: ix * gx, y: iy * gy, radius: BASE_RADIUS, t: 0 });
      }
    }
    render(); // static draw (also the reduced-motion path)
  }

  function render() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, w, h);
    let active = false;
    for (const d of dots) {
      if (!reduce) {
        let prox = 0;
        const dist = Math.hypot(d.x - mx, d.y - my);
        if (dist < HOVER_RADIUS) {
          prox = 1 - dist / HOVER_RADIUS;
          prox *= prox; // ease the falloff
        }
        const target = BASE_RADIUS + (MAX_RADIUS - BASE_RADIUS) * prox;
        d.radius += (target - d.radius) * EASE;
        d.t += (prox - d.t) * EASE;
        if (Math.abs(d.radius - BASE_RADIUS) > 0.05 || d.t > 0.01) active = true;
      }
      const cr = Math.round(REST[0] + (HOVER[0] - REST[0]) * d.t);
      const cg = Math.round(REST[1] + (HOVER[1] - REST[1]) * d.t);
      const cb = Math.round(REST[2] + (HOVER[2] - REST[2]) * d.t);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    return active;
  }

  function loop() {
    const active = render();
    if (active || mx > -9999) requestAnimationFrame(loop);
    else running = false; // idle — stop the loop until the next pointer move
  }
  function start() {
    if (!running && !reduce) {
      running = true;
      requestAnimationFrame(loop);
    }
  }

  section.addEventListener(
    "pointermove",
    (e) => {
      const r = section.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      start();
    },
    { passive: true }
  );
  section.addEventListener("pointerleave", () => {
    mx = -9999;
    my = -9999;
    start();
  });
  window.addEventListener("resize", build);
  build();
}
