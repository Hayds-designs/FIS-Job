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

  // In the application area the CTA shrinks to a tiny dot (you're already there).
  const applyEl = document.getElementById("apply");
  const inApply = () => {
    if (!applyEl) return false;
    const r = applyEl.getBoundingClientRect();
    const line = readingLine();
    return r.top <= line && r.bottom >= line;
  };

  let current = null;
  let currentLabel = null;
  let rollTimer = null;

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
    }, 260);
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
    // Inside the application form: shrink to a tiny dot, no label.
    if (inApply()) {
      cta.classList.add("mini");
      cta.classList.remove("expanded");
      current = applyEl;
      currentLabel = null;
      return;
    }
    cta.classList.remove("mini");
    const s = pickSection();
    if (s === current) return;
    current = s;
    if (!s) {
      cta.classList.remove("expanded"); // section → gap: shrink to a dot
      currentLabel = null;
      return;
    }
    const label = s.getAttribute("data-cta");
    // Same label across sections (e.g. hero → job) — no transition needed.
    if (label === currentLabel && cta.classList.contains("expanded")) return;
    const wasExpanded = cta.classList.contains("expanded");
    currentLabel = label;
    if (wasExpanded) {
      rollText(label); // section → section: keep pill, roll the text
    } else {
      textEl.textContent = label; // dot → section: grow into the pill
      cta.classList.add("expanded");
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

  // Scroll to the section the current label refers to (data-cta-target).
  cta.addEventListener("click", () => {
    const id = (current && current.getAttribute("data-cta-target")) || "job";
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: "smooth" });
  });

  update();
}
