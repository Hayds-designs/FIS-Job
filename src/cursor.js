/* Custom cursor (ported from the FIS Testimonial project): a frosted-green dot
 * that trails the native pointer and expands into a labelled pill over anything
 * marked with [data-cursor-label]. It does not replace the native cursor. */
const cursor = document.createElement("div");
cursor.className = "fis-cursor";
cursor.setAttribute("aria-hidden", "true");
cursor.innerHTML = `<span class="fis-cursor__pill"><span class="fis-cursor__label"></span></span>`;
document.body.appendChild(cursor);

const labelEl = cursor.querySelector(".fis-cursor__label");

let curX = -999, curY = -999; // raw pointer
let fx = -999, fy = -999; // eased follower
let visible = false;

/* Last known pointer position, in viewport coords. Shared so scroll-driven
 * effects can re-resolve what's under a *stationary* cursor — scrolling never
 * fires pointermove, so effects that only listen for it go cold. `known` is
 * false until the mouse has moved at least once (we genuinely don't know yet). */
export const getPointer = () => ({ x: curX, y: curY, known: visible });

window.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType !== "mouse") return; // desktop pointer only
    curX = e.clientX;
    curY = e.clientY;
    if (!visible) {
      fx = curX;
      fy = curY; // snap in so it doesn't fly across the screen
      visible = true;
      cursor.classList.add("is-visible");
    }
  },
  { passive: true }
);
document.addEventListener("mouseleave", () => {
  visible = false;
  cursor.classList.remove("is-visible");
});

// Follower trails the pointer with a slight delay (eased each frame).
(function followTick() {
  fx += (curX - fx) * 0.16;
  fy += (curY - fy) * 0.16;
  cursor.style.setProperty("--cx", `${fx.toFixed(1)}px`);
  cursor.style.setProperty("--cy", `${fy.toFixed(1)}px`);
  requestAnimationFrame(followTick);
})();

// Hover-expand via delegation so it also covers dynamically-added elements.
// The arrow points right by default (next); "prev"/"back" labels flip it left.
document.addEventListener("pointerover", (e) => {
  const t = e.target.closest && e.target.closest("[data-cursor-label]");
  if (t) {
    labelEl.textContent = t.getAttribute("data-cursor-label");
    // White label over the dark hero; navy elsewhere (light sections).
    cursor.classList.toggle("on-dark", !!t.closest(".hero"));
    cursor.classList.add("is-hover");
  }
});
document.addEventListener("pointerout", (e) => {
  const t = e.target.closest && e.target.closest("[data-cursor-label]");
  if (t && !t.contains(e.relatedTarget)) cursor.classList.remove("is-hover");
});

/* Re-resolve the pill against whatever is under the last known pointer.
 * The listeners above only fire on pointer movement, so when an element's
 * [data-cursor-label] is added or removed under a stationary mouse the pill
 * would keep showing the old label until the mouse next moved. Call this
 * after changing a label. */
export function refreshCursor() {
  if (!visible) return;
  const el = document.elementFromPoint(curX, curY);
  const t = el && el.closest && el.closest("[data-cursor-label]");
  if (t) {
    labelEl.textContent = t.getAttribute("data-cursor-label");
    cursor.classList.toggle("on-dark", !!t.closest(".hero"));
    cursor.classList.add("is-hover");
  } else {
    cursor.classList.remove("is-hover");
  }
}
