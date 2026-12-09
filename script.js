/* ==================================================================
   script.js – Restaurant homepage (layout-focused wireframe)
   ------------------------------------------------------------------
   All behaviour for index.html. Vanilla JavaScript, no libraries.
   Loaded from <head> with `defer`, and started on DOMContentLoaded.

   Features (each in its own named function):
     initImageFallbacks  – grey labelled slot when an image/video fails
     initHero            – renders the announcement board (+ slider)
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
const MOBILE_QUERY = window.matchMedia("(max-width: 768px)");
const REDUCED_MOTION_QUERY = window.matchMedia("(prefers-reduced-motion: reduce)");
const SVG_NS = "http://www.w3.org/2000/svg";

// ===== START-UP =====
document.addEventListener("DOMContentLoaded", () => {
  initImageFallbacks();
  initHero();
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
