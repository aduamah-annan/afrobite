/* ==================================================================
   script.js – Restaurant homepage (layout-focused wireframe)
   ------------------------------------------------------------------
   All behaviour for index.html. Vanilla JavaScript, no libraries.
   Loaded from <head> with `defer`, and started on DOMContentLoaded.

   Features (each in its own named function):
     initImageFallbacks  – grey labelled slot when an image/video fails
     initHero            – renders the announcement board (+ slider)
     initDishGalleries   – photo slider on each dish card (+ random hover motion)
     initDishExtras      – add-ons + reviews carousels and the "Show reviews" toggle
     initNav             – mobile hamburger menu (+ initSearchGrow: search box widens as you type)
     initFooterAccordion – mobile footer accordion
     initContactForm     – footer contact form validation (no sending)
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
  {
    type: "image",
    src: "https://picsum.photos/seed/hero-1/1920/1080",
    heading: "WHAT'S NEW?",
    caption: "Bringing African traditional meals right at your doorstep",
    alt: "Lorem ipsum announcement image",
  },
  // To add more, remove the // in front of an item below (or copy one):
  // {
  //   type: "image",
  //   src: "https://picsum.photos/seed/hero-2/1920/1080",
  //   heading: "Consectetur adipiscing elit sed",
  //   caption: "Sed do **eiusmod tempor** incididunt ut labore et dolore magna",
  //   alt: "Lorem ipsum second announcement image",
  // },
  // {
  //   type: "video",
  //   src: "videos/announcement.mp4",
  //   poster: "https://picsum.photos/seed/hero-3/1920/1080",
  //   heading: "Ut enim ad minim veniam",
  //   caption: "Quis nostrud **exercitation ullamco** laboris nisi ut aliquip ex",
  //   alt: "Lorem ipsum announcement video",
  // },
];

// ===== SETTINGS =====
const HERO_AUTOPLAY_MS = 6000;
const SWIPE_THRESHOLD_PX = 40;
const GALLERY_MAX_DOTS = 5;
const GALLERY_IDLE_JIGGLE_MS = [5000, 10000]; // random wait between "still alive" jiggles
const MOBILE_QUERY = window.matchMedia("(max-width: 768px)");
const REDUCED_MOTION_QUERY = window.matchMedia("(prefers-reduced-motion: reduce)");
const SVG_NS = "http://www.w3.org/2000/svg";

// ===== START-UP =====
document.addEventListener("DOMContentLoaded", () => {
  initImageFallbacks();
  initHero();
  initDishGalleries();
  initDishExtras();
  initNav();
  initFooterAccordion();
  initContactForm();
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
  const alt = item.alt || item.heading || "Lorem ipsum announcement";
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
  document.querySelectorAll(".dish-gallery").forEach((gallery) => {
    initDishGallery(gallery);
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
function initDishGallery(gallery) {
  const track = gallery.querySelector(".dish-gallery__track");
  if (!track) return;
  const slides = [...track.children];
  const total = slides.length;
  if (total < 2) return; // a single photo needs no controls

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

  // Updates dots (sliding window of up to 5), counter and arrow states.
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

    // Keep keyboard focus on a usable arrow when one end is reached.
    const focused = document.activeElement;
    prevBtn.disabled = index === 0;
    nextBtn.disabled = index === total - 1;
    if (focused === prevBtn && prevBtn.disabled) nextBtn.focus();
    if (focused === nextBtn && nextBtn.disabled) prevBtn.focus();
  };

  const goTo = (index) => {
    const target = Math.min(Math.max(index, 0), total - 1);
    track.scrollTo({
      left: target * track.clientWidth,
      behavior: REDUCED_MOTION_QUERY.matches ? "auto" : "smooth",
    });
    render(target);
  };

  prevBtn.addEventListener("click", () => goTo(current - 1));
  nextBtn.addEventListener("click", () => goTo(current + 1));

  // Swipes, trackpad scrolls and arrow keys on the focused track all scroll it; follow along.
  track.addEventListener("scroll", () => {
    render(Math.round(track.scrollLeft / track.clientWidth));
  }, { passive: true });

  // Left / right arrow keys while an arrow button has focus.
  buttons.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(current + 1); }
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

  // Text label on desktop; on phones CSS shows only the star icon.
  const toggle = createEl("button", "btn dish-extras__toggle");
  const toggleLabel = createEl("span", "dish-extras__toggle-label");
  toggle.type = "button";
  if (reviews.id) toggle.setAttribute("aria-controls", reviews.id);
  toggle.append(createStarIcon("dish-extras__toggle-icon"), toggleLabel);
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
    toggleLabel.textContent = value ? "Hide reviews" : "Show reviews";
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

// Filled star icon (decorative; the button's text label names the action).
function createStarIcon(className) {
  const svg = document.createElementNS(SVG_NS, "svg");
  const attrs = {
    class: className, width: "16", height: "16", viewBox: "0 0 24 24",
    fill: "currentColor", "aria-hidden": "true", focusable: "false",
  };
  Object.entries(attrs).forEach(([name, value]) => svg.setAttribute(name, value));
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z");
  svg.append(path);
  return svg;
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
function initNav() {
  const toggle = document.querySelector(".nav__toggle");
  const menu = document.getElementById("nav-menu");
  const search = document.querySelector(".nav__search");
  if (!toggle || !menu) return;

  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";
  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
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

  // Search is not wired up yet: keep the page from reloading.
  if (search) {
    search.addEventListener("submit", (e) => e.preventDefault());
    initSearchGrow(search);
  }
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


/* ===== FOOTER ACCORDION ===== */

// Mobile: columns 1–3 collapse/expand; desktop: always open and not interactive.
function initFooterAccordion() {
  const footer = document.querySelector(".footer");
  const toggles = [...document.querySelectorAll(".footer__toggle")];
  if (!footer || toggles.length === 0) return;

  const setExpanded = (toggle, expanded) => {
    const panel = document.getElementById(toggle.getAttribute("aria-controls"));
    toggle.setAttribute("aria-expanded", String(expanded));
    if (panel) panel.classList.toggle("is-collapsed", !expanded);
  };

  const applyMode = () => {
    const isMobile = MOBILE_QUERY.matches;
    toggles.forEach((toggle) => {
      toggle.disabled = !isMobile;
      setExpanded(toggle, !isMobile);
    });
  };

  toggles.forEach((toggle) => {
    toggle.addEventListener("click", () => {
      setExpanded(toggle, toggle.getAttribute("aria-expanded") !== "true");
    });
  });

  // Switch modes without animating, then enable transitions.
  footer.classList.remove("footer--accordion-ready");
  applyMode();
  MOBILE_QUERY.addEventListener("change", () => {
    footer.classList.remove("footer--accordion-ready");
    applyMode();
    requestAnimationFrame(() => footer.classList.add("footer--accordion-ready"));
  });
  requestAnimationFrame(() => footer.classList.add("footer--accordion-ready"));
}


/* ===== CONTACT FORM ===== */

// Validates the footer form (both fields filled, email looks valid) and shows an inline message.
function initContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;

  const email = form.elements.namedItem("email");
  const message = form.elements.namedItem("message");
  const status = form.querySelector(".contact__status");
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const showStatus = (text, isError) => {
    status.textContent = text;
    status.classList.toggle("is-error", isError);
  };

  // Clear the error state as soon as the user edits a field.
  [email, message].forEach((field) => {
    field.addEventListener("input", () => field.removeAttribute("aria-invalid"));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const emailValue = email.value.trim();
    const messageValue = message.value.trim();
    let invalidField = null;
    let error = "";

    email.removeAttribute("aria-invalid");
    message.removeAttribute("aria-invalid");

    if (!emailValue || !messageValue) {
      invalidField = !emailValue ? email : message;
      error = "Lorem ipsum: please fill in both fields.";
      if (!emailValue) email.setAttribute("aria-invalid", "true");
      if (!messageValue) message.setAttribute("aria-invalid", "true");
    } else if (!emailPattern.test(emailValue)) {
      invalidField = email;
      error = "Lorem ipsum: please enter a valid email address.";
      email.setAttribute("aria-invalid", "true");
    }

    if (invalidField) {
      showStatus(error, true);
      invalidField.focus();
      return;
    }

    showStatus("Lorem ipsum dolor! Your message has been received.", false);
    form.reset();
  });
}
