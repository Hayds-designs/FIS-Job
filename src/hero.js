/* Hero gradient motion.
 * Each blob is driven per-frame with two things combined:
 *   1. a constant sine/cosine drift, so the gradient is ALWAYS moving; and
 *   2. a cursor "warp" — blobs are pushed away from the pointer with a
 *      distance falloff, so moving the cursor visibly displaces/warps the
 *      gradient it passes through (no separate glow follows the cursor). */
const hero = document.getElementById("hero");
const bg = document.getElementById("hero-bg");

if (hero && bg) {
  const blobs = [...bg.querySelectorAll(".blob")];

  // Per-blob drift (amplitude in vmax, angular speed in rad/ms, phase) + warp
  // responsiveness + a gentle breathing scale.
  const P = [
    { ax: 10, ay: 8, sx: 0.00040, sy: 0.00050, phx: 0.0, phy: 1.7, warp: 1.0, scA: 0.10, scS: 0.00026, scP: 0.4 },
    { ax: 12, ay: 7, sx: 0.00034, sy: 0.00044, phx: 2.1, phy: 0.6, warp: 0.8, scA: 0.09, scS: 0.00022, scP: 2.1 },
    { ax: 9, ay: 11, sx: 0.00046, sy: 0.00038, phx: 4.0, phy: 3.2, warp: 1.25, scA: 0.11, scS: 0.00030, scP: 3.4 },
  ];
  const WARP_RADIUS = 0.5; // × the larger viewport dimension
  const WARP_STRENGTH = 9; // vmax of push at the pointer

  let vmaxPx = 1, radiusPx = 1, strengthPx = 1;
  const baseCenters = [];
  function measure() {
    vmaxPx = Math.max(window.innerWidth, window.innerHeight) / 100;
    radiusPx = WARP_RADIUS * Math.max(window.innerWidth, window.innerHeight);
    strengthPx = WARP_STRENGTH * vmaxPx;
    blobs.forEach((b, i) => {
      const prev = b.style.transform;
      b.style.transform = "none"; // read the un-transformed base centre
      const r = b.getBoundingClientRect();
      baseCenters[i] = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      b.style.transform = prev;
    });
  }
  measure();
  window.addEventListener("resize", measure);

  let tcx = window.innerWidth / 2, tcy = window.innerHeight / 2;
  let cx = tcx, cy = tcy, hasCursor = false;
  hero.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      tcx = e.clientX;
      tcy = e.clientY;
      hasCursor = true;
    },
    { passive: true }
  );
  hero.addEventListener("pointerleave", () => {
    hasCursor = false;
  });

  // --- Scroll reveal: the job section rises over the pinned hero with a
  // domed ("top of a circle") top edge that flattens as it fills the page,
  // nudging the hero content up as it comes in. ---
  const job = document.querySelector(".job");
  const heroContent = hero.querySelector(".hero__content");
  const ARC_MAX = 0.25; // dome height as a fraction of the viewport, at entry
  const HERO_PUSH = 70; // px the hero content lifts as the section arrives

  function revealFrame() {
    if (!job) return;
    const vh = window.innerHeight;
    const top = job.getBoundingClientRect().top;
    const p = Math.max(0, Math.min(1, 1 - top / vh)); // 0 entering → 1 filled
    // Apply the dome for the whole reveal (incl. p≈0, still below the fold) so
    // there's never a frame of the flat full-width edge before it curves.
    if (p >= 0.999) {
      job.style.clipPath = "none"; // flat top once settled
    } else {
      const w = job.offsetWidth;
      const h = job.offsetHeight;
      // Shallower dome on narrow screens (a full-height arc over a narrow
      // width otherwise reads as a severe point).
      const arcMax = window.innerWidth < 768 ? 0.1 : ARC_MAX;
      const arc = (1 - p) * arcMax * vh;
      // Flat-bottomed shape with a curved top that peaks at the centre.
      job.style.clipPath = `path('M 0 ${arc.toFixed(1)} Q ${(w / 2).toFixed(1)} ${(-arc).toFixed(1)} ${w.toFixed(1)} ${arc.toFixed(1)} L ${w.toFixed(1)} ${h} L 0 ${h} Z')`;
    }
  }

  const start = performance.now();
  const tick = (now) => {
    const t = now - start;
    cx += (tcx - cx) * 0.08;
    cy += (tcy - cy) * 0.08;
    revealFrame();

    blobs.forEach((b, i) => {
      const p = P[i];
      const dx = Math.sin(t * p.sx + p.phx) * p.ax * vmaxPx;
      const dy = Math.cos(t * p.sy + p.phy) * p.ay * vmaxPx;
      const sc = 1 + Math.sin(t * p.scS + p.scP) * p.scA;

      let wx = 0, wy = 0;
      if (hasCursor) {
        const bx = baseCenters[i].x + dx;
        const by = baseCenters[i].y + dy;
        const vx = bx - cx, vy = by - cy;
        const dist = Math.hypot(vx, vy) || 0.001;
        const falloff = Math.max(0, 1 - dist / radiusPx);
        const push = falloff * falloff * strengthPx * p.warp;
        wx = (vx / dist) * push;
        wy = (vy / dist) * push;
      }

      b.style.transform = `translate(${(dx + wx).toFixed(1)}px, ${(dy + wy).toFixed(1)}px) scale(${sc.toFixed(3)})`;
    });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
