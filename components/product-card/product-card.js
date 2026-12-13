/* ==================================================================
   product-card.js – Reusable, data-driven ProductCard component
   ------------------------------------------------------------------
   Vanilla JavaScript, no libraries. Loaded as a classic script (not a
   module, so it also works from file://). Exposes one global:
   window.ProductCard.

   Usage:
     const card = ProductCard.create(product, {
       onBuy(productId, selectedAddOnIds) { ... },
       onAddOnToggle(productId, addOnId, isSelected, selectedAddOnIds) { ... }, // optional
       buttonLabel: "Buy now",                                     // optional
       onAddToCart(productId, selectedAddOnIds) { ... },           // optional ("+" button);
                                   // return true and the button shows "✓ Added" for a moment
     });
     grid.appendChild(card);

     // later, when fresh add-on data arrives for that card:
     ProductCard.updateAddOns(card, newAddOns);

   Nothing product-specific lives in here: every piece of content comes
   from the `product` object. All text is set with textContent, so data
   from a database can never inject HTML.
   ================================================================== */

/**
 * @typedef {Object} AddOn
 * @property {string} id
 * @property {string} name
 * @property {number} [price]      Extra cost, in the product's currency.
 */

/**
 * @typedef {Object} Product
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {number} price
 * @property {string} currency     ISO 4217 code, e.g. "USD", "GHS", "NGN".
 * @property {string} [priceLabel] Small muted text beside the price, e.g. ":price" or "per plate".
 * @property {string} [imageUrl]
 * @property {string} [imageAlt]
 * @property {AddOn[]} [addOns]
 * @property {boolean} [isAvailable] Defaults to true. false = "Sold out".
 */

/**
 * @typedef {Object} ProductCardOptions
 * @property {(productId: string, selectedAddOnIds: string[]) => void} [onBuy]
 * @property {(productId: string, addOnId: string, isSelected: boolean, selectedAddOnIds: string[]) => void} [onAddOnToggle]
 * @property {string} [buttonLabel]     Defaults to "Buy now".
 * @property {(productId: string, selectedAddOnIds: string[]) => boolean|void} [onAddToCart]  The round "+" button. Return true when the dish was added: the button then shows "✓ Added" briefly.
 * @property {string} [addToCartLabel]  Defaults to "Add to cart".
 * @property {string} [addedLabel]      Defaults to "Added" (shown after a successful add).
 * @property {string} [soldOutLabel]    Defaults to "Sold out".
 * @property {string} [placeholderSrc]  Fallback image, relative to the page.
 * @property {string} [locale]          For price formatting. Defaults to the browser's locale.
 * @property {string} [headingLevel]    "h2" | "h3" | ... for the product name. Defaults to "h3".
 */

(function () {
  "use strict";

  const DEFAULTS = {
    buttonLabel: "Buy now",
    addToCartLabel: "Add to cart",
    addedLabel: "Added",
    soldOutLabel: "Sold out",
    placeholderSrc: "assets/images/placeholder-dish.svg",
    headingLevel: "h3",
  };

  let instanceCount = 0; // keeps element ids unique if a product is rendered twice

  // ===== PRICE FORMATTING =====
  const formatters = new Map();

  /** Formats an amount with Intl.NumberFormat; falls back to "12.50 GHS" for unknown codes. */
  function formatPrice(amount, currency, locale) {
    const key = `${locale || ""}|${currency}`;
    try {
      if (!formatters.has(key)) {
        formatters.set(key, new Intl.NumberFormat(locale, { style: "currency", currency }));
      }
      return formatters.get(key).format(amount);
    } catch (err) {
      const value = Number.isFinite(amount) ? amount.toFixed(2) : String(amount);
      return currency ? `${value} ${currency}` : value;
    }
  }

  // ===== SMALL HELPERS =====
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  function icon(pathD, className, viewBoxSize = 12) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${viewBoxSize} ${viewBoxSize}`);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", className);
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", pathD);
    svg.appendChild(path);
    return svg;
  }

  // ===== ADD-ONS SCROLL BUTTONS =====
  // Left/right buttons for the add-ons row. They exist in the DOM ONLY
  // while the add-ons are wider than the row; otherwise none are rendered.
  //   - at the far left  -> right button only
  //   - scrolled a bit   -> both
  //   - at the far right -> left button only
  // Each button sits on a white-to-transparent gradient so add-on text
  // fades out under it instead of being cut off (see product-card.css).
  const SCROLL_TOLERANCE_PX = 2;   // absorbs sub-pixel rounding
  const SCROLL_STEP = 0.7;         // one click scrolls 70% of the visible width

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /**
   * Wires the scroll buttons to one add-ons row.
   * @param {HTMLElement} row   .product-card__addons (positioning context)
   * @param {HTMLElement} list  .product-card__addon-list (the scroller)
   * @returns {{ refresh: () => void, observeItems: () => void }}
   */
  function createAddOnScroller(row, list) {
    let edges = null; // { start, end } while overflowing, else null
    let frame = 0;

    function makeEdge(side) {
      const edge = el("div", `product-card__scroll-edge product-card__scroll-edge--${side}`);
      const btn = el("button", "product-card__scroll-btn");
      btn.type = "button";
      btn.setAttribute("aria-label", side === "start" ? "Scroll add-ons left" : "Scroll add-ons right");
      btn.setAttribute("aria-controls", list.id);
      btn.appendChild(icon(side === "start" ? "M10 3.5 5.5 8l4.5 4.5" : "M6 3.5 10.5 8 6 12.5", "product-card__scroll-icon", 16));
      btn.addEventListener("click", (event) => {
        event.stopPropagation(); // never let the click reach an add-on underneath
        list.scrollTo({
          left: scrollTarget(side === "start" ? -1 : 1),
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      });
      edge.appendChild(btn);
      return { edge, btn };
    }

    // Where one click should land: about 70% of the visible width, but
    //  - always on a snap position (an add-on's start lands just clear of
    //    the left button; the last add-on's end clears everything), and
    //  - never past an add-on that is currently cut off on that side, so
    //    every add-on can be read in full on the way through.
    function scrollTarget(direction) {
      const x = list.scrollLeft;
      const width = list.clientWidth;
      const max = list.scrollWidth - width;
      const reserve = edges ? edges.start.edge.offsetWidth : 0; // button + gradient
      const items = [...list.children];
      const snaps = items.map((item, i) =>
        i === items.length - 1 ? max : Math.min(max, Math.max(0, item.offsetLeft - reserve)));
      const step = width * SCROLL_STEP;
      const tol = SCROLL_TOLERANCE_PX;

      if (direction > 0) {
        const ahead = snaps.filter((s) => s > x + tol);
        if (!ahead.length) return max;
        let target = Math.max(...ahead.filter((s) => s <= x + step), ahead[0]);
        const clearRight = x + width - reserve;
        const cut = items.findIndex((item) => item.offsetLeft + item.offsetWidth > clearRight + tol);
        if (cut !== -1 && snaps[cut] > x + tol) target = Math.min(target, snaps[cut]);
        return target;
      }
      const behind = snaps.filter((s) => s < x - tol);
      if (!behind.length) return 0;
      let target = Math.min(...behind.filter((s) => s >= x - step), behind[behind.length - 1]);
      const clearLeft = x + reserve;
      let cut = -1;
      items.forEach((item, i) => { if (item.offsetLeft < clearLeft - tol) cut = i; });
      if (cut !== -1 && snaps[cut] < x - tol) target = Math.max(target, snaps[cut]);
      return target;
    }

    // Measures the add-on items themselves (not scrollWidth), because the
    // end spacer added while overflowing would otherwise keep the row
    // "overflowing" forever once the buttons appear.
    function addOnsOverflow() {
      const last = list.lastElementChild;
      if (!last || !list.clientWidth) return false;
      const padEnd = parseFloat(getComputedStyle(list).paddingRight) || 0;
      const contentEnd = last.offsetLeft + last.offsetWidth + padEnd;
      return contentEnd - list.clientWidth > SCROLL_TOLERANCE_PX;
    }

    function setEdge(entry, show) {
      entry.edge.classList.toggle("is-visible", show);
    }

    // Shows/hides each button from the current scroll position.
    function updateEdges() {
      frame = 0;
      if (!edges) return;
      const x = list.scrollLeft;
      const max = list.scrollWidth - list.clientWidth;
      const showStart = x > SCROLL_TOLERANCE_PX;
      const showEnd = max - x > SCROLL_TOLERANCE_PX;
      setEdge(edges.start, showStart);
      setEdge(edges.end, showEnd);

      // a focused button that just hid hands focus to the other one
      const active = document.activeElement;
      if (active === edges.start.btn && !showStart && showEnd) edges.end.btn.focus();
      if (active === edges.end.btn && !showEnd && showStart) edges.start.btn.focus();
    }

    // Adds or removes the buttons depending on whether the add-ons overflow.
    function refresh() {
      const overflow = addOnsOverflow();
      if (overflow && !edges) {
        edges = { start: makeEdge("start"), end: makeEdge("end") };
        row.classList.add("is-overflowing");
        row.append(edges.start.edge, edges.end.edge);
        // next frame, so the fade-in transition actually runs
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(updateEdges);
        return;
      }
      if (!overflow && edges) {
        const hadFocus = row.contains(document.activeElement) &&
          document.activeElement.classList.contains("product-card__scroll-btn");
        edges.start.edge.remove();
        edges.end.edge.remove();
        edges = null;
        row.classList.remove("is-overflowing");
        if (hadFocus) list.querySelector("button")?.focus();
        return;
      }
      updateEdges();
    }

    // scroll: every input method (buttons, touch, trackpad, wheel, Shift+wheel)
    list.addEventListener("scroll", () => {
      if (!frame) frame = requestAnimationFrame(updateEdges);
    }, { passive: true });

    // resize of the row (card/window) or of any add-on (fonts, new data)
    const resizeObserver = "ResizeObserver" in window ? new ResizeObserver(refresh) : null;
    if (!resizeObserver) window.addEventListener("resize", refresh);
    function observeItems() {
      if (!resizeObserver) return;
      resizeObserver.disconnect();
      resizeObserver.observe(list);
      for (const item of list.children) resizeObserver.observe(item);
    }

    // after web fonts load (text widths change)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);

    // Tab to an off-screen add-on: bring it clear of the buttons
    // (scrollIntoView respects the row's scroll-padding).
    list.addEventListener("focusin", (event) => {
      const item = event.target.closest("li");
      if (item) item.scrollIntoView({ block: "nearest", inline: "nearest" });
    });

    return { refresh, observeItems };
  }

  // card element -> function that re-renders its add-ons (see updateAddOns)
  const addOnRenderers = new WeakMap();

  /**
   * Replaces a rendered card's add-ons (e.g. when fresh data arrives).
   * Selections whose add-on still exists are kept. Re-checks overflow.
   * @param {HTMLElement} card  element returned by create()
   * @param {AddOn[]} addOns
   */
  function updateAddOns(card, addOns) {
    const render = addOnRenderers.get(card);
    if (render) render(Array.isArray(addOns) ? addOns : []);
  }

  // ===== COMPONENT =====
  /**
   * Builds one product card.
   * @param {Product} product
   * @param {ProductCardOptions} [options]
   * @returns {HTMLElement} the <article> element
   */
  function createProductCard(product, options = {}) {
    const opts = { ...DEFAULTS, ...options };
    const isAvailable = product.isAvailable !== false;
    const addOns = Array.isArray(product.addOns) ? product.addOns : [];
    const selected = new Set(); // add-on ids, tracked internally

    const uid = `pc-${String(product.id).replace(/[^\w-]/g, "")}-${++instanceCount}`;
    const nameId = `${uid}-name`;

    // --- Card ---
    const card = el("article", "product-card");
    card.setAttribute("aria-labelledby", nameId);
    card.dataset.productId = product.id;
    if (!isAvailable) card.classList.add("product-card--sold-out");

    // --- a) Image (slot reserves 6:5 so nothing shifts while loading) ---
    const media = el("div", "product-card__media");
    const img = el("img", "product-card__image");
    img.alt = product.imageAlt || product.name;
    img.width = 600;
    img.height = 500;
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      // swap to the local placeholder once; never loop if that fails too
      if (img.dataset.fallback) return;
      img.dataset.fallback = "true";
      img.src = opts.placeholderSrc;
    });
    if (product.imageUrl) {
      img.src = product.imageUrl;
    } else {
      img.dataset.fallback = "true";
      img.src = opts.placeholderSrc;
    }
    media.appendChild(img);
    card.appendChild(media);

    // --- b–d) Price row, name, description ---
    const body = el("div", "product-card__body");

    const priceRow = el("p", "product-card__price-row");
    priceRow.appendChild(el("span", "product-card__price", formatPrice(product.price, product.currency, opts.locale)));
    if (product.priceLabel && product.priceLabel.trim()) {
      priceRow.appendChild(el("span", "product-card__price-label", product.priceLabel));
    }
    body.appendChild(priceRow);

    const name = el(opts.headingLevel, "product-card__name", product.name);
    name.id = nameId;
    name.title = product.name; // full name if the 2-line clamp cuts it
    body.appendChild(name);

    if (product.description) {
      const desc = el("p", "product-card__desc", product.description);
      desc.title = product.description;
      body.appendChild(desc);
    }
    card.appendChild(body);

    // --- e) Add-ons (hidden entirely when there are none) ---
    const row = el("div", "product-card__addons");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", `Add-ons for ${product.name}`);
    const list = el("ul", "product-card__addon-list");
    list.id = `${uid}-addons`;
    row.appendChild(list);
    card.appendChild(row);
    const scroller = createAddOnScroller(row, list);

    function buildAddOnItem(addOn) {
      const item = el("li", "product-card__addon-item");
      const btn = el("button", "product-card__addon");
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(selected.has(addOn.id)));
      btn.dataset.addonId = addOn.id;
      btn.disabled = !isAvailable;

      if (typeof addOn.price === "number") {
        const extra = formatPrice(addOn.price, product.currency, opts.locale);
        btn.title = `${addOn.name} (+${extra})`;
        btn.setAttribute("aria-label", `${addOn.name}, plus ${extra}`);
      }

      const iconWrap = el("span", "product-card__addon-icon");
      iconWrap.appendChild(icon("M6 2.5v7M2.5 6h7", "product-card__icon-plus"));
      iconWrap.appendChild(icon("M2.5 6.2 5 8.5l4.5-5", "product-card__icon-check"));
      btn.appendChild(iconWrap);
      btn.appendChild(el("span", "product-card__addon-name", addOn.name));

      btn.addEventListener("click", () => {
        const isSelected = !selected.has(addOn.id);
        if (isSelected) selected.add(addOn.id);
        else selected.delete(addOn.id);
        btn.setAttribute("aria-pressed", String(isSelected));
        if (typeof opts.onAddOnToggle === "function") {
          opts.onAddOnToggle(product.id, addOn.id, isSelected, [...selected]);
        }
      });

      item.appendChild(btn);
      return item;
    }

    function renderAddOns(items) {
      const ids = new Set(items.map((addOn) => addOn.id));
      for (const id of [...selected]) if (!ids.has(id)) selected.delete(id);
      list.replaceChildren(...items.map(buildAddOnItem));
      list.scrollLeft = 0;
      row.hidden = items.length === 0;
      scroller.observeItems();
      scroller.refresh();
    }

    renderAddOns(addOns);
    addOnRenderers.set(card, renderAddOns);

    // --- f) Actions: "Buy now" + the round "+" (add to cart) ---
    const actions = el("div", "product-card__actions");
    const buy = el("button", "product-card__buy", isAvailable ? opts.buttonLabel : opts.soldOutLabel);
    buy.type = "button";
    buy.disabled = !isAvailable;
    buy.addEventListener("click", () => {
      if (typeof opts.onBuy === "function") opts.onBuy(product.id, [...selected]);
    });

    actions.append(buy);
    card.appendChild(actions);
    actions.appendChild(createAddButton(product, {
      onAddToCart: opts.onAddToCart,
      selectedAddOnIds: () => [...selected],
      addToCartLabel: opts.addToCartLabel,
      addedLabel: opts.addedLabel,
      watch: card,
    }));

    return card;
  }

  // ===== "+" ADD TO CART BUTTON (also used outside the card) =====
  /**
   * The round "+" that opens into "+ Add to cart" and shows "✓ Added"
   * after a successful add. Used by every product card, and on its own by
   * the menu page ("Let us guide you" rows, dish details pop-up), so it
   * looks and behaves the same everywhere. Styles: .product-card__add.
   * @param {{id: string, name: string, isAvailable?: boolean}} product
   * @param {object}   options
   * @param {(productId: string, selectedAddOnIds: string[]) => boolean|void} options.onAddToCart
   *                   return true when the dish was added (shows "✓ Added")
   * @param {() => string[]} [options.selectedAddOnIds]  add-ons to send along (default none)
   * @param {string}   [options.addToCartLabel]  default "Add to cart"
   * @param {string}   [options.addedLabel]      default "Added"
   * @param {Element}  [options.watch]  element whose coming back into view
   *                   re-opens the label (default: the button itself)
   * @param {boolean}  [options.expanded]  always show "+ Add to cart" (never
   *                   closes to a round "+"; for places with room for it)
   * @returns {HTMLButtonElement} the button; button.destroyAddButton() stops
   *                   its reveal (call it when the button is thrown away)
   */
  function createAddButton(product, options = {}) {
    const addToCartLabel = options.addToCartLabel || DEFAULTS.addToCartLabel;
    const addedLabel = options.addedLabel || DEFAULTS.addedLabel;
    const isAvailable = product.isAvailable !== false;

    const add = el("button", "product-card__add");
    add.type = "button";
    add.disabled = !isAvailable;
    add.setAttribute("aria-label", `${addToCartLabel}: ${product.name}`);
    const addIcon = el("span", "product-card__add-icon");
    addIcon.appendChild(icon("M6 1.5v9M1.5 6h9", "product-card__add-plus"));
    addIcon.appendChild(icon("M2 6.4 4.8 9 10 3", "product-card__add-check"));
    const addLabel = el("span", "product-card__add-label", addToCartLabel);
    addLabel.setAttribute("aria-hidden", "true"); // the aria-label already says it
    add.append(addIcon, addLabel);
    let reveal = null;
    let addedTimer = 0;
    add.addEventListener("click", () => {
      if (typeof options.onAddToCart !== "function") return;
      const addOnIds = typeof options.selectedAddOnIds === "function" ? options.selectedAddOnIds() : [];
      if (options.onAddToCart(product.id, addOnIds) !== true) return;
      // "✓ Added" in green for a moment (the page announces it to screen
      // readers). The button keeps its "Add to cart" width the whole time.
      clearTimeout(addedTimer);
      if (!add.classList.contains("is-added")) {
        if (options.expanded) add.style.width = `${add.getBoundingClientRect().width}px`;
        else if (reveal) reveal.measure(); // open width = "+ Add to cart", measured before the swap
      }
      addLabel.textContent = addedLabel;
      add.classList.add("is-added");
      if (reveal) reveal.open("added"); // stays open: the timer below decides when it closes
      addedTimer = setTimeout(() => {
        // back to "+ Add to cart" all at once (same width, nothing grows)
        add.classList.remove("is-added");
        addLabel.textContent = addToCartLabel;
        if (options.expanded) { add.style.width = ""; return; }
        // ...and it stays open a moment before closing to "+" (longer if
        // the pointer is still on it: it never closes under the pointer)
        if (reveal) reveal.open("added", REVERT_OPEN_MS);
      }, ADDED_MS);
    });

    if (options.expanded) add.classList.add("product-card__add--expanded"); // no reveal: always open
    else if (isAvailable) reveal = createAddReveal(options.watch || add, add);
    add.destroyAddButton = () => { if (reveal) reveal.destroy(); reveal = null; };
    return add;
  }

  // ===== "+" BUTTON: REVEALING "+ Add to cart" =====
  // The round "+" grows to the left into "+ Add to cart" (the Buy button
  // shrinks to make room), so customers learn what it does.
  //
  // - Page load: 1 s after the page has loaded, every card opens at the
  //   same time: 3 s with a mouse (desktop), 10 s on touch screens
  //   (phones/tablets). Then it closes and stays closed...
  // - ...except when a card leaves the screen and comes back into view:
  //   it opens again, 3 s with a mouse, 5 s on touch screens. (A card that
  //   was off screen at load, e.g. further along the carousel, opens the
  //   first time it scrolls into view.)
  // - Mouse only: hovering always opens it, straight away, every time, and
  //   it stays open while the pointer is on it. If it's already open
  //   (page load / back in view), hovering keeps it open until the pointer
  //   leaves.
  const REVEAL = {
    loadDelayMs:   1000,          // after the page has loaded
    loadOpenMs:    { mouse: 3000, touch: 10000 },
    reenterOpenMs: { mouse: 3000, touch: 5000 },
    inViewRatio:   0.6,           // how much of the card must be on screen
  };
  const ADDED_MS = 1500;       // "✓ Added" stays this long after a successful add
  const REVERT_OPEN_MS = 1000; // then "+ Add to cart" stays open this long before closing to "+"
  const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)");
  const device = () => (hasMouse.matches ? "mouse" : "touch");

  // One shared page-load moment, so all cards open together.
  const revealers = new Set();
  let loadRevealDone = false;
  function loadReveal() {
    loadRevealDone = true;
    revealers.forEach((r) => r.open("load", REVEAL.loadOpenMs[device()]));
  }
  function whenLoaded() {
    setTimeout(loadReveal, REVEAL.loadDelayMs);
  }
  if (document.readyState === "complete") whenLoaded();
  else window.addEventListener("load", whenLoaded, { once: true });

  function createAddReveal(card, add) {
    // pinned: held open while it says "✓ Added" (the pointer leaving doesn't close it)
    const state = { open: false, by: null, hovering: false, inView: undefined, pinned: false };
    let closeTimer = 0;

    // width it needs when open, so the size change animates smoothly
    function measure() {
      const cs = getComputedStyle(add);
      const px = (v) => parseFloat(v) || 0;
      const label = add.querySelector(".product-card__add-label");
      const iconBox = add.querySelector(".product-card__add-icon");
      const w = px(cs.borderLeftWidth) + px(cs.paddingLeft) + iconBox.offsetWidth + px(cs.columnGap)
        + label.scrollWidth + px(cs.paddingRight) + px(cs.borderRightWidth);
      if (w > 0) add.style.setProperty("--pc-add-open-width", `${Math.ceil(w)}px`);
    }
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

    function open(by, ms) {
      clearTimeout(closeTimer);
      if (!add.classList.contains("is-added")) measure(); // keep the "Add to cart" width while it says "Added"
      state.open = true;
      state.by = by;
      state.pinned = by === "added" && !ms;
      add.classList.add("is-open");
      if (ms) closeTimer = setTimeout(close, ms);
    }

    function close() {
      clearTimeout(closeTimer);
      if (!state.open) return;
      if (state.hovering || state.pinned) return; // never close under the pointer, or while "✓ Added"
      state.open = false;
      state.by = null;
      add.classList.remove("is-open");
    }

    // --- hover (mouse only): always opens, no limit, no delay ---
    add.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      state.hovering = true;
      open("hover"); // also cancels a pending timed close
    });
    add.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      state.hovering = false;
      close();
    });

    // --- back into view: open again ---
    function onView(inView) {
      const cameBack = inView && state.inView === false;
      state.inView = inView;
      // before the page-load reveal, that reveal covers it
      if (cameBack && loadRevealDone && !state.hovering) open("view", REVEAL.reenterOpenMs[device()]);
    }
    let observer = null;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => onView(entry.isIntersecting && entry.intersectionRatio >= REVEAL.inViewRatio), {
        threshold: [0, REVEAL.inViewRatio],
      });
      observer.observe(card);
    }

    const api = {
      open,
      measure,
      destroy() {
        clearTimeout(closeTimer);
        if (observer) observer.disconnect();
        revealers.delete(api);
      },
    };
    revealers.add(api);
    if (loadRevealDone) open("load", REVEAL.loadOpenMs[device()]); // card added after the page-load moment
    return api;
  }

  window.ProductCard = { create: createProductCard, createAddButton, updateAddOns, formatPrice };
})();
