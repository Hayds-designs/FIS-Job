/* Slide-up overlay + form (OPT-IN — pairs with overlay.css).
 *
 * Opened by dispatching `open-apply` on document, which is exactly what cta.js
 * does when the active section has data-cta-target="apply". Closed via any
 * [data-apply-close] element (the close button and the scrim), or Escape. */
export function initOverlay() {
  const overlay = document.querySelector(".apply-overlay");
  if (overlay) {
    const open = () => {
      overlay.classList.add("is-open");
      overlay.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden"; // lock background scroll
    };
    const close = () => {
      overlay.classList.remove("is-open");
      overlay.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    };
    overlay
      .querySelectorAll("[data-apply-close]")
      .forEach((el) => el.addEventListener("click", close));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlay.classList.contains("is-open")) close();
    });
    document.addEventListener("open-apply", open);
  }

  const form = document.querySelector(".apply-form__form");
  if (!form) return;

  // Show the chosen filename. No backend here, so never actually submit.
  const fileInput = form.querySelector('input[type="file"]');
  const fileName = form.querySelector(".file-field__name");
  if (fileInput && fileName) {
    fileInput.addEventListener("change", () => {
      fileName.textContent = fileInput.files.length
        ? fileInput.files[0].name
        : "No file selected";
    });
  }
  form.addEventListener("submit", (e) => e.preventDefault());

  // Cursor-tracked green tint on the submit button (matches the anchored CTA):
  // ease --mx/--my toward the pointer so the gradient's brightest point follows.
  const submit = form.querySelector(".apply-form__submit");
  if (!submit) return;
  let gx = 50, gy = 100, tgx = 50, tgy = 100, raf = null;
  const tick = () => {
    gx += (tgx - gx) * 0.18;
    gy += (tgy - gy) * 0.18;
    submit.style.setProperty("--mx", `${gx.toFixed(1)}%`);
    submit.style.setProperty("--my", `${gy.toFixed(1)}%`);
    raf =
      Math.abs(tgx - gx) > 0.1 || Math.abs(tgy - gy) > 0.1
        ? requestAnimationFrame(tick)
        : null;
  };
  submit.addEventListener(
    "pointermove",
    (e) => {
      const r = submit.getBoundingClientRect();
      tgx = ((e.clientX - r.left) / r.width) * 100;
      tgy = ((e.clientY - r.top) / r.height) * 100;
      if (!raf) raf = requestAnimationFrame(tick);
    },
    { passive: true }
  );
}
