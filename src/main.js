import Swiper from "swiper";
import "swiper/css";
import "./style.css";
import "./hero.js";
import "./hero-gradient.js";
import "./cursor.js";
import { initAnchoredCTA } from "./cta.js";

// Always start at the top. Chrome's default scroll restoration ("auto")
// otherwise restores the previous scroll after a refresh, landing the page
// "a bit lower" than the start.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

/* =====================================================================
 * CONTENT
 * ===================================================================== */
const SECTION_LABEL = "What you'll bring";

// One entry per card. `media` is the left-hand visual (video or image);
// `surface` is the card background.
const CARDS = [
  {
    surface: "#F2F2F2",
    media: { type: "video", src: "/media/equity.mp4" },
    heading: "Own meaningful work with real impact from day one.",
    body: "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  },
  {
    surface: "#EDFAEC",
    media: { type: "image", src: "/media/card-2.jpg" },
    heading: "Build the future of securities processing.",
    body: "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  },
  {
    surface: "#ECE8EF",
    media: { type: "video", src: "/media/flexible.mp4" },
    heading: "Competitive salary. Comprehensive benefits.",
    body: "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
  },
  {
    surface: "#F2F2F2",
    media: { type: "video", src: "/media/learning.mp4" },
    heading: "Collaborate with talented teams across the globe.",
    body: "Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
  },
];
const CARD_COUNT = CARDS.length;
const TOTAL = String(CARD_COUNT).padStart(2, "0");

/* =====================================================================
 * TUNABLE CONFIG
 * ===================================================================== */
// Scroll feel
const SCROLL_PER_SLIDE_VH = 150; // scroll distance per card (loose / free feel)
const END_HOLD_VH = 100; // extra scroll the last card holds before releasing
const IDLE_SNAP_MS = 160; // pause after scrolling before the card snaps in
const SNAP_MS = 420; // snap-into-place animation duration

// Fly-through transform (per unit of distance from the active position).
// Mostly-horizontal now: cards come in from the right and leave to the left,
// with only a gentle vertical drift.
const OFFSET_X = 112; // % of card width — ahead = right, behind = left (>100 so the
// parked next/prev card clears the viewport completely, even with the skew)
const OFFSET_Y = 22; // % of card height — ahead = up a little, behind = down a little
const GAP = 2.5; // extra offset so cards don't touch mid-transition
const SKEW = 10; // deg of X-skew at one card away
const SCALE_GROW = 0.15; // incoming cards start this much smaller and grow in
const SCALE_SHRINK = 0.06; // outgoing cards shrink slightly as they leave
const SCALE_MIN = 0.6;
const MAX_RADIUS = 28; // px corner radius while transitioning (0 when centred)

// Media "follow" — the image/video inside each card lags and grows into
// place a beat after the card (the delay itself comes from a CSS transition
// on .card__media-el; these set how far it trails and zooms).
const MEDIA_SHIFT = 6; // % the media trails horizontally mid-transition
const MEDIA_ZOOM = 0.18; // media is this much zoomed-in until the card settles

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const isMobile = () => window.matchMedia("(max-width: 768px)").matches;

/* =====================================================================
 * BUILD DOM
 * ===================================================================== */
const mount = document.getElementById("capabilities-mount");

const section = document.createElement("section");
section.className = "capabilities-section";
section.id = "benefits";
section.setAttribute("data-cta", "Apply now");
section.setAttribute("data-cta-target", "apply");
section.style.setProperty("--count-slides", String(CARD_COUNT));
section.style.setProperty("--scroll-per-slide", `${SCROLL_PER_SLIDE_VH}vh`);
section.style.setProperty("--end-hold", `${END_HOLD_VH}vh`);

function mediaMarkup(m) {
  return m.type === "video"
    ? `<video class="card__media-el" src="${m.src}" muted loop autoplay playsinline preload="auto"></video>`
    : `<img class="card__media-el" src="${m.src}" alt="" />`;
}

const slidesMarkup = CARDS.map((card, i) => `
  <div class="swiper-slide" data-index="${i}" style="--card-surface:${card.surface}">
    <div class="card">
      <div class="card__media">
        <div class="card__image">${mediaMarkup(card.media)}</div>
      </div>
      <div class="card__panel">
        <div class="card__top">
          <h2 class="card__heading">${card.heading}</h2>
          <p class="card__body">${card.body}</p>
        </div>
        <div class="card__progress">
          <span class="card__label"><span class="dot"></span>${SECTION_LABEL}</span>
          <span class="card__counter">
            <span class="current">${String(i + 1).padStart(2, "0")}</span>
            <span class="sep">/ ${TOTAL}</span>
          </span>
        </div>
      </div>
    </div>
  </div>`).join("");

section.innerHTML = `
  <div class="slider-pin">
    <p class="benefits-heading"><span class="benefits-heading__dot"></span>${SECTION_LABEL}</p>
    <div class="swiper">
      <div class="swiper-wrapper">
        ${slidesMarkup}
      </div>
    </div>

    <div class="benefits-dots" aria-hidden="true">
      ${CARDS.map((_, i) => `<span class="benefits-dot${i === 0 ? " is-active" : ""}"></span>`).join("")}
    </div>

    <div class="nav-buttons">
      <button class="nav-btn nav-prev" aria-label="Previous" data-cursor-label="Previous">&larr;</button>
      <button class="nav-btn nav-next" aria-label="Next" data-cursor-label="Next">&rarr;</button>
    </div>
  </div>
`;

mount.appendChild(section);

// Swiper is initialised to keep the slide structure/classes it manages, but
// the fly-through itself is custom-scrubbed below (Swiper's discrete slide
// model can't do continuous scroll-tracking with snap-on-idle).
new Swiper(section.querySelector(".swiper"), {
  slidesPerView: 1,
  virtualTranslate: true,
  allowTouchMove: false,
});

const slides = [...section.querySelectorAll(".swiper-slide")];
const mediaEls = slides.map((s) => s.querySelector(".card__media-el"));
const prevBtn = section.querySelector(".nav-prev");
const nextBtn = section.querySelector(".nav-next");

// Nudge videos to play (autoplay + muted should already, this is a fallback).
section.querySelectorAll("video").forEach((v) => {
  v.muted = true;
  const p = v.play();
  if (p && p.catch) p.catch(() => {});
});

/* =====================================================================
 * MOVEMENT: continuous scrub + snap-on-idle
 *
 * `pos` is the fractional card position derived from scroll progress
 * through the pinned region (0 = card 1 centred, 1 = card 2 centred, …).
 * Each card's transform is a linear function of its signed distance from
 * `pos`, so the whole deck tracks the scroll wheel 1:1 (free-scrolling).
 * When the user stops, we ease the nearest card fully into place.
 * ===================================================================== */

// Pixel span over which cards transition = pinned range minus the end-hold.
function transitionRange() {
  const pinned = section.offsetHeight - window.innerHeight;
  const endHold = (END_HOLD_VH / 100) * window.innerHeight;
  return Math.max(1, pinned - endHold);
}
function perSlidePx() {
  return transitionRange() / (CARD_COUNT - 1);
}
function sectionTopAbs() {
  return section.getBoundingClientRect().top + window.scrollY;
}
function scrolledPx() {
  return -section.getBoundingClientRect().top;
}
function currentPos() {
  return clamp(scrolledPx() / transitionRange(), 0, 1) * (CARD_COUNT - 1);
}

function renderPos(pos) {
  slides.forEach((el, i) => {
    const d = i - pos; // >0 ahead (up-right), <0 behind (down-left)
    const tx = d * (OFFSET_X + GAP);
    const ty = -d * (OFFSET_Y + GAP);
    const sk = clamp(d, -1, 1) * SKEW;
    const growth = d >= 0 ? SCALE_GROW : SCALE_SHRINK;
    const scale = Math.max(SCALE_MIN, 1 - Math.min(Math.abs(d), 4) * growth);
    el.style.transform = `translate(${tx}%, ${ty}%) skew(${sk}deg, 0deg) scale(${scale})`;
    // Sharp/full-bleed when centred, rounding as the card moves away.
    el.style.borderRadius = `${Math.min(Math.abs(d), 1) * MAX_RADIUS}px`;
    // Cards nearer the front (larger d) stack on top, so an incoming card
    // lands over the one it's replacing.
    el.style.zIndex = String(Math.round(d * 100) + 500);

    // Media trails the card and un-zooms into place; the CSS transition on
    // .card__media-el turns these instant targets into a delayed follow.
    const mediaEl = mediaEls[i];
    if (mediaEl) {
      const ad = Math.min(Math.abs(d), 1);
      const mx = clamp(d, -1, 1) * MEDIA_SHIFT;
      mediaEl.style.transform = `translateX(${mx}%) scale(${1 + ad * MEDIA_ZOOM})`;
    }
  });
  const idx = clamp(Math.round(pos), 0, CARD_COUNT - 1);
  prevBtn.disabled = idx === 0;
  nextBtn.disabled = idx === CARD_COUNT - 1;
}
function render() {
  if (isMobile()) return; // mobile uses a plain CSS scroll carousel
  renderPos(currentPos());
}

function setTransition(on) {
  slides.forEach((el) => {
    el.style.transition = on
      ? `transform ${SNAP_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1), border-radius ${SNAP_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1)`
      : "none";
  });
}

let rafPending = false;
function scheduleRender() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    try {
      render();
    } finally {
      rafPending = false;
    }
  });
}

let snapping = false;
let snapTimer = null;
let idleTimer = null;

function cancelSnap() {
  if (snapTimer) {
    clearTimeout(snapTimer);
    snapTimer = null;
  }
  snapping = false;
  setTransition(false);
}

// Ease the nearest card fully into place, then quietly re-align the scroll
// position to match so continued scrolling stays consistent.
function snapToNearest() {
  if (isMobile()) return; // no scroll-hijack on mobile
  const scrolled = scrolledPx();
  if (scrolled <= 0 || scrolled >= transitionRange()) return; // outside the deck
  const pos = currentPos();
  const nearest = clamp(Math.round(pos), 0, CARD_COUNT - 1); // >50% in wins
  if (Math.abs(pos - nearest) < 0.01) return;

  snapping = true;
  setTransition(true);
  renderPos(nearest);
  snapTimer = setTimeout(() => {
    setTransition(false);
    snapping = false;
    snapTimer = null;
    // Silent scroll re-alignment: visual is already at `nearest`, so this
    // produces no visible jump — it just keeps scroll = state.
    window.scrollTo(0, sectionTopAbs() + nearest * perSlidePx());
  }, SNAP_MS);
}

window.addEventListener(
  "scroll",
  () => {
    if (snapping) cancelSnap(); // user scrolled during a snap → hand back control
    scheduleRender();
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(snapToNearest, IDLE_SNAP_MS);
  },
  { passive: true }
);
window.addEventListener("resize", scheduleRender);
render();

/* =====================================================================
 * NAV BUTTONS — smooth-scroll to a card; the scrub follows it in.
 * ===================================================================== */
function goToSlide(index) {
  cancelSnap();
  const i = clamp(index, 0, CARD_COUNT - 1);
  window.scrollTo({ top: sectionTopAbs() + i * perSlidePx(), behavior: "smooth" });
}
nextBtn.addEventListener("click", () => goToSlide(Math.round(currentPos()) + 1));
prevBtn.addEventListener("click", () => goToSlide(Math.round(currentPos()) - 1));

// Mobile: the wrapper is a native carousel — sync the dot indicators to it.
const benefitsDots = [...section.querySelectorAll(".benefits-dot")];
const benefitsWrap = section.querySelector(".swiper-wrapper");
benefitsWrap.addEventListener(
  "scroll",
  () => {
    const step = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : 0;
    if (step <= 1) return; // desktop: slides are absolute (no scroll)
    const idx = clamp(Math.round(benefitsWrap.scrollLeft / step), 0, slides.length - 1);
    benefitsDots.forEach((d, j) => d.classList.toggle("is-active", j === idx));
  },
  { passive: true }
);

// "The people in the team" — pop the edge circles in when the section
// scrolls into view (staggered via CSS delays); toggle so it can replay.
const teamSection = document.querySelector(".team-people");
if (teamSection && "IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => teamSection.classList.toggle("is-in", e.isIntersecting));
    },
    { threshold: 0.3 }
  );
  io.observe(teamSection);
}

// Job description copy + card — blur/fade up as they scroll into view, the
// same load-in as the hero content (one-shot). A per-batch stagger delays
// elements that enter together so they don't all land at once.
const jobSection = document.querySelector(".job");
if (jobSection && "IntersectionObserver" in window) {
  const revealEls = [
    ...jobSection.querySelectorAll(".job__body > *"),
    ...jobSection.querySelectorAll(".job__carousel"),
  ];
  const io = new IntersectionObserver(
    (entries) => {
      let k = 0;
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.style.transitionDelay = `${k++ * 80}ms`;
        e.target.classList.add("is-in");
        io.unobserve(e.target);
      });
    },
    // Positive bottom margin + zero threshold → reveal well before elements
    // enter, so the copy fades in directly under the hero (no white gap).
    { threshold: 0, rootMargin: "0px 0px 28% 0px" }
  );
  revealEls.forEach((el) => io.observe(el));
}

// Assigned by the setups below; called from renderCard when the relevant card
// becomes active. No-ops until then.
let playWaffle = () => {};
let setTeamActive = () => {};

// Job card carousel — auto-cycles while on screen: a bar under the cards fills
// over CARD_MS and advances to the next card when full. Clicking the card
// advances early; a pause control freezes the sweep. A numbered timeline (bar
// after the active number) and the active card's title sit below the stack.
const jobCarousel = document.querySelector(".job__carousel");
if (jobCarousel) {
  const cards = [...jobCarousel.querySelectorAll(".job__card")];
  const statIndex = cards.findIndex((c) => c.classList.contains("job__card--stat"));
  const teamIndex = cards.findIndex((c) => c.classList.contains("job__card--team"));
  const zone = jobCarousel.querySelector(".job__zone");
  const titleEl = jobCarousel.querySelector(".job__timeline-title");
  const track = jobCarousel.querySelector(".job__timeline-track");
  const CARD_MS = 10000; // time each card is shown / the bar takes to fill
  let idx = 0;
  let timer = null;

  // Build the timeline: one number per card (even flex orders) plus a single
  // filling bar whose order is set just after the active number each render.
  const nums = cards.map((c, i) => {
    const n = document.createElement("span");
    n.className = "job__timeline-num";
    n.textContent = i + 1;
    n.style.order = i * 2;
    track.appendChild(n);
    return n;
  });
  const bar = document.createElement("span");
  bar.className = "job__timeline-bar";
  const fill = document.createElement("span");
  fill.className = "job__timeline-fill";
  bar.appendChild(fill);
  track.appendChild(bar);

  // Pause/resume control to the left of number 1 (filled icons, no stroke).
  const PAUSE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;
  const PLAY_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
  const pauseBtn = document.createElement("button");
  pauseBtn.className = "job__timeline-pause";
  pauseBtn.type = "button";
  pauseBtn.style.order = "-1"; // sits before number 1 (order 0)
  track.appendChild(pauseBtn);

  const renderCard = () => {
    cards.forEach((c, j) => {
      // Steps behind the active card (0 = front) drives the stacked offset.
      const stack = (j - idx + cards.length) % cards.length;
      c.style.setProperty("--stack", stack);
      c.classList.toggle("is-active", j === idx);
      c.setAttribute("aria-hidden", j === idx ? "false" : "true");
    });
    nums.forEach((n, j) => n.classList.toggle("is-active", j === idx));
    bar.style.order = idx * 2 + 1; // sit right after the active number
    if (titleEl) titleEl.textContent = cards[idx].dataset.title || "";
    if (idx === statIndex) playWaffle(); // replay the dot fill on appearance
    setTeamActive(idx === teamIndex); // run the float physics only in focus
  };

  // --- Timing. The bar sweeps 0 → 100% over CARD_MS; freezing (off screen or
  // via the pause control) holds it mid-sweep, and resume continues for the
  // time that was left. Runs only while in view and not manually paused. ---
  let remaining = CARD_MS; // ms left on the current card's sweep
  let sweepStart = 0; // performance.now() when the current sweep began
  let running = false;
  let inView = false;
  let manualPaused = false;

  const armReset = () => {
    clearTimeout(timer);
    running = false;
    remaining = CARD_MS;
    fill.style.transition = "none";
    fill.style.width = "0%";
  };
  const resume = () => {
    if (running || remaining <= 0) return;
    void fill.offsetWidth; // commit current width before transitioning
    fill.style.transition = `width ${remaining}ms linear`;
    fill.style.width = "100%";
    sweepStart = performance.now();
    clearTimeout(timer);
    timer = setTimeout(advance, remaining);
    running = true;
  };
  const freeze = () => {
    if (!running) return;
    clearTimeout(timer);
    fill.style.width = getComputedStyle(fill).width; // hold at current px
    fill.style.transition = "none";
    remaining = Math.max(0, remaining - (performance.now() - sweepStart));
    running = false;
  };
  function advance() {
    idx = (idx + 1) % cards.length;
    renderCard();
    armReset();
    if (inView && !manualPaused) resume();
  }
  const sync = () => (inView && !manualPaused ? resume() : freeze());
  const updatePauseIcon = () => {
    pauseBtn.innerHTML = manualPaused ? PLAY_ICON : PAUSE_ICON;
    pauseBtn.setAttribute(
      "aria-label",
      manualPaused ? "Resume auto-cycle" : "Pause auto-cycle"
    );
  };

  // Manually advancing the card pauses the auto-cycle.
  zone.addEventListener("click", () => {
    manualPaused = true;
    updatePauseIcon();
    advance(); // stays paused (advance won't resume while manualPaused)
  });
  pauseBtn.addEventListener("click", () => {
    manualPaused = !manualPaused;
    updatePauseIcon();
    sync();
  });

  renderCard();
  armReset();
  updatePauseIcon();

  // Auto-cycle only while the carousel is on screen.
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          inView = e.isIntersecting;
          sync();
        }),
      { threshold: 0.25 }
    );
    io.observe(jobCarousel);
  } else {
    inView = true;
    sync();
  }
}

// Stats card waffle: a 10×10 dot grid; the bottom `data-filled` dots (of 100)
// are the "filled" (dark) targets. Each carries a --order (bottom-up rank) so
// they animate in one by one; playWaffle() replays that fill on appearance.
const waffle = document.querySelector(".stat__waffle");
if (waffle) {
  const COLS = 10;
  const TOTAL = 100;
  const filled = Math.max(0, Math.min(TOTAL, parseInt(waffle.dataset.filled || "0", 10)));
  const rows = TOTAL / COLS;
  for (let i = 0; i < TOTAL; i++) {
    const dot = document.createElement("span");
    dot.className = "stat__dot";
    const row = Math.floor(i / COLS); // 0 = top row
    const col = i % COLS;
    const rank = (rows - 1 - row) * COLS + col; // 0 = bottom-left, fills upward
    if (rank < filled) {
      dot.classList.add("is-target");
      dot.style.setProperty("--order", rank); // fill sequence
    }
    waffle.appendChild(dot);
  }
  // Restart the staggered fill by re-triggering the animation.
  playWaffle = () => {
    waffle.classList.remove("is-filling");
    void waffle.offsetWidth; // reflow so the animation replays from the start
    waffle.classList.add("is-filling");
  };
}

// Team card float: team photos drift inside the card, are pushed away from the
// cursor, and bounce off each other and the card edges. Runs only while the
// Team card is in focus (setTeamActive, called from renderCard).
const teamFloat = document.querySelector(".team-float");
if (teamFloat) {
  const SRC = [
    "/media/person-1.png", "/media/person-2.png", "/media/person-3.png",
    "/media/person-4.png", "/media/person-5.png", "/media/person-6.png",
  ];
  const R = 48; // circle radius (96px diameter)
  const MINV = 0.15, MAXV = 1.6; // gentle floating speed bounds
  const REP = 140; // cursor repulsion radius (px)
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Each item carries its own half-width/height (hw/hh, for placement + walls)
  // and a collision radius (cr). Photos are circles (hw = hh = cr = R).
  const items = SRC.map((src, i) => {
    const el = document.createElement("span");
    el.className = "team-float__item";
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.style.transitionDelay = `${i * 55}ms`; // stagger the propagate-in
    el.appendChild(img);
    teamFloat.appendChild(el);
    return { el, x: 0, y: 0, vx: 0, vy: 0, hw: R, hh: R, cr: R };
  });

  // A white "Team" pill (rounded rectangle) that bounces around too.
  const pillEl = document.createElement("span");
  pillEl.className = "team-float__item";
  const pillInner = document.createElement("span");
  pillInner.className = "team-float__pill";
  pillInner.textContent = "Team";
  pillInner.style.transitionDelay = `${SRC.length * 55}ms`;
  pillEl.appendChild(pillInner);
  teamFloat.appendChild(pillEl);
  items.push({ el: pillEl, x: 0, y: 0, vx: 0, vy: 0, hw: 62, hh: 28, cr: 44 });

  let W = 0, H = 0;
  const measure = () => {
    const r = teamFloat.getBoundingClientRect();
    W = r.width;
    H = r.height;
  };

  // Cursor tracked in window space (the click-zone sits above the cards, so we
  // can't rely on events reaching the float element itself).
  let mx = -999, my = -999, hasCursor = false;
  window.addEventListener(
    "pointermove",
    (e) => {
      const r = teamFloat.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      hasCursor = mx >= 0 && my >= 0 && mx <= r.width && my <= r.height;
    },
    { passive: true }
  );

  const place = (p) => (p.el.style.transform = `translate(${(p.x - p.hw).toFixed(1)}px, ${(p.y - p.hh).toFixed(1)}px)`);

  const spread = () => {
    measure();
    items.forEach((p) => {
      p.x = p.hw + Math.random() * Math.max(1, W - 2 * p.hw);
      p.y = p.hh + Math.random() * Math.max(1, H - 2 * p.hh);
      const a = Math.random() * Math.PI * 2;
      const s = 0.3 + Math.random() * 0.3;
      p.vx = Math.cos(a) * s;
      p.vy = Math.sin(a) * s;
      place(p);
    });
  };

  let raf = null;
  const step = () => {
    for (const p of items) {
      // Cursor repulsion.
      if (hasCursor) {
        const dx = p.x - mx, dy = p.y - my;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d < REP) {
          const f = (1 - d / REP) * 0.7;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }
      // Gentle jitter keeps them subtly floating.
      p.vx += (Math.random() - 0.5) * 0.03;
      p.vy += (Math.random() - 0.5) * 0.03;
    }
    // Circle–circle collisions (separate + exchange velocity along the normal).
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const min = a.cr + b.cr;
        if (d < min) {
          const nx = dx / d, ny = dy / d;
          const overlap = (min - d) / 2;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
          const diff = (b.vx * nx + b.vy * ny) - (a.vx * nx + a.vy * ny);
          a.vx += nx * diff; a.vy += ny * diff;
          b.vx -= nx * diff; b.vy -= ny * diff;
        }
      }
    }
    // Integrate, clamp speed, bounce off the card edges.
    for (const p of items) {
      let sp = Math.hypot(p.vx, p.vy);
      if (sp > MAXV) { p.vx = (p.vx / sp) * MAXV; p.vy = (p.vy / sp) * MAXV; }
      else if (sp < MINV) {
        const a = sp > 0 ? Math.atan2(p.vy, p.vx) : Math.random() * Math.PI * 2;
        p.vx = Math.cos(a) * MINV; p.vy = Math.sin(a) * MINV;
      }
      p.x += p.vx; p.y += p.vy;
      if (p.x < p.hw) { p.x = p.hw; p.vx = Math.abs(p.vx); }
      else if (p.x > W - p.hw) { p.x = W - p.hw; p.vx = -Math.abs(p.vx); }
      if (p.y < p.hh) { p.y = p.hh; p.vy = Math.abs(p.vy); }
      else if (p.y > H - p.hh) { p.y = H - p.hh; p.vy = -Math.abs(p.vy); }
      place(p);
    }
    raf = requestAnimationFrame(step);
  };

  setTeamActive = (active) => {
    if (active) {
      if (raf) return; // already running
      spread();
      teamFloat.classList.add("is-live");
      if (!reduce) raf = requestAnimationFrame(step);
    } else {
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      teamFloat.classList.remove("is-live");
    }
  };
  window.addEventListener("resize", () => { if (raf) measure(); });
}

// Application steps — pinned scrollytelling: scroll progress through the tall
// section selects the active step; the left list highlights it and the right
// panel swaps to its content.
const appSteps = document.querySelector(".app-steps");
if (appSteps) {
  const items = [...appSteps.querySelectorAll(".steps-list__item")];
  const panels = [...appSteps.querySelectorAll(".step-panel")];
  const counter = appSteps.querySelector(".app-steps__count .current");
  const N = Math.min(items.length, panels.length);
  let cur = -1;
  const setActive = (i) => {
    if (i === cur) return;
    cur = i;
    items.forEach((it, j) => it.classList.toggle("is-active", j === i));
    panels.forEach((p, j) => p.classList.toggle("is-active", j === i));
    if (counter) counter.textContent = String(i + 1).padStart(2, "0");
  };
  let pending = false;
  const onScroll = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const range = appSteps.offsetHeight - window.innerHeight;
      const top = appSteps.getBoundingClientRect().top;
      const p = range > 0 ? Math.max(0, Math.min(0.999, -top / range)) : 0;
      setActive(Math.min(N - 1, Math.floor(p * N)));
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  // Click the card → smooth-scroll to the next step (wraps) so the active step
  // and cursor "Next" advance.
  const panel = appSteps.querySelector(".app-steps__panel");
  if (panel && window.matchMedia("(hover: hover)").matches) {
    panel.addEventListener("click", () => {
      const range = appSteps.offsetHeight - window.innerHeight;
      if (range <= 0) return;
      const k = (cur + 1) % N;
      const absTop = window.scrollY + appSteps.getBoundingClientRect().top;
      window.scrollTo({ top: absTop + ((k + 0.5) / N) * range, behavior: "smooth" });
    });
  }
}

// Application form — show the chosen CV filename; no backend, so don't submit.
const applyForm = document.querySelector(".apply-form__form");
if (applyForm) {
  const cvInput = applyForm.querySelector("#af-cv");
  const cvName = applyForm.querySelector(".file-field__name");
  cvInput.addEventListener("change", () => {
    cvName.textContent = cvInput.files.length
      ? cvInput.files[0].name
      : "No file selected";
  });
  applyForm.addEventListener("submit", (e) => e.preventDefault());

  // Cursor-tracked green tint on the submit button (matches the anchored CTA):
  // ease --mx/--my toward the pointer so the gradient's brightest point follows.
  const submit = applyForm.querySelector(".apply-form__submit");
  if (submit) {
    let gx = 50, gy = 100, tgx = 50, tgy = 100, raf = null;
    const tick = () => {
      gx += (tgx - gx) * 0.18;
      gy += (tgy - gy) * 0.18;
      submit.style.setProperty("--mx", `${gx.toFixed(1)}%`);
      submit.style.setProperty("--my", `${gy.toFixed(1)}%`);
      raf = Math.abs(tgx - gx) > 0.1 || Math.abs(tgy - gy) > 0.1
        ? requestAnimationFrame(tick)
        : null;
    };
    submit.addEventListener("pointermove", (e) => {
      const r = submit.getBoundingClientRect();
      tgx = ((e.clientX - r.left) / r.width) * 100;
      tgy = ((e.clientY - r.top) / r.height) * 100;
      if (!raf) raf = requestAnimationFrame(tick);
    });
  }
}

// Join CTA — scroll-driven: the media rises from the bottom, grows to
// full-screen (rounded → sharp), then a dark overlay + text fade in.
// Apply overlay — slide-up modal opened by the "Apply now" CTA (which fires an
// "open-apply" event); closed via the close button, scrim, or Escape.
const applyOverlay = document.getElementById("apply");
if (applyOverlay && applyOverlay.classList.contains("apply-overlay")) {
  const openApply = () => {
    applyOverlay.classList.add("is-open");
    applyOverlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden"; // lock background scroll
  };
  const closeApply = () => {
    applyOverlay.classList.remove("is-open");
    applyOverlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  };
  applyOverlay
    .querySelectorAll("[data-apply-close]")
    .forEach((el) => el.addEventListener("click", closeApply));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && applyOverlay.classList.contains("is-open")) closeApply();
  });
  document.addEventListener("open-apply", openApply);
}

// Culture dot grid — dots grow near the cursor and, via the SVG goo filter,
// merge into blobs. Grid is (re)built to fill the section; each dot's scale is
// driven per-frame from its distance to the pointer.
const dotSection = document.querySelector(".dotgrid");
const dotField = dotSection && dotSection.querySelector(".dotgrid__field");
const dotGroup = dotField && dotField.querySelector("#dotmask-dots");
if (dotGroup) {
  const SVGNS = "http://www.w3.org/2000/svg";
  const GAP = 70; // px between dot centres (fewer, sparser dots)
  const BASE_R = 10; // resting radius (20px dot)
  const FILL_R = 80; // radius at which the circles fully cover the screen
  const HOVER_ADD = 48; // extra radius near the cursor (hover blob)
  const RADIUS = 240; // cursor influence radius
  let dots = [];

  const build = () => {
    const r = dotField.getBoundingClientRect();
    const cols = Math.ceil(r.width / GAP) + 1;
    const rows = Math.ceil(r.height / GAP) + 1;
    dotGroup.innerHTML = "";
    dots = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cx = x * GAP + GAP / 2;
        const cy = y * GAP + GAP / 2;
        const c = document.createElementNS(SVGNS, "circle");
        c.setAttribute("cx", cx);
        c.setAttribute("cy", cy);
        c.setAttribute("r", BASE_R);
        c.setAttribute("fill", "#fff"); // white = visible through the mask
        dotGroup.appendChild(c);
        dots.push({ el: c, x: cx, y: cy });
      }
    }
  };
  build();

  // fillP (scroll through the pinned section) grows every circle uniformly;
  // hover adds extra radius near the cursor on top.
  let fillP = 0, mx = -9999, my = -9999, raf = null;
  const render = () => {
    raf = null;
    const scrollR = BASE_R + (FILL_R - BASE_R) * fillP;
    const hovering = mx > -9998;
    for (const d of dots) {
      let f = 0;
      if (hovering) {
        const dist = Math.hypot(d.x - mx, d.y - my);
        if (dist < RADIUS) f = 1 - dist / RADIUS;
      }
      const rad = scrollR + HOVER_ADD * f;
      d.el.setAttribute("r", rad.toFixed(2));
    }
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(render);
  };

  const onScroll = () => {
    const range = dotSection.offsetHeight - window.innerHeight;
    const top = dotSection.getBoundingClientRect().top;
    const p = range > 0 ? Math.max(0, Math.min(1, -top / range)) : 0;
    fillP = Math.min(1, p / 0.85); // fully filled just before scroll releases
    schedule();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    build();
    onScroll();
  });
  onScroll();

  // Cursor interaction only on hover-capable (desktop) devices.
  if (window.matchMedia("(hover: hover)").matches) {
    dotSection.addEventListener(
      "pointermove",
      (e) => {
        const r = dotField.getBoundingClientRect();
        mx = e.clientX - r.left;
        my = e.clientY - r.top;
        schedule();
      },
      { passive: true }
    );
    dotSection.addEventListener("pointerleave", () => {
      mx = -9999;
      my = -9999;
      schedule();
    });
  }
}

// All sections now exist in the DOM — start the anchored contextual CTA.
initAnchoredCTA();
