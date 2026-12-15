/* ==================================================================
   product-carousel.js – Horizontal carousel of ProductCards
   ------------------------------------------------------------------
   Vanilla JavaScript, classic script. Exposes window.ProductCarousel.

   Usage:
     const carousel = ProductCarousel.create({
       items: products,                               // any array
       renderItem: (product) => ProductCard.create(product, { onBuy }),
       label: "Today's dishes",                       // region name
       itemLabel: (product, i) => `Go to product ${i + 1}`, // optional
     });
     section.appendChild(carousel);

   Behaviour:
   - CSS decides how many cards fit (3 desktop / 2 tablet / ~1.2 phone).
   - Arrows exist only while the cards overflow; the left one hides at
     the start, the right one at the end. Each click moves one card.
   - One dot per item, but at most MAX_DOTS on screen: a window of dots
     that follows the active one (the end dots shrink when more are
     hidden beyond them), so a long menu never makes the row too wide.
     The active dot is the first fully visible card
     (at the far end, a dot you clicked stays active if it's in view).
   - Scroll-snap keeps cards aligned; swipe, trackpad and wheel all
     update arrows and dots (rAF-throttled scroll listener).
   ================================================================== */

(function () {
  "use strict";

  const TOLERANCE_PX = 2;
  const MAX_DOTS = 7; // dots shown at once (a sliding window over all the items)
  const SVG_NS = "http://www.w3.org/2000/svg";
  let instanceCount = 0;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function chevron(direction) {
    const svg = document.createElementNS(SVG_NS, "svg");
    [["viewBox", "0 0 24 24"], ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "2"],
      ["stroke-linecap", "round"], ["stroke-linejoin", "round"], ["aria-hidden", "true"], ["focusable", "false"],
      ["class", "product-carousel__arrow-icon"]].forEach(([k, v]) => svg.setAttribute(k, v));
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", direction < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7");
    svg.appendChild(path);
    return svg;
  }

  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /**
   * @param {Object} options
   * @param {Array} options.items
   * @param {(item: any, index: number) => HTMLElement} options.renderItem
   * @param {string} [options.label]
   * @param {(item: any, index: number) => string} [options.itemLabel]
   * @returns {HTMLElement}
   */
  function createProductCarousel(options) {
    const items = Array.isArray(options.items) ? options.items : [];
    const itemLabel = options.itemLabel || ((item, i) => `Go to product ${i + 1}`);
    const uid = `pcar-${++instanceCount}`;

    const root = el("div", "product-carousel");
    root.setAttribute("role", "region");
    root.setAttribute("aria-roledescription", "carousel");
    root.setAttribute("aria-label", options.label || "Products");

    const frame = el("div", "product-carousel__frame");
    const track = el("ul", "product-carousel__track");
    track.id = `${uid}-track`;

    const slides = items.map((item, i) => {
      const slide = el("li", "product-carousel__slide");
      slide.setAttribute("aria-roledescription", "slide");
      slide.setAttribute("aria-label", `${i + 1} of ${items.length}`);
      slide.appendChild(options.renderItem(item, i));
      track.appendChild(slide);
      return slide;
    });

    const makeArrow = (direction) => {
      const btn = el("button", `product-carousel__arrow product-carousel__arrow--${direction < 0 ? "prev" : "next"}`);
      btn.type = "button";
      btn.hidden = true;
      btn.setAttribute("aria-label", direction < 0 ? "Previous product" : "Next product");
      btn.setAttribute("aria-controls", track.id);
      btn.appendChild(chevron(direction));
      btn.addEventListener("click", () => {
        requested = null;
        goTo(firstVisibleIndex() + direction);
      });
      return btn;
    };
    const prev = makeArrow(-1);
    const next = makeArrow(1);
    frame.append(track, prev, next);
    root.appendChild(frame);

    const dotsWrap = el("div", "product-carousel__dots");
    dotsWrap.setAttribute("role", "group");
    dotsWrap.setAttribute("aria-label", "Choose a product");
    const dots = items.map((item, i) => {
      const dot = el("button", "product-carousel__dot");
      dot.type = "button";
      dot.setAttribute("aria-label", itemLabel(item, i));
      dot.setAttribute("aria-controls", track.id);
      dot.addEventListener("click", () => {
        requested = i;
        goTo(i);
      });
      dotsWrap.appendChild(dot);
      return dot;
    });
    root.appendChild(dotsWrap);

    // ----- geometry -----
    let requested = null; // index of the last clicked dot (kept active at the far end)
    let frameId = 0;

    const maxScroll = () => track.scrollWidth - track.clientWidth;
    const offsetOf = (i) => slides[i].offsetLeft - slides[0].offsetLeft;
    const firstVisibleIndex = () => {
      if (!slides.length) return 0;
      const x = track.scrollLeft;
      let best = 0;
      slides.forEach((slide, i) => {
        if (Math.abs(offsetOf(i) - x) < Math.abs(offsetOf(best) - x)) best = i;
      });
      return best;
    };

    function goTo(index) {
      if (!slides.length) return;
      const i = Math.max(0, Math.min(slides.length - 1, index));
      track.scrollTo({
        left: Math.min(offsetOf(i), maxScroll()),
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }

    function update() {
      frameId = 0;
      const max = maxScroll();
      const x = track.scrollLeft;
      const overflow = max > TOLERANCE_PX;
      const atStart = x <= TOLERANCE_PX;
      const atEnd = x >= max - TOLERANCE_PX;

      const hadFocus = document.activeElement;
      prev.hidden = !overflow || atStart;
      next.hidden = !overflow || atEnd;
      if (hadFocus === prev && prev.hidden && !next.hidden) next.focus();
      if (hadFocus === next && next.hidden && !prev.hidden) prev.focus();

      dotsWrap.hidden = !overflow;
      let active = firstVisibleIndex();
      if (atEnd && requested != null && requested >= active) active = requested;
      // only a window of MAX_DOTS dots around the active one is shown
      const start = Math.max(0, Math.min(active - Math.floor(MAX_DOTS / 2), dots.length - MAX_DOTS));
      const end = start + MAX_DOTS - 1;
      dots.forEach((dot, i) => {
        if (i === active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
        dot.hidden = i < start || i > end;
        // smaller end dots hint that there are more beyond them
        dot.classList.toggle("is-edge", (i === start && start > 0) || (i === end && end < dots.length - 1));
      });
    }

    const schedule = () => { if (!frameId) frameId = requestAnimationFrame(update); };
    track.addEventListener("scroll", schedule, { passive: true });
    // a new gesture forgets the clicked dot
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach((type) =>
      track.addEventListener(type, () => { requested = null; }, { passive: true }));
    if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(track);
    else window.addEventListener("resize", schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    schedule();

    return root;
  }

  window.ProductCarousel = { create: createProductCarousel };
})();
