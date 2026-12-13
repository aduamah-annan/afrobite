/* ==================================================================
   dish-details.js – "Learn more" pop-up for one dish (vanilla JS)
   ------------------------------------------------------------------
   Classic script (works from file://). Exposes window.DishDetails.

     DishDetails.open({
       id, name, imageUrl, imageAlt,
       paragraphs: ["...", "..."],      // full description
       priceText: "$18.50",
       isAvailable: true,
       labels: { order: "Order now", soldOut: "Sold out", close: "Close",
                 readReviews: "Read reviews" },
       renderExtras(container) { ... }, // optional: add-ons, reviews (built by the page)
       onOrder(id) { ... },             // "Order now" pressed
       createAddButton() { ... },       // optional: returns the "+" add-to-cart button
                                        // shown next to "Order now" (ProductCard.createAddButton)
       reviewsSelector: ".reviews",     // optional: section inside renderExtras' output
                                        // that "Read reviews" scrolls to (no match: no link)
       opener: buttonThatOpenedIt,      // focus goes back here on close
     });
     DishDetails.close();

   Layout (dish-details.css):
     - close (×)   top right, always visible
     - scroll area: photo (1/3 wide, text wraps beside it, then runs full
       width below), name, full description, then whatever renderExtras adds
     - bar:        "$18.50 · Order now" + "+" (add to cart), bottom centre,
                   "Read reviews" link at the far right; always visible
   Phones: full screen height, photo 60% wide centred at the top.

   Built on <dialog> + showModal(): Escape closes it, focus stays inside,
   the page behind is inert. A click on the dimmed backdrop also closes it.
   All text is set with textContent (no HTML from data).
   ================================================================== */

(function () {
  "use strict";

  const PLACEHOLDER_IMG = "assets/images/placeholder-dish.svg";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const DEFAULT_LABELS = { order: "Order now", soldOut: "Sold out", close: "Close", readReviews: "Read reviews" };

  let dialog = null;
  let parts = null;
  let current = null; // options of the dish on screen

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function closeIcon() {
    const svg = document.createElementNS(SVG_NS, "svg");
    [["viewBox", "0 0 24 24"], ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "3"],
      ["stroke-linecap", "round"], ["aria-hidden", "true"], ["focusable", "false"],
      ["class", "dd__close-icon"]].forEach(([k, v]) => svg.setAttribute(k, v));
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M6 6l12 12M18 6 6 18");
    svg.appendChild(path);
    return svg;
  }

  // Built once, reused for every dish.
  function build() {
    dialog = el("dialog", "dd");
    dialog.setAttribute("aria-labelledby", "dd-title");

    // showModal() focuses the [autofocus] element: the pop-up itself, so
    // the close button does not light up red on open (Tab reaches it next)
    const inner = el("div", "dd__inner");
    inner.tabIndex = -1;
    inner.setAttribute("autofocus", "");

    const close = el("button", "dd__close");
    close.type = "button";
    close.appendChild(closeIcon());
    close.addEventListener("click", () => dialog.close());

    const scroll = el("div", "dd__scroll");
    const intro = el("div", "dd__intro");
    const media = el("div", "dd__media");
    const img = el("img", "dd__image");
    img.decoding = "async";
    img.addEventListener("error", () => {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "true";
      img.src = PLACEHOLDER_IMG;
    });
    media.appendChild(img);
    const title = el("h2", "dd__title");
    title.id = "dd-title";
    const desc = el("div", "dd__desc");
    intro.append(media, title, desc);
    const extras = el("div", "dd__extras");
    scroll.append(intro, extras);

    const bar = el("div", "dd__bar");
    const order = el("button", "dd__order");
    order.type = "button";
    const price = el("span", "dd__order-price");
    const dot = el("span", "dd__order-dot", "·");
    dot.setAttribute("aria-hidden", "true");
    const orderText = el("span", "dd__order-text");
    order.append(price, dot, orderText);
    order.addEventListener("click", () => {
      if (current && typeof current.onOrder === "function") current.onOrder(current.id);
    });
    // "Order now" + "+" sit together in the middle; "Read reviews" at the right
    const actions = el("div", "dd__actions");
    actions.appendChild(order);
    const addSlot = el("span", "dd__add");
    actions.appendChild(addSlot);
    const reviewsLink = el("button", "dd__reviews-link");
    reviewsLink.type = "button";
    reviewsLink.hidden = true;
    reviewsLink.addEventListener("click", scrollToReviews);
    bar.append(actions, reviewsLink);

    inner.append(close, scroll, bar);
    dialog.appendChild(inner);
    document.body.appendChild(dialog);

    // click on the dimmed backdrop (outside .dd__inner) closes it
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });

    dialog.addEventListener("close", () => {
      document.documentElement.classList.remove("dd-open");
      const opener = current && current.opener;
      current = null;
      extras.replaceChildren(); // drop the add-ons / reviews (and their observers' targets)
      clearAddButton();
      reviewsLink.hidden = true;
      if (opener && opener.isConnected) opener.focus();
    });

    parts = { close, scroll, img, title, desc, extras, order, price, dot, orderText, addSlot, reviewsLink };
  }

  function clearAddButton() {
    const old = parts.addSlot.firstElementChild;
    if (old && typeof old.destroyAddButton === "function") old.destroyAddButton();
    parts.addSlot.replaceChildren();
  }

  function reviewsSection() {
    return current && current.reviewsSelector ? parts.extras.querySelector(current.reviewsSelector) : null;
  }

  // "Read reviews": scroll the pop-up down to the reviews; keyboard and
  // screen-reader users land on them too.
  function scrollToReviews() {
    const target = reviewsSection();
    if (!target) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = target.getBoundingClientRect().top - parts.scroll.getBoundingClientRect().top + parts.scroll.scrollTop;
    parts.scroll.scrollTo({ top: Math.max(0, top - 16), behavior: smooth ? "smooth" : "auto" });
    const heading = target.querySelector("h2, h3, h4") || target;
    if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function open(options) {
    if (!dialog) build();
    // already open (another dish): keep the first opener for focus on close
    if (dialog.open && current && !options.opener) options = { ...options, opener: current.opener };
    const labels = { ...DEFAULT_LABELS, ...(options.labels || {}) };
    current = options;

    const p = parts;
    p.close.setAttribute("aria-label", labels.close);
    p.img.alt = options.imageAlt || options.name || "";
    delete p.img.dataset.fallback;
    p.img.src = options.imageUrl || PLACEHOLDER_IMG;
    p.title.textContent = options.name || "";

    const paragraphs = (options.paragraphs || []).filter(Boolean);
    p.desc.replaceChildren(...paragraphs.map((text) => el("p", null, text)));

    const isAvailable = options.isAvailable !== false;
    p.order.disabled = !isAvailable;
    p.orderText.textContent = isAvailable ? labels.order : labels.soldOut;
    p.price.textContent = options.priceText || "";
    p.price.hidden = !options.priceText;
    p.dot.hidden = !options.priceText;
    p.order.setAttribute("aria-label", isAvailable
      ? [labels.order, options.name, options.priceText].filter(Boolean).join(", ")
      : `${labels.soldOut}: ${options.name}`);

    p.extras.replaceChildren();
    clearAddButton();
    document.documentElement.classList.add("dd-open");
    if (!dialog.open) dialog.showModal();
    p.scroll.scrollTop = 0;
    // after showModal: carousels and the "+" measure themselves, so they must be on screen
    if (typeof options.createAddButton === "function") {
      const add = options.createAddButton();
      if (add) p.addSlot.appendChild(add);
    }
    if (typeof options.renderExtras === "function") options.renderExtras(p.extras);

    // "Read reviews" only when there are reviews to go to
    const hasReviews = !!reviewsSection();
    p.reviewsLink.hidden = !hasReviews;
    p.reviewsLink.textContent = labels.readReviews;
    p.reviewsLink.setAttribute("aria-label", `${labels.readReviews}: ${options.name || ""}`.trim());
  }

  function close() {
    if (dialog && dialog.open) dialog.close();
  }

  window.DishDetails = { open, close };
})();
