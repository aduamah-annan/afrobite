/* ==================================================================
   script.js – Restaurant homepage (layout-focused wireframe)
   ------------------------------------------------------------------
   All behaviour for index.html. Vanilla JavaScript, no libraries.
   Loaded from <head> with `defer`, and started on DOMContentLoaded.

   Features (each in its own named function):
     renderHomeDishes    – builds the dish cards from data/catalog.js (window.Catalog)
     initHomeBuy         – "Buy now" adds the dish to the shared cart, then opens customize-meal.html
     initFooterMenuLinks – footer "Menu" links from the catalog (every page)
     initImageFallbacks  – grey labelled slot when an image/video fails
     initHero            – renders the announcement board (+ slider)
     initMenuRanking     – shows the top 3 most-ordered dishes (algorithms.js) + "More dishes" card
     initGlowCard        – animated glow, border and character field around the "More dishes" card
     initDishGalleries   – photo slider on each dish card (+ random hover motion)
     initDishExtras      – add-ons + reviews carousels and the "Show reviews" toggle
     initNav             – mobile hamburger menu (+ initSearchGrow: search box widens as you type)
     initFooter          – footer support form validation (no sending)
   ================================================================== */

// ===== EDIT ANNOUNCEMENTS HERE =====
// The image/video fills the WHOLE hero section edge to edge, so it is cropped to fit
// the screen shape: use a wide image (about 1920x1080 or larger) and keep the
// important content near the centre.
// type: "image" or "video". For video, add "poster" (an image shown before play).
// heading: optional short line overlaid at the top of the image.
// caption: one line shown in the pill. Wrap words in **double asterisks** to make them bold.
// alt (optional): describes the image/video for screen readers.
//
// 1 item      -> shown on its own, no slider controls.
// 2+ items    -> slider with arrows, dots, swipe and auto-advance every 6 seconds.
// empty array -> the hero section is hidden.
const announcements = [
  // To show an item again, remove the // in front of its lines (or copy one):
  // {
  //   type: "image",
  //   src: "assets/images/landing-page-img.jpg",
  //   heading: "WHAT'S NEW?",
  //   caption: "Bringing African traditional meals right at your doorstep",
  //   alt: "Bowls of spiced potatoes, peas, beans and a puffed rice salad on a wooden table",
  // },
  // {
  //   type: "image",
  //   src: "assets/images/product_jollof-rice-with-grilled-chicken_01.jpg",
  //   heading: "NEW ON THE MENU",
  //   caption: "**20 dishes** from across Africa, from jollof rice to doro wat",
  //   alt: "Jollof rice served with grilled chicken",
  // },
  {
    type: "image",
    src: "assets/images/product_waakye-special_01.jpg",
    heading: "BUILD YOUR PLATE",
    caption: "Add **shito, kelewele or extra fish** to any dish",
    alt: "Waakye served with gari, spaghetti, boiled egg, wele and fried fish",
  },
  // A video slide looks like this (put the file in a videos/ folder first):
  // {
  //   type: "video",
  //   src: "videos/announcement.mp4",
  //   poster: "assets/images/landing-page-img.jpg",
  //   heading: "SHORT HEADING",
  //   caption: "One line with **bold words**",
  //   alt: "What the video shows",
  // },
];

// ===== SETTINGS =====
const HERO_AUTOPLAY_MS = 6000;
const SWIPE_THRESHOLD_PX = 40;
const GALLERY_MAX_DOTS = 5;
const GALLERY_AUTOPLAY_MS = 5000;   // home page dish photos: time on each photo before the next slides in
const GALLERY_STAGGER_MS = 700;     // extra delay per card on the first change, so the cards don't all flip together
const GALLERY_IDLE_JIGGLE_MS = [2000, 5000]; // random wait between "still alive" jiggles
const MOBILE_QUERY = window.matchMedia("(max-width: 768px)");
const REDUCED_MOTION_QUERY = window.matchMedia("(prefers-reduced-motion: reduce)");
const SVG_NS = "http://www.w3.org/2000/svg";

// ===== START-UP =====
// Parts that don't need the menu start as soon as the page has loaded
document.addEventListener("DOMContentLoaded", () => {
  initImageFallbacks();
  initHero();
  initNav();
  initPressFeedback();
  initFooter();
  initGlowCard();
});

// Parts built from the menu wait for it (it comes from the database:
// components/catalog-store)
const whenMenuReady = (fn) =>
  window.Catalog && window.Catalog.onReady ? window.Catalog.onReady(fn) : document.addEventListener("DOMContentLoaded", fn);
whenMenuReady(() => {
  renderHomeDishes(); // first: everything below works on the rendered cards
  initHomeBuy();
  initFooterMenuLinks();
  initMenuRanking(); // first: carousels below set up on the final order
  initDishGalleries();
  initDishExtras();
  initCartBadge();
});


/* ===== HELPERS ===== */

// Creates an element with an optional class name.
function createEl(tag, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

// Builds a small decorative inline SVG icon from path "d" strings.
function createIcon(paths) {
  const svg = document.createElementNS(SVG_NS, "svg");
  const attrs = {
    width: "18", height: "18", viewBox: "0 0 24 24", fill: "none",
    stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round",
    "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false",
  };
  Object.entries(attrs).forEach(([name, value]) => svg.setAttribute(name, value));
  paths.forEach((d) => {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  });
  return svg;
}

// Appends text to an element, turning **words** into <strong> (no innerHTML).
function appendRichText(parent, text) {
  text.split(/(\*\*[^*]+\*\*)/g).forEach((part) => {
    if (!part) return;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      const strong = document.createElement("strong");
      strong.textContent = part.slice(2, -2);
      parent.append(strong);
    } else {
      parent.append(document.createTextNode(part));
    }
  });
}


/* ===== IMAGE FALLBACKS ===== */

// Shows a centered slot-name label in place of any image or video that fails to load.
function initImageFallbacks() {
  const showFallback = (media) => {
    const slot = media.closest(".media-slot");
    if (!slot || slot.classList.contains("media-slot--failed")) return;
    media.hidden = true;
    slot.classList.add("media-slot--failed");
    const label = createEl("span", "media-slot__label");
    label.textContent = slot.dataset.slot || "media";
    slot.append(label);
  };

  // "error" does not bubble, so listen in the capture phase (also catches hero media added later).
  document.addEventListener("error", (event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement || target instanceof HTMLVideoElement) {
      showFallback(target);
    }
  }, true);

  // Catch anything that already failed before this script ran.
  document.querySelectorAll(".media-slot img").forEach((img) => {
    if (img.complete && img.naturalWidth === 0) showFallback(img);
  });
  document.querySelectorAll(".media-slot video").forEach((video) => {
    if (video.error) showFallback(video);
  });
} 


/* ===== HERO / ANNOUNCEMENT BOARD ===== */

// Renders the hero from `announcements`; adds a slider when there are 2 or more items.
function initHero() {
  const section = document.getElementById("hero");
  const board = document.getElementById("hero-board");
  if (!section || !board) return;

  const items = announcements.filter((item) => item && item.src);
  if (items.length === 0) {
    section.hidden = true;
    return;
  }

  const heading = createEl("h2", "hero__heading");
  const stage = createEl("div", "hero__stage");
  const track = createEl("div", "hero__track");
  const slides = items.map((item, index) => buildHeroSlide(item, index, items.length));
  const dots = [];
  let current = 0;

  track.append(...slides);
  stage.append(track);
  board.append(heading, stage);

  // Shows one slide, hides the others and updates heading + dots.
  const goTo = (index) => {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const isActive = i === current;
      slide.classList.toggle("is-active", isActive);
      slide.inert = !isActive;
      if (isActive) {
        slide.removeAttribute("aria-hidden");
      } else {
        slide.setAttribute("aria-hidden", "true");
        slide.querySelectorAll("video").forEach((video) => video.pause());
      }
    });
    dots.forEach((dot, i) => dot.setAttribute("aria-current", i === current ? "true" : "false"));
    heading.textContent = items[current].heading || "";
  };

  // Exactly one item: no slider controls.
  if (slides.length === 1) {
    goTo(0);
    return;
  }

  // --- Slider (2+ items) ---
  board.classList.add("hero__board--slider");
  section.setAttribute("aria-roledescription", "carousel");

  const prevBtn = createHeroArrow("prev", "Previous announcement", "m15 18-6-6 6-6");
  const nextBtn = createHeroArrow("next", "Next announcement", "m9 18 6-6-6-6");
  const dotsWrap = createEl("div", "hero__dots");

  items.forEach((_, i) => {
    const dot = createEl("button", "hero__dot");
    dot.type = "button";
    dot.setAttribute("aria-label", `Show announcement ${i + 1}`);
    dot.addEventListener("click", () => { goTo(i); restartAutoplay(); });
    dots.push(dot);
    dotsWrap.append(dot);
  });

  stage.append(prevBtn, nextBtn, dotsWrap);
  prevBtn.addEventListener("click", () => { goTo(current - 1); restartAutoplay(); });
  nextBtn.addEventListener("click", () => { goTo(current + 1); restartAutoplay(); });

  // Auto-advance: paused on mouse hover, keyboard focus, hidden tab, playing video or reduced motion.
  let timer = null;
  let isHovered = false;
  let hasFocus = false;
  let isVideoPlaying = false;

  const canAutoplay = () =>
    !REDUCED_MOTION_QUERY.matches && !isHovered && !hasFocus && !isVideoPlaying && !document.hidden;

  function restartAutoplay() {
    window.clearInterval(timer);
    timer = null;
    if (canAutoplay()) timer = window.setInterval(() => goTo(current + 1), HERO_AUTOPLAY_MS);
  }

  board.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") { isHovered = true; restartAutoplay(); }
  });
  board.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") { isHovered = false; restartAutoplay(); }
  });
  board.addEventListener("focusin", (e) => {
    hasFocus = e.target.matches(":focus-visible");
    restartAutoplay();
  });
  board.addEventListener("focusout", (e) => {
    if (!board.contains(e.relatedTarget)) { hasFocus = false; restartAutoplay(); }
  });
  ["play", "pause", "ended"].forEach((type) => {
    track.addEventListener(type, () => {
      isVideoPlaying = [...track.querySelectorAll("video")].some((v) => !v.paused && !v.ended);
      restartAutoplay();
    }, true);
  });
  document.addEventListener("visibilitychange", restartAutoplay);
  REDUCED_MOTION_QUERY.addEventListener("change", restartAutoplay);

  // Keyboard: left / right arrow keys while focus is on the slider controls.
  board.addEventListener("keydown", (e) => {
    if (e.target.closest("video")) return;
    if (e.key === "ArrowLeft") { goTo(current - 1); restartAutoplay(); }
    if (e.key === "ArrowRight") { goTo(current + 1); restartAutoplay(); }
  });

  // Touch: swipe left / right to change slides.
  let touchStartX = 0;
  let touchStartY = 0;
  let isTracking = false;
  stage.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) { isTracking = false; return; }
    isTracking = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (!isTracking) return;
    isTracking = false;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    if (Math.abs(dx) > SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      goTo(dx < 0 ? current + 1 : current - 1);
      restartAutoplay();
    }
  }, { passive: true });

  goTo(0);
  restartAutoplay();
}

// Builds one hero slide: a media slot (image or video) plus the caption pill.
function buildHeroSlide(item, index, total) {
  const slide = createEl("div", "hero__slide");
  const slot = createEl("div", "media-slot hero__media");
  const alt = item.alt || item.heading || "Announcement";
  slot.dataset.slot = total > 1 ? `hero-${index + 1}` : "hero";

  if (total > 1) {
    slide.setAttribute("role", "group");
    slide.setAttribute("aria-roledescription", "slide");
    slide.setAttribute("aria-label", `${index + 1} of ${total}`);
  }

  if (item.type === "video") {
    const video = document.createElement("video");
    video.controls = true;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.setAttribute("playsinline", "");
    video.setAttribute("aria-label", alt);
    if (item.poster) video.poster = item.poster;
    video.src = item.src;
    slot.append(video);
  } else {
    // The hero image is never lazy-loaded.
    const img = document.createElement("img");
    img.alt = alt;
    img.width = 1920;
    img.height = 1080;
    img.decoding = "async";
    if (index === 0) img.fetchPriority = "high";
    img.src = item.src;
    slot.append(img);
  }

  slide.append(slot);

  if (item.caption) {
    const caption = createEl("p", "hero__caption");
    appendRichText(caption, item.caption);
    slide.append(caption);
  }

  return slide;
}

// Creates a prev/next arrow button for the hero slider.
function createHeroArrow(direction, label, path) {
  const button = createEl("button", `btn btn--icon hero__arrow hero__arrow--${direction}`);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.append(createIcon([path]));
  return button;
}


/* ===== DISH PHOTO GALLERIES ===== */

// Adds the indicator (max 5 dots + "3 / 10" counter) and prev/next arrows under every dish gallery,
// plus the random hover motion on each photo frame.
function initDishGalleries() {
  document.querySelectorAll(".dish-gallery").forEach((gallery, i) => {
    initDishGallery(gallery, i);
    const track = gallery.querySelector(".dish-gallery__track");
    if (track) initGalleryHoverMotion(track);
  });
}

const randomBetween = (min, max) => min + Math.random() * (max - min);
const randomSign = () => (Math.random() < 0.5 ? -1 : 1);

// Hover moves for the photo frame. Each call returns [keyframes, durationMs] with
// randomised direction, strength and speed, so no two hovers look exactly alike.
// Moves that animate `scale` end at 1.03, the frame's CSS hover size.
const GALLERY_HOVER_MOVES = [
  function tiltSwing() {
    const a = randomBetween(0.6, 1.4) * randomSign();
    return [[{ rotate: "0deg" }, { rotate: `${a}deg`, offset: 0.45 }, { rotate: "0deg" }], randomBetween(800, 1100)];
  },
  function shrinkWiggle() {
    const s = randomBetween(0.96, 0.98);
    const a = randomBetween(0.5, 1) * randomSign();
    return [[
      { scale: 1, rotate: "0deg" },
      { scale: s, rotate: "0deg", offset: 0.25 },
      { scale: s, rotate: `${a}deg`, offset: 0.45 },
      { scale: s, rotate: `${-a}deg`, offset: 0.65 },
      { scale: 1.03, rotate: "0deg" },
    ], randomBetween(900, 1200)];
  },
  function hop() {
    const y = randomBetween(6, 12);
    return [[
      { translate: "0 0" },
      { translate: `0 ${-y}px`, offset: 0.4 },
      { translate: `0 ${y * 0.2}px`, offset: 0.7 },
      { translate: "0 0" },
    ], randomBetween(700, 950)];
  },
  function sway() {
    const a = randomBetween(0.6, 1.1) * randomSign();
    return [[
      { rotate: "0deg" },
      { rotate: `${a}deg`, offset: 0.2 },
      { rotate: `${-a * 0.7}deg`, offset: 0.45 },
      { rotate: `${a * 0.4}deg`, offset: 0.7 },
      { rotate: "0deg" },
    ], randomBetween(1000, 1300)];
  },
  function pop() {
    const s = randomBetween(1.05, 1.07);
    return [[{ scale: 1 }, { scale: s, offset: 0.4 }, { scale: 1.03 }], randomBetween(600, 850)];
  },
  function drift() {
    const x = randomBetween(4, 8) * randomSign();
    const a = Math.sign(x) * randomBetween(0.4, 0.8);
    return [[
      { translate: "0 0", rotate: "0deg" },
      { translate: `${x}px 0`, rotate: `${a}deg`, offset: 0.45 },
      { translate: "0 0", rotate: "0deg" },
    ], randomBetween(800, 1100)];
  },
];

// Small decaying side-to-side jiggle, played while the mouse rests on the photo.
function galleryIdleJiggle() {
  const a = randomBetween(0.4, 0.8) * randomSign();
  return [[
    { rotate: "0deg" },
    { rotate: `${a}deg`, offset: 0.15 },
    { rotate: `${-a}deg`, offset: 0.35 },
    { rotate: `${a * 0.5}deg`, offset: 0.55 },
    { rotate: `${-a * 0.25}deg`, offset: 0.75 },
    { rotate: "0deg" },
  ], randomBetween(650, 850)];
}

// Mouse only: a random move on every hover (never the same one twice in a row),
// then a jiggle every 5-10 s while the cursor stays. Off for reduced motion.
function initGalleryHoverMotion(track) {
  let lastMove = -1;
  let idleTimer = null;
  let running = null;

  const play = ([keyframes, duration]) => {
    if (running) running.cancel();
    running = track.animate(keyframes, { duration, easing: "ease-in-out" });
  };

  const scheduleIdle = () => {
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
      play(galleryIdleJiggle());
      scheduleIdle();
    }, randomBetween(...GALLERY_IDLE_JIGGLE_MS));
  };

  track.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse" || REDUCED_MOTION_QUERY.matches || MOBILE_QUERY.matches) return;
    let move;
    do { move = Math.floor(Math.random() * GALLERY_HOVER_MOVES.length); } while (move === lastMove);
    lastMove = move;
    play(GALLERY_HOVER_MOVES[move]());
    scheduleIdle();
  });

  track.addEventListener("pointerleave", () => {
    window.clearTimeout(idleTimer);
    if (running) running.cancel();
    running = null;
  });
}

// One gallery: a scroll-snap track of photos plus a controls row built here.
// Loops: after the last photo, photo 1 slides in from the right (a copy of
// photo 1 sits after the last one; once it is in view the track jumps back to
// the real photo 1 without animation). The arrows loop the same way.
// Autoplay: a new photo every GALLERY_AUTOPLAY_MS, paused while the mouse is
// over the gallery (the hover wiggle still plays), while a keyboard user is in
// it, while it is off screen, while the tab is hidden, or with reduced motion.
// `order` staggers the first change between cards.
function initDishGallery(gallery, order = 0) {
  const track = gallery.querySelector(".dish-gallery__track");
  if (!track) return;
  const slides = [...track.children];
  const total = slides.length;
  if (total < 2) return; // a single photo needs no controls

  // Copy of photo 1 after the last photo: hidden from screen readers and keyboard.
  const loopClone = slides[0].cloneNode(true);
  loopClone.setAttribute("aria-hidden", "true");
  loopClone.inert = true;
  loopClone.removeAttribute("data-slot");
  loopClone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  loopClone.querySelectorAll("img").forEach((img) => { img.alt = ""; });
  track.append(loopClone);

  const dotCount = Math.min(total, GALLERY_MAX_DOTS);
  const controls = createEl("div", "dish-gallery__controls");
  const status = createEl("div", "dish-gallery__status");
  const dotsWrap = createEl("div", "dish-gallery__dots");
  const dots = Array.from({ length: dotCount }, () => createEl("span", "dish-gallery__dot"));
  const counter = createEl("p", "dish-gallery__counter");
  const buttons = createEl("div", "dish-gallery__buttons");
  const prevBtn = createGalleryButton("Previous photo", "m15 18-6-6 6-6");
  const nextBtn = createGalleryButton("Next photo", "m9 18 6-6-6-6");

  dotsWrap.setAttribute("aria-hidden", "true"); // the counter carries the same info
  counter.setAttribute("aria-live", "polite");
  dotsWrap.append(...dots);
  status.append(dotsWrap, counter);
  buttons.append(prevBtn, nextBtn);
  controls.append(status, buttons);
  gallery.append(controls);

  let current = -1;
  const smooth = () => (REDUCED_MOTION_QUERY.matches ? "instant" : "smooth");
  const slideWidth = () => track.clientWidth;

  // Updates dots (sliding window of up to 5) and the counter.
  const render = (index) => {
    if (index === current) return;
    current = index;
    const start = Math.min(Math.max(index - Math.floor(dotCount / 2), 0), total - dotCount);
    dots.forEach((dot, i) => {
      const photo = start + i;
      const hasMoreBefore = i === 0 && start > 0;
      const hasMoreAfter = i === dotCount - 1 && start + dotCount < total;
      dot.classList.toggle("is-active", photo === index);
      dot.classList.toggle("is-edge", hasMoreBefore || hasMoreAfter);
    });
    counter.textContent = `${index + 1} / ${total}`;
  };

  // Moves one photo forward or back, looping at both ends.
  // `announce`: read the new counter to screen readers (manual moves only).
  const step = (direction, announce) => {
    counter.setAttribute("aria-live", announce ? "polite" : "off");
    const position = Math.round(track.scrollLeft / slideWidth());
    if (direction > 0) {
      // From the last photo this scrolls onto the copy of photo 1 (seamless).
      track.scrollTo({ left: (position + 1) * slideWidth(), behavior: smooth() });
      render((position + 1) % total);
    } else {
      // From photo 1: jump to the copy (looks identical), then slide back to the last photo.
      const from = position <= 0 ? total : position;
      if (position <= 0) track.scrollTo({ left: total * slideWidth(), behavior: "instant" });
      track.scrollTo({ left: (from - 1) * slideWidth(), behavior: smooth() });
      render(from - 1);
    }
  };

  // --- Autoplay ---
  let timer = null;
  let isHovered = false;
  let hasFocus = false;
  let isOnScreen = false;
  let firstRun = true;

  const canAutoplay = () =>
    !REDUCED_MOTION_QUERY.matches && !isHovered && !hasFocus && isOnScreen && !document.hidden;

  function restartAutoplay() {
    window.clearTimeout(timer);
    timer = null;
    if (!canAutoplay()) return;
    const delay = GALLERY_AUTOPLAY_MS + (firstRun ? order * GALLERY_STAGGER_MS : 0);
    timer = window.setTimeout(() => {
      firstRun = false;
      step(1, false);
      restartAutoplay();
    }, delay);
  }

  // Hover pauses (mouse only, so a tap on a phone doesn't stop it for good).
  gallery.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") { isHovered = true; restartAutoplay(); }
  });
  gallery.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") { isHovered = false; restartAutoplay(); }
  });
  // Keyboard users in the gallery: pause until they leave it.
  gallery.addEventListener("focusin", (e) => {
    hasFocus = e.target.matches(":focus-visible");
    restartAutoplay();
  });
  gallery.addEventListener("focusout", (e) => {
    if (!gallery.contains(e.relatedTarget)) { hasFocus = false; restartAutoplay(); }
  });
  // Only plays while the card is (mostly) on screen.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      isOnScreen = entry.isIntersecting;
      restartAutoplay();
    }, { threshold: 0.5 }).observe(track);
  } else {
    isOnScreen = true;
  }
  document.addEventListener("visibilitychange", restartAutoplay);
  REDUCED_MOTION_QUERY.addEventListener("change", restartAutoplay);

  // A manual move (arrow, swipe, trackpad, keys) gives the chosen photo the full GALLERY_AUTOPLAY_MS.
  prevBtn.addEventListener("click", () => { step(-1, true); restartAutoplay(); });
  nextBtn.addEventListener("click", () => { step(1, true); restartAutoplay(); });
  ["pointerdown", "wheel", "keydown"].forEach((type) => {
    track.addEventListener(type, () => {
      counter.setAttribute("aria-live", "polite");
      restartAutoplay();
    }, { passive: true });
  });

  // Follow every scroll; once the copy of photo 1 has settled in view,
  // jump back to the real photo 1 (identical, so nothing visibly changes).
  let settleTimer = null;
  track.addEventListener("scroll", () => {
    const position = Math.round(track.scrollLeft / slideWidth());
    render(position % total);
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      if (Math.round(track.scrollLeft / slideWidth()) >= total) {
        track.scrollTo({ left: 0, behavior: "instant" });
      }
    }, 150);
  }, { passive: true });

  // Left / right arrow keys while an arrow button has focus.
  buttons.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1, true); restartAutoplay(); }
    if (e.key === "ArrowRight") { e.preventDefault(); step(1, true); restartAutoplay(); }
  });

  render(0);
}

// Creates a round prev/next button for a dish gallery.
function createGalleryButton(label, path) {
  const button = createEl("button", "btn btn--icon dish-gallery__btn");
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.append(createIcon([path]));
  return button;
}


/* ===== ADD-ONS + REVIEWS ===== */

// Sets up every dish's add-ons/reviews area: a carousel for each, and the layout mode.
function initDishExtras() {
  document.querySelectorAll(".dish-extras").forEach(initDishExtrasBlock);
}

// If all add-ons fit beside the reviews (desktop), both show side by side. Otherwise
// the reviews hide off-screen behind a "Show reviews" / "Hide reviews" toggle.
function initDishExtrasBlock(extras) {
  const addons = extras.querySelector(".addons");
  const reviews = extras.querySelector(".reviews");
  const addonTrack = addons && addons.querySelector(".addons__list");
  const reviewTrack = reviews && reviews.querySelector(".reviews__list");
  if (addonTrack) initCarousel(addonTrack, addons, "add-on");
  if (reviewTrack) initCarousel(reviewTrack, reviews, "review");
  if (!addonTrack || !reviews) return;

  const toggle = createEl("button", "btn dish-extras__toggle");
  toggle.type = "button";
  if (reviews.id) toggle.setAttribute("aria-controls", reviews.id);
  extras.append(toggle);

  let showing = false;

  // Hidden panels are taken out of the tab order and away from screen readers.
  const applyInert = () => {
    const isToggle = extras.classList.contains("is-toggle");
    reviews.inert = isToggle && !showing;
    addons.inert = isToggle && showing && MOBILE_QUERY.matches; // desktop keeps one card usable
  };

  const setShowing = (value) => {
    showing = value;
    extras.classList.toggle("is-showing-reviews", value);
    toggle.setAttribute("aria-expanded", String(value));
    toggle.textContent = value ? "Hide reviews" : "Show reviews";
    applyInert();
  };

  // Measures sizes into CSS variables and picks side-by-side or toggle mode.
  const layout = () => {
    const cs = getComputedStyle(extras);
    const innerWidth = extras.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    extras.style.setProperty("--extras-w", `${innerWidth}px`);

    const firstCard = addonTrack.firstElementChild;
    if (firstCard) {
      const card = firstCard.getBoundingClientRect();
      extras.style.setProperty("--addon-card-w", `${card.width}px`);
      extras.style.setProperty("--addon-card-h", `${card.height}px`);
    }

    const gap = parseFloat(cs.getPropertyValue("--extras-gap")) || 0;
    const reviewWidth = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--review-w")) || 0;
    // Width of all add-on cards in a row (not scrollWidth: that is never less than the box itself).
    const first = addonTrack.firstElementChild;
    const last = addonTrack.lastElementChild;
    const addonsWidth = first ? last.offsetLeft + last.offsetWidth - first.offsetLeft : 0;
    const fits = !MOBILE_QUERY.matches && addonsWidth + gap + reviewWidth <= innerWidth;

    extras.classList.toggle("is-toggle", !fits);
    toggle.hidden = fits;
    if (fits && showing) setShowing(false);
    applyInert();
  };

  toggle.addEventListener("click", () => setShowing(!showing));
  setShowing(false);
  layout();
  new ResizeObserver(layout).observe(extras);
}

// Prev/next buttons plus a position indicator (up to 5 dots + "2 / 6" counter) under a
// horizontal scroll-snap row. The counter shows the last fully visible card, so it
// reads "6 / 6" once you reach the end. Everything hides when all cards fit.
function initCarousel(track, container, itemName) {
  const total = track.children.length;
  const controls = createEl("div", "carousel-controls");
  const buttons = createEl("div", "carousel-controls__buttons");
  const prevBtn = createGalleryButton(`Previous ${itemName}`, "m15 18-6-6 6-6");
  const nextBtn = createGalleryButton(`Next ${itemName}`, "m9 18 6-6-6-6");
  const indicator = createIndicator(total);
  buttons.append(prevBtn, nextBtn);
  controls.append(buttons, indicator.element);
  container.append(controls);

  // One card width plus the gap between cards.
  const step = () => {
    const first = track.firstElementChild;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return first ? first.getBoundingClientRect().width + gap : track.clientWidth;
  };

  // Index of the last card that is fully in view.
  const lastVisibleIndex = () => {
    const right = track.getBoundingClientRect().right + 2;
    let last = 0;
    [...track.children].forEach((card, i) => {
      if (card.getBoundingClientRect().right <= right) last = i;
    });
    return last;
  };

  const update = () => {
    const max = track.scrollWidth - track.clientWidth;
    const focused = document.activeElement;
    controls.hidden = max <= 1;
    prevBtn.disabled = track.scrollLeft <= 1;
    nextBtn.disabled = track.scrollLeft >= max - 1;
    if (focused === prevBtn && prevBtn.disabled) nextBtn.focus();
    if (focused === nextBtn && nextBtn.disabled) prevBtn.focus();
    indicator.update(lastVisibleIndex());
  };

  const scrollByStep = (direction) => {
    track.scrollBy({
      left: direction * step(),
      behavior: REDUCED_MOTION_QUERY.matches ? "auto" : "smooth",
    });
  };

  prevBtn.addEventListener("click", () => scrollByStep(-1));
  nextBtn.addEventListener("click", () => scrollByStep(1));
  track.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(track);
  update();
}

// Dots (sliding window of up to GALLERY_MAX_DOTS; edge dots shrink when more exist
// beyond them) plus an "n / total" counter. Shared look with the dish photo gallery.
function createIndicator(total) {
  const element = createEl("div", "dish-gallery__status");
  const dotsWrap = createEl("div", "dish-gallery__dots");
  const dotCount = Math.min(total, GALLERY_MAX_DOTS);
  const dots = Array.from({ length: dotCount }, () => createEl("span", "dish-gallery__dot"));
  const counter = createEl("p", "dish-gallery__counter");
  dotsWrap.setAttribute("aria-hidden", "true"); // the counter carries the same info
  counter.setAttribute("aria-live", "polite");
  dotsWrap.append(...dots);
  element.append(dotsWrap, counter);

  let current = -1;
  const update = (index) => {
    if (index === current) return;
    current = index;
    const start = Math.min(Math.max(index - Math.floor(dotCount / 2), 0), total - dotCount);
    dots.forEach((dot, i) => {
      const position = start + i;
      const hasMoreBefore = i === 0 && start > 0;
      const hasMoreAfter = i === dotCount - 1 && start + dotCount < total;
      dot.classList.toggle("is-active", position === index);
      dot.classList.toggle("is-edge", hasMoreBefore || hasMoreAfter);
    });
    counter.textContent = `${index + 1} / ${total}`;
  };

  return { element, update };
}


/* ===== NAVIGATION ===== */

// Mobile hamburger: toggles the links + search panel, closes on Escape or link tap.
// Hand-written navs (index.html): show the cart count saved by the cart
// pages. Navs rendered by components/site-header do this themselves.
function initCartBadge() {
  const key = window.SITE_CONFIG?.header?.cart?.storageKey || "aa-afrobite-cart";
  let count = null;
  try {
    const items = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(items)) count = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  } catch (err) {
    return;
  }
  if (count === null) return;
  document.querySelectorAll(".nav__cart").forEach((cart) => {
    if (cart.closest("[data-site-header]")) return;
    cart.setAttribute("aria-label", `Cart, ${count} ${count === 1 ? "item" : "items"}`);
    const badge = cart.querySelector(".nav__badge");
    if (badge) badge.textContent = String(count);
  });
}

function initNav() {
  const toggle = document.querySelector(".nav__toggle");
  const menu = document.getElementById("nav-menu");
  const search = document.querySelector(".nav__search");
  if (!toggle || !menu) return;

  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";
  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
    document.documentElement.classList.toggle("is-menu-open", open); // full-height panel: page stays still
  };

  toggle.addEventListener("click", () => setOpen(!isOpen()));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });

  menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) setOpen(false);
  });

  // Leaving the mobile layout always resets the panel.
  MOBILE_QUERY.addEventListener("change", (e) => {
    if (!e.matches) setOpen(false);
  });

  // Submitting is handled by components/site-search (opens the menu page's
  // dish search); this only keeps the page from reloading if it is missing.
  if (search) {
    search.addEventListener("submit", (e) => e.preventDefault());
    initSearchGrow(search);
  }
}

// Search arrow buttons: .is-pressed while the finger is on them, and for a
// moment after a quick tap so the lighter colour can be seen (CSS: phones only).
const PRESS_MIN_MS = 180;
function initPressFeedback() {
  const SELECTOR = ".nav__search-btn";
  document.addEventListener("pointerdown", (event) => {
    const btn = event.target.closest(SELECTOR);
    if (!btn) return;
    const start = Date.now();
    btn.classList.add("is-pressed");
    const release = () => {
      ["pointerup", "pointercancel"].forEach((type) => document.removeEventListener(type, release));
      setTimeout(() => btn.classList.remove("is-pressed"), Math.max(0, PRESS_MIN_MS - (Date.now() - start)));
    };
    ["pointerup", "pointercancel"].forEach((type) => document.addEventListener(type, release));
  });
}

// Widens the search box (leftwards, up to its CSS max-width) when the typed text no longer fits.
function initSearchGrow(form) {
  const input = form.querySelector(".nav__search-input");
  if (!input) return;
  const ctx = document.createElement("canvas").getContext("2d");
  const TEXT_BUFFER_PX = 8;

  const update = () => {
    if (!input.value) {
      form.style.removeProperty("--search-live-w");
      return;
    }
    const cs = getComputedStyle(input);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const textWidth = ctx.measureText(input.value).width;
    const needed = textWidth + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + TEXT_BUFFER_PX;
    form.style.setProperty("--search-live-w", `${Math.ceil(needed)}px`);
  };

  input.addEventListener("input", update);
}


/* ===== HOME DISHES (rendered from data/catalog.js) ===== */

// Every dish card on the home page is built here from window.Catalog
// (components/catalog-store), in the same markup the styles and the
// gallery / add-on / review scripts expect. Nothing dish-specific is in
// index.html. initMenuRanking then shows the top 3 and hides the rest.
const HOME_TEXT = {
  priceLabel: "Price",
  buy: "Buy now",
  soldOut: "Sold out",
  learnMore: "Learn more",
  // "Learn more" + the arrow: the dish's row in the menu page's "Let us guide you" section
  learnMoreHref: (id) => `menu.html#guide-${encodeURIComponent(id)}`,
  // "Buy now": the cart / "Customize your meal" page
  buyHref: () => window.SITE_CONFIG?.header?.cart?.href || "customize-meal.html",
  addOnsTitle: "Add-ons",
  reviewsTitle: "Customer reviews",
  empty: "No dishes are available right now. Please check back soon.",
};
const PLACEHOLDER_IMG = "assets/images/placeholder-dish.svg";
const STAR_PATH = "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z";

// Element with a class and plain text (never HTML).
function textEl(tag, className, text) {
  const el = createEl(tag, className);
  if (text != null) el.textContent = text;
  return el;
}

// A media slot (<div>, or <li> in a gallery) with an <img>; no url = the grey slot only.
function mediaSlot(tag, className, slotName, url, alt, width, height) {
  const slot = createEl(tag, `media-slot ${className}`);
  slot.dataset.slot = slotName;
  if (url) {
    const img = createEl("img");
    Object.assign(img, { src: url, alt: alt || "", width, height, loading: "lazy", decoding: "async" });
    slot.append(img);
  }
  return slot;
}

function renderHomeDishes() {
  const list = document.querySelector(".menu__list[data-home-limit]");
  if (!list || !window.Catalog) return;
  const products = window.Catalog.products();
  if (products.length === 0) {
    list.replaceChildren(textEl("p", "menu__empty", HOME_TEXT.empty));
    return;
  }
  list.replaceChildren(...products.map(buildDishBlock));
}

function buildDishBlock(product) {
  const C = window.Catalog;
  const block = createEl("article", "dish-block");
  block.dataset.dishId = product.id;
  block.setAttribute("aria-labelledby", `${product.id}-title`);

  // A) Dish card: photo gallery + text and buttons
  const card = createEl("div", "dish-card");

  const gallery = createEl("div", "dish-gallery dish-card__media");
  const track = createEl("ul", "dish-gallery__track");
  track.tabIndex = 0;
  track.setAttribute("aria-label", `${product.name} photos`);
  const photos = product.photos && product.photos.length
    ? product.photos
    : [{ url: PLACEHOLDER_IMG, alt: product.name }]; // no photos: one placeholder
  photos.forEach((photo, i) => {
    track.append(mediaSlot("li", "dish-gallery__slide", `${product.id}-photo-${i + 1}`, photo.url, photo.alt, 1000, 800));
  });
  gallery.append(track);

  const body = createEl("div", "dish-card__body");
  const title = textEl("h3", "dish-card__title", product.name);
  title.id = `${product.id}-title`;
  const price = createEl("p", "dish-card__price");
  price.append(
    textEl("span", "dish-card__price-label", HOME_TEXT.priceLabel),
    textEl("span", "dish-card__price-amount", C.formatCents(product.price))
  );
  if (product.priceLabel) price.append(textEl("span", "dish-card__price-label", product.priceLabel));

  const actions = createEl("div", "dish-card__actions");
  const details = createEl("a", "btn btn--icon btn--ghost dish-card__icon-btn");
  details.href = HOME_TEXT.learnMoreHref(product.id);
  details.setAttribute("aria-label", `${product.name}: ${HOME_TEXT.learnMore}`);
  details.append(createIcon(["M5 12h14M13 6l6 6-6 6"]));

  const isAvailable = product.isAvailable !== false;
  const buy = textEl("button", "btn btn--block btn--glow dish-card__primary", isAvailable ? HOME_TEXT.buy : HOME_TEXT.soldOut);
  buy.type = "button";
  buy.dataset.productId = product.id;
  buy.disabled = !isAvailable;
  if (isAvailable) buy.setAttribute("aria-label", `${HOME_TEXT.buy}: ${product.name}`);

  const learn = createEl("a", "btn btn--ghost dish-card__secondary");
  learn.href = HOME_TEXT.learnMoreHref(product.id);
  learn.append(document.createTextNode(`${HOME_TEXT.learnMore} `), createIcon(["M7 17 17 7M8 7h9v9"]));
  learn.setAttribute("aria-label", `${HOME_TEXT.learnMore}: ${product.name}`);

  actions.append(details, buy, learn);
  body.append(title, textEl("p", "dish-card__desc", product.description), price, actions);
  card.append(gallery, body);
  block.append(card);

  // B) Add-ons + reviews (left out when the dish has neither)
  const addOns = C.getAddOns(product);
  const reviews = C.getReviews(product.id);
  if (addOns.length || reviews.length) {
    const extras = createEl("div", "dish-extras");
    if (addOns.length) extras.append(buildAddOnsSection(product, addOns));
    if (reviews.length) extras.append(buildReviewsSection(product, reviews));
    block.append(extras);
  }
  return block;
}

// Shared with the menu page's "Learn more" pop-up (components/dish-details),
// so add-ons and reviews look and behave the same on both pages.
window.DishExtras = { buildAddOnsSection, buildReviewsSection, initCarousel };

function buildAddOnsSection(product, addOns) {
  const section = createEl("section", "addons");
  section.setAttribute("aria-labelledby", `${product.id}-addons-title`);
  const heading = textEl("h4", "dish-extras__title", HOME_TEXT.addOnsTitle);
  heading.id = `${product.id}-addons-title`;
  const list = createEl("ul", "addons__list");
  list.tabIndex = 0;
  list.setAttribute("aria-label", `${product.name} add-ons`);
  addOns.forEach((addOn) => {
    const li = createEl("li", "addon-card");
    const photo = addOn.photo || { url: PLACEHOLDER_IMG, alt: addOn.name };
    const info = createEl("div", "addon-card__body");
    info.append(textEl("h5", "addon-card__name", addOn.name));
    if (addOn.description) info.append(textEl("p", "addon-card__desc", addOn.description));
    info.append(textEl("p", "addon-card__price", `+ ${window.Catalog.formatCents(addOn.price)}`));
    li.append(mediaSlot("div", "addon-card__media", `${product.id}-addon-${addOn.id}`, photo.url, photo.alt, 400, 525), info);
    list.append(li);
  });
  section.append(heading, list);
  return section;
}

// Review cards: the text is cut with "…" when it doesn't fit, and those
// cards get a "See all" button (top right, beside the name).
//   options.maxLines  fixed line limit (menu page pop-up: 3)
//   no maxLines       the card keeps its height (home: as tall as an add-on
//                     card) and the text fills as many lines as fit
// "See all" raises the card above the row and grows it to fit up to
// REVIEW_EXPAND.maxLines lines (more scrolls inside, no scrollbar). See
// initReviewExpand below.
// Review rows show at most `max` reviews; when a dish has more, a last
// "View more" card (no fill, text centred) links to all of them. Used by
// every review row on the site (home page and the dish details pop-up).
const REVIEW_PREVIEW = {
  max: 7,
  label: "View more",
  ariaLabel: "View all {count} reviews of {name}",
  href: "reviews.html?product={id}", // the full reviews page for one dish
};

const REVIEW_EXPAND = {
  more: "See all",
  less: "See less",
  maxLines: 10,      // open card: at most this many lines of text, then it scrolls
  raisePx: 6,        // open card lifts this far
};

function buildReviewsSection(product, reviews, options = {}) {
  const section = createEl("section", "reviews");
  section.id = `${product.id}-reviews`;
  section.setAttribute("aria-labelledby", `${product.id}-reviews-title`);
  const heading = textEl("h4", "dish-extras__title", HOME_TEXT.reviewsTitle);
  heading.id = `${product.id}-reviews-title`;
  const list = createEl("ul", "reviews__list");
  list.tabIndex = 0;
  list.setAttribute("aria-label", `${product.name} customer reviews`);
  if (options.maxLines) {
    list.classList.add("reviews__list--lines");
    list.style.setProperty("--review-lines", String(options.maxLines));
  } else {
    list.classList.add("reviews__list--fill");
  }

  const shown = reviews.length > REVIEW_PREVIEW.max ? reviews.slice(0, REVIEW_PREVIEW.max) : reviews;
  shown.forEach((review) => {
    const li = createEl("li", "review-card");
    const head = createEl("div", "review-card__head");
    const who = createEl("div", "review-card__who");
    const stars = createEl("p", "review-card__stars");
    stars.setAttribute("role", "img");
    stars.setAttribute("aria-label", `Rated ${review.rating} out of 5`);
    for (let i = 1; i <= 5; i += 1) {
      const star = document.createElementNS(SVG_NS, "svg");
      Object.entries({ width: "14", height: "14", viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true", focusable: "false" })
        .forEach(([k, v]) => star.setAttribute(k, v));
      if (i > review.rating) star.setAttribute("class", "is-empty");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", STAR_PATH);
      star.append(path);
      stars.append(star);
    }
    who.append(textEl("p", "review-card__name", review.authorName), stars);

    const more = textEl("button", "review-card__more", REVIEW_EXPAND.more);
    more.type = "button";
    more.hidden = true; // shown only when the text is cut off
    more.setAttribute("aria-expanded", "false");
    more.setAttribute("aria-label", `${REVIEW_EXPAND.more}: review by ${review.authorName}`);
    head.append(mediaSlot("div", "review-card__avatar", `${review.id}-avatar`, review.avatarUrl, "", 44, 44), who, more);

    const date = createEl("p", "review-card__date");
    const time = textEl("time", null, window.Catalog.relativeDate(review.date));
    time.dateTime = review.date;
    date.append(time);

    li.append(head, textEl("p", "review-card__text", review.text), date);
    list.append(li);
  });

  if (shown.length < reviews.length) {
    const fillIn = (t) => t.replace(/\{(\w+)\}/g, (m, k) => ({ id: encodeURIComponent(product.id), name: product.name, count: reviews.length })[k] ?? m);
    const li = createEl("li", "review-card review-card--view-more");
    const link = textEl("a", "review-card__view-more", REVIEW_PREVIEW.label);
    link.href = fillIn(REVIEW_PREVIEW.href);
    link.setAttribute("aria-label", fillIn(REVIEW_PREVIEW.ariaLabel));
    li.append(link);
    list.append(li);
  }
  section.append(heading, list);
  initReviewExpand(section, list, options.floor);
  return section;
}

// Line limits, the "See all" buttons and the raised open card.
// The row scrolls sideways, which clips anything taller than it, so the open
// card is a copy laid on top of the section at the same spot (the original
// stays in place, invisible, so the row doesn't move).
// floor (optional): { selector, gap, media }. While "media" matches, an open
// card never reaches lower than "gap" px above the element "selector" (e.g.
// the pop-up's Order now bar); the pop-up scrolls up first to make room.
function initReviewExpand(section, list, floor) {
  const fill = list.classList.contains("reviews__list--fill");
  const reduced = () => REDUCED_MOTION_QUERY.matches;
  let open = null; // { card, overlay, cleanup }

  // --- cut text + show "See all" where needed ---
  function refresh() {
    list.querySelectorAll(".review-card").forEach((card) => {
      const text = card.querySelector(".review-card__text");
      const more = card.querySelector(".review-card__more");
      if (!text || !more) return;
      if (fill) {
        // as many whole lines as fit in the space the card leaves for text;
        // the box is then cut to exactly those lines (no half line under "…")
        text.style.maxHeight = "";
        const lh = parseFloat(getComputedStyle(text).lineHeight) || 20;
        const lines = Math.max(1, Math.floor((text.clientHeight + 1) / lh));
        text.style.setProperty("--review-lines", String(lines));
        text.style.maxHeight = `${lines * lh}px`;
      }
      more.hidden = text.scrollHeight <= text.clientHeight + 2;
    });
  }

  // --- open ---
  function expand(card) {
    collapse(false);
    const sectionRect = section.getBoundingClientRect();
    const rect = card.getBoundingClientRect();
    const overlay = card.cloneNode(true);
    overlay.classList.add("review-card--open");
    overlay.setAttribute("role", "group");
    overlay.setAttribute("aria-label", `Review by ${card.querySelector(".review-card__name")?.textContent || ""}`);
    Object.assign(overlay.style, {
      left: `${rect.left - sectionRect.left}px`,
      top: `${rect.top - sectionRect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    });
    const text = overlay.querySelector(".review-card__text");
    text.style.removeProperty("--review-lines");
    text.style.maxHeight = "";
    const less = overlay.querySelector(".review-card__more");
    less.textContent = REVIEW_EXPAND.less;
    less.setAttribute("aria-expanded", "true");
    less.setAttribute("aria-label", `${REVIEW_EXPAND.less}: review by ${card.querySelector(".review-card__name")?.textContent || ""}`);
    section.append(overlay);

    // height: everything up to REVIEW_EXPAND.maxLines lines, never shorter than the card
    const cs = getComputedStyle(overlay);
    const lh = parseFloat(getComputedStyle(text).lineHeight) || 20;
    const chrome = text.offsetTop - overlay.clientTop + parseFloat(cs.paddingBottom);
    const maxH = Math.ceil(chrome + REVIEW_EXPAND.maxLines * lh);
    overlay.style.height = "auto";
    const natural = Math.ceil(overlay.getBoundingClientRect().height);
    let target = Math.max(rect.height, Math.min(natural, maxH));
    overlay.style.height = `${rect.height}px`; // back to card size first: the tall
    target = fitAboveFloor(card, target);         // measuring copy must not stretch the scroll area

    card.style.visibility = "hidden";
    card.querySelector(".review-card__more").setAttribute("aria-expanded", "true");
    void overlay.offsetHeight; // start the transition from the card's own size
    overlay.style.height = `${target}px`;
    overlay.style.setProperty("--review-raise", `${-REVIEW_EXPAND.raisePx}px`);
    overlay.classList.add("is-raised");
    less.focus({ preventScroll: true });

    less.addEventListener("click", () => collapse(true));
    const onPointer = (e) => { if (!overlay.contains(e.target)) collapse(false); };
    const onKey = (e) => { if (e.key === "Escape" && open) { e.stopPropagation(); e.preventDefault(); collapse(true); } };
    const onScroll = () => collapse(false);
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    list.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    open = {
      card, overlay,
      cleanup() {
        document.removeEventListener("pointerdown", onPointer, true);
        document.removeEventListener("keydown", onKey, true);
        list.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
      },
    };
  }

  // Keep the open card's bottom floor.gap px above the floor element.
  // Scrolls the nearest scroll box up first (as far as the card's top allows).
  function fitAboveFloor(card, target) {
    if (!floor || (floor.media && !window.matchMedia(floor.media).matches)) return target;
    const floorEl = section.closest("dialog, body").querySelector(floor.selector);
    if (!floorEl) return target;
    const gap = floor.gap || 0;
    const top = () => card.getBoundingClientRect().top - REVIEW_EXPAND.raisePx;
    let room = floorEl.getBoundingClientRect().top - gap - top();
    const scroller = scrollParent(section);
    if (room < target && scroller) {
      const ceiling = scroller.getBoundingClientRect().top + gap;
      const by = Math.max(0, Math.min(target - room, top() - ceiling));
      const before = scroller.scrollTop;
      scroller.scrollTop = before + by;
      room += scroller.scrollTop - before;
    }
    const minH = card.getBoundingClientRect().height;
    return Math.max(minH, Math.min(target, Math.floor(room)));
  }

  function scrollParent(el) {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY;
      if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p;
    }
    return null;
  }

  // --- close (refocus: put keyboard focus back on "See all") ---
  function collapse(refocus) {
    if (!open) return;
    const { card, overlay, cleanup } = open;
    open = null;
    cleanup();
    const hadFocus = overlay.contains(document.activeElement);
    const button = card.querySelector(".review-card__more");
    button.setAttribute("aria-expanded", "false");
    const finish = () => {
      overlay.remove();
      card.style.visibility = "";
      if ((refocus || hadFocus) && button.isConnected) button.focus({ preventScroll: true });
    };
    if (reduced() || !overlay.isConnected) { finish(); return; }
    overlay.classList.remove("is-raised");
    overlay.style.height = `${card.getBoundingClientRect().height}px`;
    let done = false;
    const end = () => { if (!done) { done = true; finish(); } };
    overlay.addEventListener("transitionend", (e) => { if (e.propertyName === "height") end(); });
    setTimeout(end, 400); // in case no transition runs
  }

  list.addEventListener("click", (e) => {
    const button = e.target.closest(".review-card__more");
    if (button) expand(button.closest(".review-card"));
  });

  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => refresh());
    ro.observe(list);
    list.querySelectorAll(".review-card").forEach((card) => ro.observe(card));
  } else {
    window.addEventListener("resize", refresh);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
}

// "Buy now" on a home dish card: adds the dish (no add-ons) to the shared
// cart saved in the browser, then goes straight to the "Customize your
// meal" page, where the customer picks add-ons, quantities or more dishes.
function initHomeBuy() {
  const list = document.querySelector(".menu__list[data-home-limit]");
  if (!list || !window.CartStore || !window.Catalog) return;

  list.addEventListener("click", (event) => {
    const button = event.target.closest(".dish-card__primary[data-product-id]");
    if (!button || button.disabled) return;
    const product = window.Catalog.getProduct(button.dataset.productId);
    if (!product || product.isAvailable === false) return;
    window.CartStore.addProduct(product.id, []);
    button.disabled = true; // no double add while the next page loads
    window.location.href = HOME_TEXT.buyHref();
  });
  // Back button (page restored from cache): make the buttons usable again.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    list.querySelectorAll(".dish-card__primary[data-product-id]").forEach((btn) => {
      const product = window.Catalog.getProduct(btn.dataset.productId);
      btn.disabled = !product || product.isAvailable === false;
    });
  });
}

// Footer "Menu" group, on every page that loads the catalog (without it,
// the links in the HTML stay). Sold-out dishes are never listed.
//   - showAllUpTo dishes or fewer in the catalog: every dish is listed.
//   - more than that: only the `top` most-ordered dishes (DishRanking in
//     scripts/algorithms.js, from each dish's orderCount), then a
//     "All dishes" link to the menu page.
// Each dish opens the menu page at its card in the "What are you craving"
// carousel (menu.html#dish-<id>, handled in scripts/pages/menu-page.js).
const FOOTER_MENU = {
  showAllUpTo: 5,
  top: 4,
  moreLabel: "All dishes",
  moreHref: "menu.html",
  dishHref: (id) => `menu.html#dish-${encodeURIComponent(id)}`,
  maxWords: 5,      // longer dish names are cut to this many words + "..."
  ellipsis: "...",
};

// "Waakye Special with Gari, Spaghetti, Boiled ..." -> "Waakye Special with Gari, Spaghetti..."
// (a comma or other punctuation left at the cut is dropped first).
function shortName(name) {
  const words = String(name).trim().split(/\s+/);
  if (words.length <= FOOTER_MENU.maxWords) return words.join(" ");
  return words.slice(0, FOOTER_MENU.maxWords).join(" ").replace(/[\s,;:.\-–—&]+$/, "") + FOOTER_MENU.ellipsis;
}
function initFooterMenuLinks() {
  if (!window.Catalog) return;
  const list = document.querySelector('.footer-group[aria-label="Menu"] .footer-links');
  if (!list) return;
  const all = window.Catalog.products();
  const available = all.filter((p) => p.isAvailable !== false);
  if (available.length === 0) return;

  // the limit counts every dish in the catalog; sold-out ones are just not listed
  let dishes = available;
  const showMore = all.length > FOOTER_MENU.showAllUpTo;
  if (showMore) {
    const ranked = window.DishRanking
      ? window.DishRanking.rankDishes(available.map((p, index) => ({ ...p, index })))
      : [...available].sort((a, b) => (Number(b.orderCount) || 0) - (Number(a.orderCount) || 0));
    dishes = ranked.slice(0, FOOTER_MENU.top);
  }

  const link = (text, href) => {
    const li = createEl("li");
    const a = textEl("a", null, text);
    a.href = href;
    li.append(a);
    return li;
  };
  const items = dishes.map((dish) => {
    const li = link(shortName(dish.name), FOOTER_MENU.dishHref(dish.id));
    const a = li.firstElementChild;
    if (a.textContent !== dish.name) {
      a.title = dish.name;                    // full name on hover
      a.setAttribute("aria-label", dish.name); // and for screen readers
    }
    return li;
  });
  if (showMore) items.push(link(FOOTER_MENU.moreLabel, FOOTER_MENU.moreHref));
  list.replaceChildren(...items);
}


/* ===== MENU RANKING ===== */

// Reads each rendered dish, asks algorithms.js (DishRanking) for the
// most-ordered ones, re-orders the list, and keeps only the top N visible.
// When some are hidden, the "More dishes" card under the list is shown.
function initMenuRanking() {
  const list = document.querySelector(".menu__list[data-home-limit]");
  const moreCard = document.querySelector(".glow-card");
  if (!list || !window.DishRanking) return;

  const limit = Number(list.dataset.homeLimit) || 3;
  const blocks = [...list.querySelectorAll(":scope > .dish-block[data-dish-id]")];
  if (blocks.length === 0) return;

  // Order counts, availability and ratings come from the catalog.
  const dishes = blocks.map((block, index) => {
    const id = block.dataset.dishId;
    const product = window.Catalog ? window.Catalog.getProduct(id) : null;
    const { average, count } = window.Catalog ? window.Catalog.getRating(id) : { average: 0, count: 0 };
    return {
      id, index, block,
      orderCount: product ? product.orderCount : 0,
      isAvailable: product ? product.isAvailable !== false : true,
      rating: average,
      reviewCount: count,
    };
  });

  const { top, rest } = window.DishRanking.getTopDishes(dishes, limit);
  [...top, ...rest].forEach((dish) => list.append(dish.block));
  if (rest.length === 0) return; // everything fits: show all, no "More dishes" card

  rest.forEach((dish) => { dish.block.hidden = true; });
  if (moreCard) moreCard.hidden = false;
}


/* ===== GLOW CARD ===== */

// One shared clock drives everything: the two glows orbit the card's
// rounded-rectangle outline (180° apart, constant speed), the border's
// conic gradient follows them, both breathe together, and the characters
// they light up step to the next symbol once as a glow sweeps past.
// No randomness in the motion. Pauses off-screen / in a hidden tab and
// resumes from the same clock time. Reduced motion: stays static (CSS).
const GLOW_CARD = {
  loopMs: 14000,          // one orbit at rest
  loopHoverMs: 9000,      // one orbit on hover / focus
  breathMs: 5000,
  fadeInMs: 600,
  intensityUpMs: 400,     // ease-out to hover intensity
  intensityDownMs: 600,
  glowBaseOpacity: 0.9,   // × intensity × breathing (capped at 1)
  charCell: 18,
  charReach: 120,         // px from a glow centre where characters fade out
  charMaxAlpha: [0.35, 0.6], // rest, hover
  charSet: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+*.:=#@&%σμλβΩπΔ"],
  canvasBleed: 100,       // matches inset: -100px in styles.css
  hotRadius: [90, 110],   // lit border segment, rest .. hover (px)
  ringBleed: 32,          // matches --gc-ring-bleed in styles.css
  ringOffset: 3,          // ring centre line sits this far outside the card edge
  ringWidth: [12, 18],    // line thickness rest .. hover (px), before the CSS blur
  edgeWidth: [2.5, 3.5],  // sharp shiny edge line, rest .. hover (px)
  edgeBand: 110,          // its half-length along the outline (px)
  bandHalf: 150,          // px along the outline from a glow's centre to where it fades out
  ringSamples: 160,       // points used to draw the outline
};

function initGlowCard() {
  const root = document.querySelector(".glow-card");
  if (!root || REDUCED_MOTION_QUERY.matches) return;

  const link = root.querySelector(".glow-card__link");
  const canvas = root.querySelector(".glow-card__chars");
  const ring = root.querySelector(".glow-card__glow");
  const ctx = canvas && canvas.getContext("2d");
  const rctx = ring && ring.getContext && ring.getContext("2d");
  const edge = root.querySelector(".glow-card__edge");
  const ectx = edge && edge.getContext && edge.getContext("2d");
  if (!link || !rctx || !ectx || !ctx) return;

  const C = GLOW_CARD;
  const state = {
    w: 0, h: 0, r: 22, dpr: 1,
    phase: 0,             // 0..1 around the perimeter (warm glow)
    speed: 1 / C.loopMs,  // perimeter fraction per ms (eased)
    intensity: 1,
    target: 1,
    clock: 0,             // ms of animation time (stops while paused)
    fade: 0,
    last: null,
    running: false,
    visible: false,
    raf: 0,
    cells: [],            // { x, y, i, lit }
    cols: 0,
    colors: { warm: "", cool: "" },
  };

  // Start the warm glow at the middle of the lower-left corner (resting spot).
  const readColors = () => {
    const cs = getComputedStyle(root);
    state.colors.warm = cs.getPropertyValue("--gc-warm").trim() || "hsl(14 95% 58%)";
    state.colors.cool = cs.getPropertyValue("--gc-cool").trim() || "hsl(228 95% 62%)";
    state.colors.warmGlow = cs.getPropertyValue("--gc-warm-glow").trim() || "hsl(14 100% 55%)";
    state.colors.coolGlow = cs.getPropertyValue("--gc-cool-glow").trim() || "hsl(228 100% 58%)";
    state.colors.warmShine = cs.getPropertyValue("--gc-warm-shine").trim() || "hsl(32 100% 66%)";
    state.colors.coolShine = cs.getPropertyValue("--gc-cool-shine").trim() || "hsl(205 100% 70%)";
    canvasFont = cs.getPropertyValue("--gc-char-font").trim() || '13px monospace';
  };
  let canvasFont = "13px monospace";

  // Point on the card's rounded-rectangle outline at fraction t (clockwise,
  // starting where the top edge begins after the top-left corner).
  const outline = (t, o = 0) => {
    const w = state.w + 2 * o, h = state.h + 2 * o;
    const r = Math.min(state.r + o, w / 2, h / 2);
    const p = outlineRaw(t, w, h, r);
    return { x: p.x - o, y: p.y - o };
  };
  const outlineRaw = (t, w, h, r) => {
    const sx = w - 2 * r, sy = h - 2 * r, arc = (Math.PI * r) / 2;
    const segs = [sx, arc, sy, arc, sx, arc, sy, arc];
    const total = segs.reduce((a, b) => a + b, 0);
    let d = (((t % 1) + 1) % 1) * total;
    const corner = (cx, cy, start, len) => {
      const a = start + (len / arc) * (Math.PI / 2);
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    };
    if (d < sx) return { x: r + d, y: 0 }; d -= sx;
    if (d < arc) return corner(w - r, r, -Math.PI / 2, d); d -= arc;
    if (d < sy) return { x: w, y: r + d }; d -= sy;
    if (d < arc) return corner(w - r, h - r, 0, d); d -= arc;
    if (d < sx) return { x: w - r - d, y: h }; d -= sx;
    if (d < arc) return corner(r, h - r, Math.PI / 2, d); d -= arc;
    if (d < sy) return { x: 0, y: h - r - d }; d -= sy;
    return corner(r, r, Math.PI, d);
  };

  // Perimeter fraction of the middle of the lower-left corner.
  const restingPhase = () => {
    const { w, h } = state;
    const r = Math.min(state.r, w / 2, h / 2);
    const sx = w - 2 * r, sy = h - 2 * r, arc = (Math.PI * r) / 2;
    const total = 2 * sx + 2 * sy + 4 * arc;
    return (2 * sx + sy + 2 * arc + arc / 2) / total;
  };

  // Deterministic starting symbol per cell (no Math.random).
  const hash = (a, b) => {
    let n = (a * 73856093) ^ (b * 19349663);
    n = (n ^ (n >>> 13)) * 1274126177;
    return Math.abs(n ^ (n >>> 16));
  };

  const resize = () => {
    const rect = link.getBoundingClientRect();
    if (!rect.width) return;
    const firstSize = state.w === 0;
    state.w = rect.width;
    state.h = rect.height;
    state.r = parseFloat(getComputedStyle(link).borderTopLeftRadius) || 22;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = state.w + 2 * C.canvasBleed, ch = state.h + 2 * C.canvasBleed;
    const rw = state.w + 2 * C.ringBleed, rh = state.h + 2 * C.ringBleed;
    ring.width = Math.round(rw * state.dpr);
    ring.height = Math.round(rh * state.dpr);
    rctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    edge.width = ring.width;
    edge.height = ring.height;
    ectx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    canvas.width = Math.round(cw * state.dpr);
    canvas.height = Math.round(ch * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    state.cols = Math.ceil(cw / C.charCell);
    const rows = Math.ceil(ch / C.charCell);
    state.cells = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < state.cols; col++) {
        const x = col * C.charCell + C.charCell / 2, y = row * C.charCell + C.charCell / 2;
        const cx = x - C.canvasBleed, cy = y - C.canvasBleed;
        const underCard = cx > -2 && cx < state.w + 2 && cy > -2 && cy < state.h + 2;
        if (!underCard) state.cells.push({ x, y, i: hash(col, row) % C.charSet.length, lit: false });
      }
    }
    if (firstSize) state.phase = restingPhase();
  };

  const ease = (current, target, ms, dt) => current + (target - current) * (1 - Math.exp(-dt / (ms / 3)));

  const frame = (now) => {
    state.raf = 0;
    if (!state.running) return;
    const dt = state.last === null ? 0 : Math.min(now - state.last, 50);
    state.last = now;
    state.clock += dt;
    if (!state.w) resize();
    if (!state.w) { state.raf = requestAnimationFrame(frame); return; }

    // Hover easing: intensity and orbit speed glide, never jump.
    const up = state.target > state.intensity;
    state.intensity = ease(state.intensity, state.target, up ? C.intensityUpMs : C.intensityDownMs, dt);
    const hoverMix = (state.intensity - 1) / 0.6; // 0 at rest .. 1 on hover
    const targetSpeed = 1 / (C.loopMs + (C.loopHoverMs - C.loopMs) * hoverMix);
    state.speed = ease(state.speed, targetSpeed, 500, dt);
    state.phase = (state.phase + state.speed * dt) % 1;
    state.fade = Math.min(1, state.clock / C.fadeInMs);

    // Breathing: the ring gets a little thicker and brighter (same on every side).
    const b = 0.5 - 0.5 * Math.cos((2 * Math.PI * state.clock) / C.breathMs);
    const opacity = Math.min(1, C.glowBaseOpacity * state.intensity * (0.85 + 0.15 * b)) * state.fade;
    ring.style.opacity = opacity.toFixed(3);
    const lineW = (C.ringWidth[0] + (C.ringWidth[1] - C.ringWidth[0]) * Math.max(0, hoverMix)) * (0.92 + 0.16 * b);
    const hm = Math.max(0, hoverMix);
    drawBands(rctx, lineW, C.ringOffset, C.bandHalf, [state.colors.warmGlow, state.colors.coolGlow]);
    drawBands(ectx, C.edgeWidth[0] + (C.edgeWidth[1] - C.edgeWidth[0]) * hm, 0.75, C.edgeBand, [state.colors.warmShine, state.colors.coolShine]);

    const pw = outline(state.phase), pc = outline(state.phase + 0.5);

    // White-hot border spots + inner rim follow the glows (same clock).
    root.style.setProperty("--gc-wx", `${pw.x}px`);
    root.style.setProperty("--gc-wy", `${pw.y}px`);
    root.style.setProperty("--gc-cx", `${pc.x}px`);
    root.style.setProperty("--gc-cy", `${pc.y}px`);
    root.style.setProperty("--gc-hot-r", `${C.hotRadius[0] + (C.hotRadius[1] - C.hotRadius[0]) * Math.max(0, hoverMix)}px`);

    // Border: the warm end of the conic gradient points at the warm glow.
    const angle = (Math.atan2(pw.x - state.w / 2, -(pw.y - state.h / 2)) * 180) / Math.PI;
    root.style.setProperty("--gc-angle", `${(angle + 360) % 360}deg`);

    drawChars(pw, pc, hoverMix);
    state.raf = requestAnimationFrame(frame);
  };

  // The ring: the card outline (pushed out a few px) stroked in short pieces;
  // each piece's colour strength depends on its distance ALONG the outline
  // from each glow's position, so both bands keep the same length and shape
  // on every edge and corner. CSS blurs the canvas into soft light.
  const perimeter = () => {
    const r = Math.min(state.r, state.w / 2, state.h / 2);
    return 2 * (state.w - 2 * r) + 2 * (state.h - 2 * r) + 2 * Math.PI * r;
  };
  // Used twice: the soft ring (blurred by CSS) and the sharp shiny edge line.
  const drawBands = (g, lineW, offset, bandHalf, [warmColor, coolColor]) => {
    const rw = state.w + 2 * C.ringBleed, rh = state.h + 2 * C.ringBleed;
    g.clearRect(0, 0, rw, rh);
    g.lineWidth = lineW;
    g.lineCap = "round";
    const n = C.ringSamples, per = perimeter();
    const bands = [[state.phase, warmColor], [state.phase + 0.5, coolColor]];
    for (const [centre, color] of bands) {
      g.strokeStyle = color;
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
        const d = Math.abs(((tm - centre) % 1 + 1.5) % 1 - 0.5) * per; // px along the outline
        const k = Math.max(0, 1 - d / bandHalf);
        if (k <= 0.01) continue;
        g.globalAlpha = k * k * (3 - 2 * k); // smooth fade at both ends
        const p0 = outline(t0, offset), p1 = outline(t1, offset);
        g.beginPath();
        g.moveTo(p0.x + C.ringBleed, p0.y + C.ringBleed);
        g.lineTo(p1.x + C.ringBleed, p1.y + C.ringBleed);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  };

  const drawChars = (pw, pc, hoverMix) => {
    const cw = state.w + 2 * C.canvasBleed, ch = state.h + 2 * C.canvasBleed;
    ctx.clearRect(0, 0, cw, ch);
    ctx.font = canvasFont;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const maxA = (C.charMaxAlpha[0] + (C.charMaxAlpha[1] - C.charMaxAlpha[0]) * hoverMix) * state.fade;
    const wx = pw.x + C.canvasBleed, wy = pw.y + C.canvasBleed;
    const cx = pc.x + C.canvasBleed, cy = pc.y + C.canvasBleed;
    for (const cell of state.cells) {
      const dw = Math.hypot(cell.x - wx, cell.y - wy);
      const dc = Math.hypot(cell.x - cx, cell.y - cy);
      const d = Math.min(dw, dc);
      const k = Math.max(0, 1 - d / C.charReach);
      const lit = k > 0.55;
      if (lit && !cell.lit) cell.i = (cell.i + 1) % C.charSet.length; // wave: step once
      cell.lit = lit;
      if (k <= 0.01) continue;
      ctx.globalAlpha = maxA * k * k * (3 - 2 * k); // smoothstep falloff
      ctx.fillStyle = dw <= dc ? state.colors.warm : state.colors.cool;
      ctx.fillText(C.charSet[cell.i], cell.x, cell.y);
    }
    ctx.globalAlpha = 1;
  };

  const shouldRun = () => state.visible && !document.hidden && !root.hidden;
  const update = () => {
    const run = shouldRun();
    if (run && !state.running) {
      state.running = true;
      state.last = null; // resume from the same clock time, no jump
      root.classList.add("is-live");
      state.raf = requestAnimationFrame(frame);
    } else if (!run && state.running) {
      state.running = false;
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
    }
  };

  // Hover / keyboard focus raise the intensity (eased in the loop).
  const setTarget = () => {
    state.target = link.matches(":hover") || link.matches(":focus-visible") ? 1.6 : 1;
  };
  ["pointerenter", "pointerleave", "focus", "blur"].forEach((ev) => link.addEventListener(ev, setTarget));

  readColors();
  new ResizeObserver(() => { resize(); update(); }).observe(link);
  new IntersectionObserver((entries) => {
    state.visible = entries[entries.length - 1].isIntersecting;
    update();
  }, { rootMargin: "160px" }).observe(root);
  document.addEventListener("visibilitychange", update);

  // Theme hook for later: re-read colours if the page theme changes.
  new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", readColors);

  // Reduced motion switched on while the page is open: stop and go static.
  REDUCED_MOTION_QUERY.addEventListener("change", () => {
    if (!REDUCED_MOTION_QUERY.matches) return;
    state.visible = false;
    update();
    root.classList.remove("is-live");
    ring.style.opacity = "";
    rctx.clearRect(0, 0, ring.width, ring.height);
    ectx.clearRect(0, 0, edge.width, edge.height);
    ["--gc-angle", "--gc-wx", "--gc-wy", "--gc-cx", "--gc-cy", "--gc-hot-r"].forEach((v) => root.style.removeProperty(v));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  });
}


/* ===== FOOTER ===== */

// Support form: checks the email looks valid and the message isn't empty,
// then shows a short status line under the message box. Nothing is sent.
function initFooter() {
  const form = document.getElementById("footer-form");
  if (!form) return;

  const email = form.elements.namedItem("email");
  const message = form.elements.namedItem("message");
  const status = form.querySelector(".footer-support__status");
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const showStatus = (text, isError) => {
    status.textContent = text;
    status.classList.toggle("is-error", isError);
  };

  // Clear a field's error as soon as the user edits it.
  [email, message].forEach((field) => {
    field.addEventListener("input", () => field.removeAttribute("aria-invalid"));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    email.removeAttribute("aria-invalid");
    message.removeAttribute("aria-invalid");

    let invalid = null;
    if (!emailPattern.test(email.value.trim())) {
      invalid = email;
      showStatus("Please enter a valid email address.", true);
    } else if (!message.value.trim()) {
      invalid = message;
      showStatus("Please write a message.", true);
    }

    if (invalid) {
      invalid.setAttribute("aria-invalid", "true");
      invalid.focus();
      return;
    }

    showStatus("Thank you! Your message has been received.", false);
    form.reset();
  });
}
