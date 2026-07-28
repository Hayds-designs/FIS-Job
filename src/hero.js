/* Hero: the gradient itself is the gradflow WebGL mesh (mounted in
 * hero-gradient.js); here we drive the curved-bottom warp on scroll. */
const hero = document.getElementById("hero");

if (hero) {
  initCurve();
}

/* ---- Curved-bottom warp: on scroll, the pin's bottom edge arcs up (revealing
 * the offwhite behind → seamless into the job) as the hero exits. ---- */
function initCurve() {
  const pin = hero.querySelector(".hero__pin");
  if (!pin) return;
  const START_ARC = 0.03; // slight bend at load, so it peeks (scroll hint)
  const MAX_ARC = 0.105; // centre rise as a fraction of the viewport, fully scrolled

  let pending = false;
  const onScroll = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const range = hero.offsetHeight - window.innerHeight;
      const top = hero.getBoundingClientRect().top;
      const p = range > 0 ? Math.max(0, Math.min(1, -top / range)) : 0;
      const w = pin.clientWidth;
      const h = pin.clientHeight;
      // Always curved (peek at rest), deepening toward MAX_ARC as it scrolls.
      const arc = (START_ARC + p * (MAX_ARC - START_ARC)) * window.innerHeight;
      pin.style.clipPath = `path('M 0 0 L ${w} 0 L ${w} ${h} Q ${(w / 2).toFixed(1)} ${(h - 2 * arc).toFixed(1)} 0 ${h} Z')`;
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();
}
