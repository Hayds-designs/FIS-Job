/* FIS kit entry point.
 *
 * Load order matters for the CSS: tokens first (everything else reads its
 * custom properties), then type, then components.
 *
 * The JS modules are deliberately split by concern:
 *   cursor.js         side-effect — builds the cursor element and tracks the pointer.
 *                     Also EXPORTS getPointer() and refreshCursor(); see CLAUDE.md.
 *   hero-gradient.js  side-effect — mounts a WebGL gradient into #hero-gradient
 *                     if that element exists. No-op otherwise.
 *   cta.js            explicit init — finds section[data-cta] itself.
 *   overlay.js        explicit init — OPT-IN, delete with overlay.css if unused.
 *
 * <script type="module"> is deferred, so the DOM is parsed before any of this
 * runs; no DOMContentLoaded wrapper needed. */
import "./tokens.css";
import "./type.css";
import "./components.css";
import "./overlay.css"; // OPT-IN — delete with overlay.js if you have no form

import "./cursor.js";
import "./hero-gradient.js";
import { initAnchoredCTA } from "./cta.js";
import { initOverlay } from "./overlay.js";

// Always start at the top. Chrome's default scroll restoration ("auto")
// otherwise restores the previous scroll after a refresh.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

initAnchoredCTA();
initOverlay();
