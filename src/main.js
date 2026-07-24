import Swiper from "swiper";
import "swiper/css";
import "./style.css";
import "./hero.js";
import "./cursor.js";
import { initAnchoredCTA } from "./cta.js";

/* =====================================================================
 * CONTENT
 * ===================================================================== */
const SECTION_LABEL = "Our benefits";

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

/* =====================================================================
 * BUILD DOM
 * ===================================================================== */
const mount = document.getElementById("capabilities-mount");

const section = document.createElement("section");
section.className = "capabilities-section";
section.id = "benefits";
section.setAttribute("data-cta", "See all Benefits");
section.setAttribute("data-cta-target", "benefits");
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
    <div class="swiper">
      <div class="swiper-wrapper">
        ${slidesMarkup}
      </div>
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

// "Built by people" — hovering a circle leaves it in place and nudges the
// others aside (those before shift left, those after shift right).
const peopleRow = document.querySelector(".hero__people");
if (peopleRow) {
  const items = [...peopleRow.children];
  const SHIFT = 10;
  items.forEach((item, idx) => {
    item.addEventListener("pointerenter", () => {
      items.forEach((other, j) => {
        other.style.transform =
          j === idx ? "" : `translateX(${j < idx ? -SHIFT : SHIFT}px)`;
      });
    });
  });
  peopleRow.addEventListener("pointerleave", () => {
    items.forEach((o) => (o.style.transform = ""));
  });
}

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

// Team section — magnetic pull: circles drift toward the cursor when near.
const teamSectionEl = document.querySelector(".team-people");
const teamCircles = [...document.querySelectorAll(".team-circle")];
if (teamSectionEl && teamCircles.length) {
  const RADIUS = 240; // px of influence
  const STRENGTH = 0.35; // how strongly they're pulled
  teamSectionEl.addEventListener(
    "pointermove",
    (e) => {
      teamCircles.forEach((c) => {
        const curX = parseFloat(c.style.getPropertyValue("--mx")) || 0;
        const curY = parseFloat(c.style.getPropertyValue("--my")) || 0;
        const r = c.getBoundingClientRect();
        // base centre (subtract the current magnetic offset to avoid drift)
        const cx = r.left + r.width / 2 - curX;
        const cy = r.top + r.height / 2 - curY;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < RADIUS) {
          const f = (1 - dist / RADIUS) * STRENGTH;
          c.style.setProperty("--mx", `${(dx * f).toFixed(1)}px`);
          c.style.setProperty("--my", `${(dy * f).toFixed(1)}px`);
        } else {
          c.style.setProperty("--mx", "0px");
          c.style.setProperty("--my", "0px");
        }
      });
    },
    { passive: true }
  );
  teamSectionEl.addEventListener("pointerleave", () => {
    teamCircles.forEach((c) => {
      c.style.setProperty("--mx", "0px");
      c.style.setProperty("--my", "0px");
    });
  });
}

// Application steps — top zone = previous card, bottom zone = next card.
const appSteps = document.querySelector(".app-steps");
if (appSteps) {
  const cards = [...appSteps.querySelectorAll(".app-card")];
  const dots = [...appSteps.querySelectorAll(".app-steps__dot")];
  const prevZone = appSteps.querySelector(".app-steps__zone--prev");
  const nextZone = appSteps.querySelector(".app-steps__zone--next");
  let stepIdx = 0;
  let exitTimer = null;
  const updateChrome = () => {
    dots.forEach((d, j) => d.classList.toggle("is-active", j === stepIdx));
    const atStart = stepIdx === 0;
    const atEnd = stepIdx === cards.length - 1;
    prevZone.disabled = atStart;
    nextZone.disabled = atEnd;
    // No "Prev" cursor on the first step, no "Next" on the last.
    if (atStart) prevZone.removeAttribute("data-cursor-label");
    else prevZone.setAttribute("data-cursor-label", "Prev");
    if (atEnd) nextZone.removeAttribute("data-cursor-label");
    else nextZone.setAttribute("data-cursor-label", "Next");
  };
  const goStep = (i) => {
    const target = Math.max(0, Math.min(cards.length - 1, i));
    if (target === stepIdx) return;
    const leaving = cards[stepIdx];
    stepIdx = target;
    cards.forEach((c) => c.classList.remove("is-exiting")); // clear any stale
    leaving.classList.remove("is-active");
    leaving.classList.add("is-exiting"); // rises up + shrinks out
    cards[stepIdx].classList.add("is-active"); // rises up from below into place
    if (exitTimer) clearTimeout(exitTimer);
    exitTimer = setTimeout(() => {
      cards.forEach((c) => {
        if (!c.classList.contains("is-active")) c.classList.remove("is-exiting");
      });
    }, 640);
    updateChrome();
  };
  prevZone.addEventListener("click", () => goStep(stepIdx - 1));
  nextZone.addEventListener("click", () => goStep(stepIdx + 1));
  cards[0].classList.add("is-active");
  updateChrome();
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
}

// All sections now exist in the DOM — start the anchored contextual CTA.
initAnchoredCTA();
