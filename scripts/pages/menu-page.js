/* ==================================================================
   menu-page.js – Builds the menu page sections (menu.html)
   ------------------------------------------------------------------
   Vanilla JavaScript, classic script (works from file://). Renders
   every section from data into the [data-mount] elements in menu.html:

     renderCraving   STEP 1  heading + ProductCarousel of ProductCards
     renderGuide     STEP 2  featured products, zig-zag rows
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

  // ===== BUY / ORDER =====
  // Shared by every "Buy now" (ProductCard) and "Order now" (guide) button.
  // Adds the dish (and the add-ons ticked on its card) to the shared cart
  // saved in the browser, updates the header badge and announces it.
  // Later: also send it to the API (e.g. POST /api/cart).
  let productsById = new Map();

  function handleBuy(productId, selectedAddOnIds = []) {
    const product = productsById.get(productId);
    if (!product || product.isAvailable === false) return;
    if (window.CartStore) {
      const count = window.CartStore.addProduct(productId, selectedAddOnIds);
      if (window.SiteHeader) window.SiteHeader.setCartCount(count);
    }
    const announcer = mount("announcer");
    if (announcer && product) {
      const extras = selectedAddOnIds.length ? ` with ${selectedAddOnIds.length} add-on${selectedAddOnIds.length > 1 ? "s" : ""}` : "";
      announcer.textContent = `${product.name}${extras} added to cart.`;
    }
  }

  // ===== LEARN MORE =====
  // "Learn more" buttons in the guide section. Not wired up yet: this is
  // the one place to add the behaviour later (e.g. open a product page or
  // a details dialog for productId).
  function handleLearnMore(productId) {
    // TODO: implement "Learn more" for productId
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
      renderItem: (product) => window.ProductCard.create(product, { onBuy: handleBuy }),
      itemLabel: (product, i) => `Go to product ${i + 1}`,
    });

    target.replaceChildren(title, carousel);
  }

  // ===== STEP 2: "LET US GUIDE YOU" (FEATURED, ZIG-ZAG) =====
  function renderGuide(target, config, products) {
    const featured = products.filter((p) => p.isFeatured);
    const section = target.closest("section");
    if (!featured.length) {
      if (section) section.hidden = true;
      return;
    }

    const panel = el("div", "mp-guide__panel");
    const title = el("h2", "mp-guide__title");
    title.id = "guide-title";
    title.append(el("span", "mp-guide__title-main", config.title), el("span", "mp-guide__subtitle", config.subtitle));
    panel.appendChild(title);

    const list = el("ol", "mp-guide__list");
    featured.forEach((product, i) => {
      const item = el("li", "mp-guide__item");
      if (i > 0) {
        const divider = el("div", "mp-guide__divider");
        divider.setAttribute("aria-hidden", "true");
        item.appendChild(divider);
      }

      // even rows: image left / text right; odd rows: reversed
      const row = el("article", `mp-guide__row${i % 2 ? " mp-guide__row--reverse" : ""}`);
      const nameId = `guide-${product.id}`;
      row.setAttribute("aria-labelledby", nameId);

      const media = el("div", "mp-guide__media");
      media.appendChild(image(product.imageUrl, product.imageAlt || product.name));

      const name = el("h3", "mp-guide__name", product.name);
      name.id = nameId;

      const body = el("div", "mp-guide__body");
      (product.longDescription || [product.description]).forEach((text) => body.appendChild(el("p", null, text)));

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
        learn.addEventListener("click", () => handleLearnMore(product.id));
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

  // ===== START-UP =====
  async function init() {
    const config = window.MENU_PAGE_CONFIG || {};
    const { products, steps } = await loadMenuData();
    productsById = new Map(products.map((p) => [p.id, p]));

    if (mount("craving") && config.craving) renderCraving(mount("craving"), config.craving, products);
    if (mount("guide") && config.guide) renderGuide(mount("guide"), config.guide, products);
    if (mount("howto") && config.howToOrder) renderHowTo(mount("howto"), config.howToOrder);
    if (mount("steps") && config.steps) renderSteps(mount("steps"), config.steps, steps);
  }

  init();
})();
