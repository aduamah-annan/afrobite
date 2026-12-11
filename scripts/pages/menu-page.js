/* ==================================================================
   menu-page.js – Builds the menu page sections (menu.html)
   ------------------------------------------------------------------
   Vanilla JavaScript, classic script (works from file://). Renders
   every section from data into the [data-mount] elements in menu.html:

     renderCraving   STEP 1  heading + ProductCarousel of ProductCards
     renderGuide     STEP 2  every dish, zig-zag rows (#guide-<id> targets)
     renderHowTo     STEP 3  section label + VideoCard
     renderSteps     STEP 4  alternating, staggered timeline

   All content comes from loadMenuData() and window.MENU_PAGE_CONFIG.
   Products come from data/catalog.js through window.Catalog
   (components/catalog-store). Nothing product-specific is written here.
   ================================================================== */

(function () {
  "use strict";

  // ===== DATA SOURCE =====
  // The ONLY place this page reads products and steps from.
  // Products: data/catalog.js via window.Catalog, turned into the shape
  // ProductCard expects (Catalog.toCardProduct: prices in dollars, the
  // first photo, the dish's available add-ons). Sold-out dishes are kept
  // (the card shows "Sold out"). To use an API, change Catalog, not this.
  async function loadMenuData() {
    const products = window.Catalog ? window.Catalog.products().map(window.Catalog.toCardProduct) : [];
    return {
      products,
      steps: window.MOCK_STEPS || [],
    };
  }

  // ===== HELPERS =====
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  const mount = (name) => document.querySelector(`[data-mount="${name}"]`);

  const PLACEHOLDER_IMG = "assets/images/placeholder-dish.svg";

  // <img> that falls back to the local grey placeholder (once) if it fails.
  function image(src, alt) {
    const img = el("img");
    img.alt = alt || "";
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "true";
      img.src = PLACEHOLDER_IMG;
    });
    img.src = src || PLACEHOLDER_IMG;
    return img;
  }

  // ===== CART =====
  // Every button that puts a dish in the cart goes through addToCart():
  // the dish (and the add-ons ticked on its card) is added to the shared
  // cart saved in the browser (CartStore). The same dish with the same
  // add-ons already in the cart just goes up by one. Later: also send it
  // to the API (e.g. POST /api/cart).
  //   "+" (product card)                      -> handleAddToCart: stay here
  //   "Buy now" / "Order now" / pop-up order  -> handleBuy: then go to the
  //                                              "Customize your meal" page
  let productsById = new Map();
  const cartPageHref = () => window.SITE_CONFIG?.header?.cart?.href || "customize-meal.html";

  // Returns true when the dish was added.
  function addToCart(productId, selectedAddOnIds = []) {
    const product = productsById.get(productId);
    if (!product || product.isAvailable === false || !window.CartStore) return false;
    const count = window.CartStore.addProduct(productId, selectedAddOnIds);
    if (window.SiteHeader) window.SiteHeader.setCartCount(count);
    const announcer = mount("announcer");
    if (announcer) {
      const extras = selectedAddOnIds.length ? ` with ${selectedAddOnIds.length} add-on${selectedAddOnIds.length > 1 ? "s" : ""}` : "";
      announcer.textContent = `${product.name}${extras} added to cart.`;
    }
    return true;
  }

  function handleAddToCart(productId, selectedAddOnIds = []) {
    return addToCart(productId, selectedAddOnIds); // true -> the card shows "✓ Added"
  }

  function handleBuy(productId, selectedAddOnIds = []) {
    if (addToCart(productId, selectedAddOnIds)) window.location.href = cartPageHref();
  }

  // Full description: the long paragraphs, or the short one if there are none.
  function paragraphsOf(product) {
    return product.longDescription && product.longDescription.length ? product.longDescription : [product.description];
  }

  // ===== LEARN MORE: DISH DETAILS POP-UP =====
  // Photo, name, full description, then the add-ons and reviews rows (the
  // same builders as the home page: window.DishExtras in scripts/script.js),
  // and a "$18.50 · Order now" bar. See components/dish-details.
  function handleLearnMore(productId, opener) {
    const product = productsById.get(productId);
    if (!product || !window.DishDetails) return;
    const config = (window.MENU_PAGE_CONFIG && window.MENU_PAGE_CONFIG.guide) || {};
    const C = window.Catalog;
    const entry = C ? C.getProduct(productId) : null; // catalog shape: add-ons with photos, reviews

    window.DishDetails.open({
      id: product.id,
      name: product.name,
      imageUrl: product.imageUrl,
      imageAlt: product.imageAlt || product.name,
      paragraphs: paragraphsOf(product),
      priceText: window.ProductCard ? window.ProductCard.formatPrice(product.price, product.currency) : "",
      isAvailable: product.isAvailable !== false,
      labels: { order: config.orderLabel || "Order now", close: "Close dish details" },
      opener,
      onOrder: (id) => handleBuy(id, []),
      renderExtras(container) {
        const X = window.DishExtras;
        if (!X || !entry) return;
        const addOns = C.getAddOns(entry);
        const reviews = C.getReviews(entry.id);
        if (addOns.length) {
          const section = X.buildAddOnsSection(entry, addOns);
          container.appendChild(section);
          X.initCarousel(section.querySelector(".addons__list"), section, "add-on");
        }
        if (reviews.length) {
          const section = X.buildReviewsSection(entry, reviews, { maxLines: 3 }); // 3 lines, then "Full review"
          container.appendChild(section);
          X.initCarousel(section.querySelector(".reviews__list"), section, "review");
        }
      },
    });
  }

  // ===== STEP 1: "WHAT ARE YOU CRAVING" + CAROUSEL =====
  function renderCraving(target, config, products) {
    const title = el("h2", "mp-craving__title");
    title.id = "craving-title";
    title.append(
      `${config.before} `,
      el("span", "mp-craving__emphasis", config.emphasis),
      ` ${config.after}`
    );

    const carousel = window.ProductCarousel.create({
      items: products,
      label: config.carouselLabel,
      renderItem: (product) => window.ProductCard.create(product, { onBuy: handleBuy, onAddToCart: handleAddToCart }),
      itemLabel: (product, i) => `Go to product ${i + 1}`,
    });

    target.replaceChildren(title, carousel);
  }

  // ===== STEP 2: "LET US GUIDE YOU" (EVERY DISH, ZIG-ZAG) =====
  // Every dish gets a row with id "guide-<productId>", so the home page's
  // "Learn more" links (menu.html#guide-<productId>) can land on it.
  function renderGuide(target, config, products) {
    const dishes = products;
    const section = target.closest("section");
    if (!dishes.length) {
      if (section) section.hidden = true;
      return;
    }

    const panel = el("div", "mp-guide__panel");
    const title = el("h2", "mp-guide__title");
    title.id = "guide-title";
    title.append(el("span", "mp-guide__title-main", config.title), el("span", "mp-guide__subtitle", config.subtitle));
    panel.appendChild(title);

    const list = el("ol", "mp-guide__list");
    dishes.forEach((product, i) => {
      const item = el("li", "mp-guide__item");
      if (i > 0) {
        const divider = el("div", "mp-guide__divider");
        divider.setAttribute("aria-hidden", "true");
        item.appendChild(divider);
      }

      // even rows: image left / text right; odd rows: reversed
      const row = el("article", `mp-guide__row${i % 2 ? " mp-guide__row--reverse" : ""}`);
      row.id = `guide-${product.id}`;
      const nameId = `guide-${product.id}-name`;
      row.setAttribute("aria-labelledby", nameId);

      const media = el("div", "mp-guide__media");
      media.appendChild(image(product.imageUrl, product.imageAlt || product.name));

      const name = el("h3", "mp-guide__name", product.name);
      name.id = nameId;

      const body = el("div", "mp-guide__body");
      paragraphsOf(product).forEach((text) => body.appendChild(el("p", null, text))); // max 15 lines (CSS)

      const action = el("div", "mp-guide__action");
      const order = el("button", "mp-btn", config.orderLabel);
      order.type = "button";
      order.setAttribute("aria-label", `${config.orderLabel}: ${product.name}`);
      if (product.isAvailable === false) order.disabled = true;
      order.addEventListener("click", () => handleBuy(product.id, []));
      action.appendChild(order);

      if (config.learnMoreLabel) {
        const learn = el("button", "mp-btn mp-btn--outline", config.learnMoreLabel);
        learn.type = "button";
        learn.dataset.productId = product.id;
        learn.setAttribute("aria-label", `${config.learnMoreLabel}: ${product.name}`);
        learn.setAttribute("aria-haspopup", "dialog");
        learn.addEventListener("click", () => handleLearnMore(product.id, learn));
        action.appendChild(learn);
      }

      row.append(media, name, body, action);
      item.appendChild(row);
      list.appendChild(item);
    });
    panel.appendChild(list);
    target.replaceChildren(panel);

    // decorative meteors across the grey band, showing through the frosted panel
    if (config.meteors && section && window.MeteorShower) {
      window.MeteorShower.attach(section);
    }
  }

  // ===== STEP 3: "HOW TO ORDER A MEAL" VIDEO =====
  function renderHowTo(target, config) {
    const label = el("div", "mp-rule-label");
    const heading = el("h2", "mp-rule-label__pill", config.label);
    heading.id = "howto-title";
    label.appendChild(heading);
    target.replaceChildren(label, window.VideoCard.create(config.video || {}));
  }

  // ===== STEP 4: "STEPS" TIMELINE =====
  const padNumber = (n) => String(n).padStart(2, "0");

  function renderSteps(target, config, steps) {
    const section = target.closest("section");
    if (!steps.length) {
      if (section) section.hidden = true;
      return;
    }

    const label = el("h2", "mp-steps__label", config.label);
    label.id = "steps-title";

    const list = el("ol", "mp-steps__list");
    steps.forEach((step, i) => {
      // alternate: 01 card left / number right, 02 the other way round...
      const item = el("li", `mp-step${i % 2 ? " mp-step--flip" : ""}`);
      const number = el("p", "mp-step__number", padNumber(step.number != null ? step.number : i + 1));
      number.setAttribute("aria-hidden", "true"); // the <ol> already numbers the steps
      const marker = el("span", "mp-step__marker");
      marker.setAttribute("aria-hidden", "true");

      const card = el("article", "mp-step__card");
      const titleId = `step-${step.id}`;
      card.setAttribute("aria-labelledby", titleId);
      const media = el("div", "mp-step__media");
      media.appendChild(image(step.imageUrl, step.imageAlt || ""));
      const title = el("h3", "mp-step__title", step.title);
      title.id = titleId;
      card.append(media, title, el("p", "mp-step__text", step.description));

      item.append(number, marker, card);
      list.appendChild(item);
    });

    target.replaceChildren(label, list);
  }

  // ===== JUMP TO A DISH =====
  //   menu.html#guide-<productId>  -> that dish's row in "Let us guide you"
  //                                   (home page "Learn more" + arrow)
  //   menu.html#dish-<productId>   -> that dish's card in the "What are you
  //                                   craving" carousel (footer dish links)
  // Both are built by JavaScript after the page loads, so the browser's own
  // jump finds nothing: this does it instead. The target stops below the
  // sticky nav (scroll-margin-top in menu-page.css), gets keyboard focus and
  // a short highlight (.is-target).
  const HIGHLIGHT_MS = 2200;
  let highlightTimer = 0;
  let highlighted = null;

  function highlight(node) {
    if (highlighted) highlighted.classList.remove("is-target");
    void node.offsetWidth; // restart the animation if it is the same one again
    node.classList.add("is-target");
    highlighted = node;
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => node.classList.remove("is-target"), HIGHLIGHT_MS);
  }

  function scrollToHashDish() {
    let id = "";
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { return; }
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

    if (id.startsWith("guide-")) {
      const row = document.getElementById(id);
      if (!row || !row.classList.contains("mp-guide__row")) return;
      row.tabIndex = -1;
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: "start", behavior });
      highlight(row);
      return;
    }

    if (id.startsWith("dish-")) {
      const productId = id.slice("dish-".length);
      const craving = mount("craving");
      const card = craving && [...craving.querySelectorAll(".product-card")]
        .find((c) => c.dataset.productId === productId);
      if (!card) return;
      // 1) the page: down to the carousel section (top of the menu page)
      const section = craving.closest("section") || craving;
      section.scrollIntoView({ block: "start", behavior });
      // 2) the carousel: across to that card
      const slide = card.closest(".product-carousel__slide");
      const track = slide && slide.parentElement;
      if (track && track.firstElementChild) {
        const left = slide.offsetLeft - track.firstElementChild.offsetLeft;
        track.scrollTo({ left: Math.min(left, track.scrollWidth - track.clientWidth), behavior });
      }
      card.tabIndex = -1;
      card.focus({ preventScroll: true });
      highlight(card);
    }
  }

  // ===== START-UP =====
  async function init() {
    const config = window.MENU_PAGE_CONFIG || {};
    const { products, steps } = await loadMenuData();
    productsById = new Map(products.map((p) => [p.id, p]));

    if (mount("craving") && config.craving) renderCraving(mount("craving"), config.craving, products);
    if (mount("guide") && config.guide) renderGuide(mount("guide"), config.guide, products);
    if (mount("howto") && config.howToOrder) renderHowTo(mount("howto"), config.howToOrder);
    if (mount("steps") && config.steps) renderSteps(mount("steps"), config.steps, steps);

    // after every section is built, so the page no longer grows above the row
    requestAnimationFrame(scrollToHashDish);
    window.addEventListener("hashchange", scrollToHashDish);
  }

  init();
})();
