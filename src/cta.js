/* Anchored contextual CTA (adapted from the anchored-cta-prototype).
 * A device fixed at the bottom-centre: a dot in the gaps, expanding into a
 * labelled pill whose text changes to match the section at the reading line.
 * The label rolls over when moving straight from one section to another. */
export function initAnchoredCTA() {
  const cta = document.getElementById("anchor-cta");
  if (!cta) return;
  const textEl = cta.querySelector(".anchor-cta__text");
  const sections = [...document.querySelectorAll("section[data-cta]")];
  if (!sections.length) return;

  // Where the device conceptually "reads" the page (near the bottom).
  const readingLine = () => window.innerHeight * 0.78;

  let current = null;
  let currentLabel = null;
  let rollTimer = null;
  /* The last label the pill actually displayed. Unlike currentLabel this is NOT
   * cleared when the pill shrinks to a dot, so it can answer "has the text
   * changed?" across a gap — scrolling out of a section and back into one with
   * the same label is not a text change and must not re-trigger the shimmer. */
  let lastLabel = null;

  // Roll the current label up and out, bring the next up from below.
  function rollText(newText) {
    if (rollTimer) clearTimeout(rollTimer);
    textEl.classList.remove("at-bottom");
    textEl.classList.add("roll-out");
    rollTimer = setTimeout(() => {
      textEl.textContent = newText;
      textEl.classList.remove("roll-out");
      textEl.classList.add("at-bottom"); // jump below, no transition
      void textEl.offsetWidth; // reflow
      textEl.classList.remove("at-bottom"); // animate up into place
      rollTimer = null;
      // New text is in place — mark the change with one sweep. Unless a gap was
      // reached during the roll and the pill is already shrinking: a bare dot
      // has no text to advertise.
      if (cta.classList.contains("expanded")) attract();
    }, 260);
  }

  /* Attract sweep: the hover glow, run across the pill under its own steam so
   * the pill announces itself. Fires on two events only — the pill's first
   * appearance and each change of its text — never on a loop. The class comes
   * off at animationend (pseudo-element animations report on the originating
   * element) so it can be re-armed for the next change. */
  let attractEnd = null;
  function attract() {
    // Re-arm cleanly if a previous sweep is still running: drop the class,
    // force a reflow, put it back, or the animation would not restart.
    if (attractEnd) cta.removeEventListener("animationend", attractEnd);
    cta.classList.remove("is-attract");
    void cta.offsetWidth;
    cta.classList.add("is-attract");
    attractEnd = () => {
      cta.classList.remove("is-attract");
      attractEnd = null;
    };
    cta.addEventListener("animationend", attractEnd, { once: true });
  }

  /* Shimmer once the pill has actually landed, not while it is still growing.
   * Filtering on propertyName rather than using {once:true} — the expand
   * transitions several properties, and the others would consume the listener
   * before the pill had finished arriving. min-width is the one that always
   * animates (28px → 200px); width goes to `auto`, which not every engine
   * interpolates. The timeout is a backstop for when the transition is
   * cancelled mid-flight (fast scroll back into a gap and out again) and
   * transitionend never fires. */
  let arriveTimer = null;
  let onArrived = null; // the currently attached listener, so it can be detached

  function cancelArrival() {
    if (onArrived) cta.removeEventListener("transitionend", onArrived);
    onArrived = null;
    clearTimeout(arriveTimer);
    arriveTimer = null;
  }

  function attractOnArrival() {
    cancelArrival(); // never leave an earlier pending sweep armed
    onArrived = (e) => {
      if (e.propertyName !== "min-width" || e.target !== cta) return;
      cancelArrival();
      attract();
    };
    cta.addEventListener("transitionend", onArrived);
    arriveTimer = setTimeout(() => {
      cancelArrival();
      if (cta.classList.contains("expanded")) attract();
    }, 700);
  }

  function pickSection() {
    const line = readingLine();
    // Reverse order so the topmost / most-recent section on the line wins
    // (sections can overlap during pinning/reveal).
    for (let i = sections.length - 1; i >= 0; i--) {
      const r = sections[i].getBoundingClientRect();
      const onLine = r.top <= line && r.bottom >= line;
      const visibleEnough =
        Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) >
        window.innerHeight * 0.35;
      if (onLine && visibleEnough) return sections[i];
    }
    return null;
  }

  function update() {
    const s = pickSection();
    if (s === current) return;
    current = s;
    if (!s) {
      cta.classList.remove("expanded"); // section → gap: shrink to a dot
      // Nothing to advertise once it's a dot again — drop any sweep, pending
      // or running, so the bare dot never shimmers on its own.
      cancelArrival();
      cta.classList.remove("is-attract");
      currentLabel = null;
      return;
    }
    const label = s.getAttribute("data-cta");
    // Same label across sections (e.g. hero → job) — no transition needed.
    if (label === currentLabel && cta.classList.contains("expanded")) return;
    const wasExpanded = cta.classList.contains("expanded");
    const textChanged = label !== lastLabel; // false when a gap returns the same label
    currentLabel = label;
    lastLabel = label;
    if (wasExpanded) {
      rollText(label); // section → section: keep pill, roll the text (rollText sweeps)
    } else {
      textEl.textContent = label; // dot → section: grow into the pill
      cta.classList.add("expanded");
      // First appearance, or the pill is coming back with different text.
      if (textChanged) attractOnArrival();
    }
    cta.classList.add("pulse");
    setTimeout(() => cta.classList.remove("pulse"), 450);
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      update();
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  // Apply → open the slide-up overlay; other targets → smooth-scroll.
  cta.addEventListener("click", () => {
    const id = (current && current.getAttribute("data-cta-target")) || "job";
    if (id === "apply") {
      document.dispatchEvent(new CustomEvent("open-apply"));
      return;
    }
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: "smooth" });
  });

  // Pointer-tracking green glow: ease --mx/--my toward the cursor so the
  // radial gradient's brightest point follows the pointer across the pill.
  let gx = 50, gy = 100, tgx = 50, tgy = 100, glowRAF = null;
  const glowTick = () => {
    gx += (tgx - gx) * 0.18;
    gy += (tgy - gy) * 0.18;
    cta.style.setProperty("--mx", `${gx.toFixed(1)}%`);
    cta.style.setProperty("--my", `${gy.toFixed(1)}%`);
    if (Math.abs(tgx - gx) > 0.1 || Math.abs(tgy - gy) > 0.1) {
      glowRAF = requestAnimationFrame(glowTick);
    } else {
      glowRAF = null;
    }
  };
  cta.addEventListener(
    "pointermove",
    (e) => {
      const r = cta.getBoundingClientRect();
      tgx = ((e.clientX - r.left) / r.width) * 100;
      tgy = ((e.clientY - r.top) / r.height) * 100;
      if (!glowRAF) glowRAF = requestAnimationFrame(glowTick);
    },
    { passive: true }
  );

  update();
}
