/* ==================================================================
   menu-page.js – Builds the menu page sections (menu.html)
   ------------------------------------------------------------------
   Vanilla JavaScript, classic script (works from file://). Renders
   every section from data into the [data-mount] elements in menu.html:

     renderCraving   STEP 1  heading + ProductCarousel of ProductCards
     renderGuide     STEP 2  dishes 4 at a time + "View more", zig-zag rows (#guide-<id> targets)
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
      labels: {
        order: config.orderLabel || "Order now",
        close: "Close dish details",
        readReviews: config.readReviewsLabel || "Read reviews",
      },
      opener,
      onOrder: (id) => handleBuy(id, []),
      // the same round "+" as the product cards; the pop-up stays open
      createAddButton: window.ProductCard && window.ProductCard.createAddButton
        ? () => window.ProductCard.createAddButton(product, { onAddToCart: handleAddToCart })
        : null,
      reviewsSelector: ".reviews", // "Read reviews" scrolls to the section built below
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
          const section = X.buildReviewsSection(entry, reviews, {
            maxLines: 3, // 3 lines, then "See all"
            // an open review stops 15px above the Order now bar (every screen size)
            floor: { selector: ".dd__bar", gap: 15 },
          });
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
    list.id = "guide-list";
    const items = []; // { item, row, divider, product, index }
    dishes.forEach((product, i) => {
      const item = el("li", "mp-guide__item");
      // every row has a divider; layoutGuide() hides the first visible one
      const divider = el("div", "mp-guide__divider");
      divider.setAttribute("aria-hidden", "true");
      divider.hidden = i === 0;
      item.appendChild(divider);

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
      paragraphsOf(product).forEach((text) => body.appendChild(el("p", null, text))); // max 10 lines, phones 5 (CSS)

      // "Learn more": a link-style button on its own line under the text;
      // opens the dish details pop-up (description, add-ons, reviews)
      let learn = null;
      if (config.learnMoreLabel) {
        learn = el("button", "mp-text-link", config.learnMoreLabel);
        learn.type = "button";
        learn.dataset.productId = product.id;
        learn.setAttribute("aria-label", `${config.learnMoreLabel}: ${product.name}`);
        learn.setAttribute("aria-haspopup", "dialog");
        learn.addEventListener("click", () => handleLearnMore(product.id, learn));
      }

      const action = el("div", "mp-guide__action");
      const order = el("button", "mp-btn", config.orderLabel);
      order.type = "button";
      order.setAttribute("aria-label", `${config.orderLabel}: ${product.name}`);
      if (product.isAvailable === false) order.disabled = true;
      order.addEventListener("click", () => handleBuy(product.id, []));
      action.appendChild(order);

      // the product cards' add-to-cart button (adds, stays on the page, "✓ Added");
      // there's room here, so it always reads "+ Add to cart" (phones too)
      if (window.ProductCard && window.ProductCard.createAddButton) {
        action.appendChild(window.ProductCard.createAddButton(product, { onAddToCart: handleAddToCart, expanded: true }));
      }

      row.append(media, name, body);
      if (learn) row.appendChild(el("div", "mp-guide__learn")).appendChild(learn);
      row.appendChild(action);
      item.appendChild(row);
      list.appendChild(item);
      items.push({ item, row, divider, product, index: i });
    });

    // --- paging ---
    // `shown` = the dishes on screen, in order. It starts as the `pageSize`
    // most popular. "View more" adds the next `pageSize` (popularity order,
    // skipping any already shown); picking a hidden dish from the full menu
    // (or a "Learn more" / nav-search jump) adds just that dish at the end;
    // "View less" goes back to the first `pageSize`. Never fewer than that.
    const pageSize = Math.max(1, Number(config.pageSize) || 4);
    let shown = items.slice(0, pageSize);

    const more = el("div", "mp-guide__more");
    const chevronSvg = (path) => '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="' + path + '"/></svg>';
    const linkButton = (label, path) => {
      const btn = el("button", "mp-link-btn", label);
      btn.type = "button";
      btn.setAttribute("aria-controls", list.id);
      const icon = el("span", "mp-link-btn__icon");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = chevronSvg(path);
      btn.appendChild(icon);
      return btn;
    };
    const moreBtn = linkButton(config.viewMoreLabel || "View more", "m6 9 6 6 6-6");
    const lessBtn = linkButton(config.viewLessLabel || "View less", "m6 15 6-6 6 6");
    more.append(moreBtn, lessBtn);

    // Puts the shown dishes first (in order), hides the rest, redoes the
    // zig-zag and dividers, and sets which buttons show.
    function showItems() {
      const isShown = new Set(shown);
      list.append(...shown.map((it) => it.item), ...items.filter((it) => !isShown.has(it)).map((it) => it.item));
      items.forEach((it) => { it.item.hidden = !isShown.has(it); });
      shown.forEach((it, n) => {
        it.divider.hidden = n === 0;
        it.row.classList.toggle("mp-guide__row--reverse", n % 2 === 1);
      });
      const remaining = items.length - shown.length;
      moreBtn.hidden = remaining <= 0;
      lessBtn.hidden = shown.length <= pageSize;
      more.hidden = moreBtn.hidden && lessBtn.hidden;
      if (remaining > 0) {
        moreBtn.setAttribute("aria-label", fill(config.viewMoreAriaLabel || "View {count} more dishes", { count: Math.min(remaining, pageSize) }));
      }
    }

    const announce = () => {
      const announcer = mount("announcer");
      if (announcer) {
        announcer.textContent = fill(config.viewMoreStatus || "Showing {shown} of {total} dishes", { shown: shown.length, total: items.length });
      }
    };

    moreBtn.addEventListener("click", () => {
      const isShown = new Set(shown);
      const next = items.filter((it) => !isShown.has(it)).slice(0, pageSize);
      shown = shown.concat(next);
      showItems();
      // keyboard / screen-reader users continue at the first new dish
      if (next[0]) {
        next[0].row.tabIndex = -1;
        next[0].row.focus({ preventScroll: true });
      }
      announce();
    });

    lessBtn.addEventListener("click", () => {
      // the list shrinks above the buttons; the buttons stay where they were on screen
      const before = more.getBoundingClientRect().top;
      shown = items.slice(0, pageSize);
      showItems();
      window.scrollBy({ top: more.getBoundingClientRect().top - before, behavior: "instant" });
      (moreBtn.hidden ? lessBtn : moreBtn).focus({ preventScroll: true });
      announce();
    });

    // a jump to a hidden dish (full menu, #guide-<id>, nav search): add it at the end
    revealGuideRow = (row) => {
      const it = items.find((x) => x.row === row);
      if (!it || shown.includes(it)) return;
      shown = shown.concat(it);
      showItems();
      announce();
    };

    showItems();

    panel.appendChild(list);

    // Full menu: a card on the right (wide screens) + a link that opens the
    // same list full-screen (smaller screens). Picking a dish jumps to its row.
    const fullMenu = config.fullMenu ? buildFullMenu(config.fullMenu, items) : null;
    if (fullMenu) {
      // "Let us guide you." ... "See the full menu" on the same line (CSS)
      const head = el("div", "mp-guide__head");
      title.replaceWith(head);
      head.append(title, fullMenu.opener);
      const main = el("div", "mp-guide__main");
      main.append(panel, more);
      const layout = el("div", "mp-guide__layout");
      layout.append(main, fullMenu.card);
      target.replaceChildren(layout);
      document.body.appendChild(fullMenu.dialog);
    } else {
      target.replaceChildren(panel, more);
    }

    // decorative meteors across the grey band, showing through the frosted panel
    if (config.meteors && section && window.MeteorShower) {
      window.MeteorShower.attach(section);
    }
  }

  // ===== Helpers for "Let us guide you" =====
  // lower case, no accents ("Attiéké" -> "attieke")
  const normalize = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const fill = (template, values) => String(template || "").replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m));
  let revealGuideRow = null;   // set by renderGuide; shows a row past "View more" before a jump

  const categoryOf = (product) => (window.Catalog && window.Catalog.getProduct(product.id)?.category) || "";

  // ===== STEP 2b: FULL MENU (every dish by name) =====
  // Built twice from the same rows: a sticky white card beside the dishes
  // (1280px and wider, CSS) and a full-screen list opened by a link-style
  // button under the section title (narrower screens). Grouped by category,
  // name + price. On the card, the dish being read is highlighted.
  const FULLMENU_WIDE = window.matchMedia("(min-width: 1280px)");

  function buildFullMenu(copy, items) {
    const labels = copy.categoryLabels || {};
    const groups = new Map(); // category -> items, in menu order
    items.forEach((it) => {
      const cat = categoryOf(it.product);
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(it);
    });
    const groupName = (cat) => labels[cat] || (cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : "");
    const countText = fill(copy.count, { count: items.length });

    function list(onPick) {
      const wrap = el("div", "mp-fullmenu__list");
      groups.forEach((members, cat) => {
        const group = el("section", "mp-fullmenu__group");
        if (groups.size > 1) group.appendChild(el("h4", "mp-fullmenu__group-title", groupName(cat)));
        const ul = el("ul", "mp-fullmenu__items");
        members.forEach((it) => {
          const li = el("li");
          const btn = el("button", "mp-fullmenu__item");
          btn.type = "button";
          btn.dataset.productId = it.product.id;
          const available = it.product.isAvailable !== false;
          const price = !available ? (copy.soldOut || "Sold out")
            : (window.ProductCard ? window.ProductCard.formatPrice(it.product.price, it.product.currency) : "");
          btn.append(el("span", "mp-fullmenu__name", it.product.name), el("span", `mp-fullmenu__price${available ? "" : " is-sold-out"}`, price));
          btn.addEventListener("click", () => onPick(it));
          li.appendChild(btn);
          ul.appendChild(li);
        });
        group.appendChild(ul);
        wrap.appendChild(group);
      });
      return wrap;
    }

    function header(id, tag) {
      const head = el("div", "mp-fullmenu__head");
      const h = el(tag, "mp-fullmenu__title", copy.title);
      h.id = id;
      head.append(h, el("span", "mp-fullmenu__count", countText));
      return head;
    }

    // --- the card (wide screens) ---
    const card = el("aside", "mp-fullmenu");
    card.setAttribute("aria-labelledby", "fullmenu-title");
    const cardList = list((it) => jumpToGuideRow(it.row));
    card.append(header("fullmenu-title", "h3"), cardList);
    // a soft fade at the bottom while more names are below (no scrollbar)
    const updateFade = () => {
      card.classList.toggle("has-more", cardList.scrollTop + cardList.clientHeight < cardList.scrollHeight - 2);
    };
    cardList.addEventListener("scroll", updateFade, { passive: true });
    new ResizeObserver(updateFade).observe(cardList);

    // the dish being read is marked in the card (and kept in its view)
    const buttons = new Map([...cardList.querySelectorAll(".mp-fullmenu__item")].map((b) => [b.dataset.productId, b]));
    let current = null;
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const it = items.find((x) => x.row === entry.target);
        const btn = it && buttons.get(it.product.id);
        if (!btn || btn === current) return;
        if (current) current.removeAttribute("aria-current");
        btn.setAttribute("aria-current", "true");
        current = btn;
        if (!FULLMENU_WIDE.matches) return;
        const top = btn.offsetTop - cardList.offsetTop;
        if (top < cardList.scrollTop || top + btn.offsetHeight > cardList.scrollTop + cardList.clientHeight) {
          cardList.scrollTo({ top: top - cardList.clientHeight / 3, behavior: scrollBehavior() });
        }
      });
    }, { rootMargin: "-35% 0px -60% 0px" });
    items.forEach((it) => spy.observe(it.row));

    // --- the full-screen list (smaller screens) ---
    const dialog = el("dialog", "mp-fullmenu-dialog");
    dialog.setAttribute("aria-labelledby", "fullmenu-dialog-title");
    const close = el("button", "mp-fullmenu-dialog__close");
    close.type = "button";
    close.setAttribute("aria-label", copy.closeLabel || "Close");
    close.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    const dialogHead = header("fullmenu-dialog-title", "h2");
    dialogHead.appendChild(close);
    const dialogList = list((it) => {
      shut();
      jumpToGuideRow(it.row);
    });
    dialog.append(dialogHead, dialogList);

    const opener = el("button", "mp-link-btn mp-fullmenu-open", copy.openLabel);
    opener.type = "button";
    opener.setAttribute("aria-haspopup", "dialog");
    function shut() {
      if (dialog.open) dialog.close();
    }
    opener.addEventListener("click", () => {
      dialog.showModal();
      dialogList.scrollTop = 0;
      document.documentElement.classList.add("is-fullmenu-open");
    });
    close.addEventListener("click", shut);
    dialog.addEventListener("close", () => document.documentElement.classList.remove("is-fullmenu-open"));
    FULLMENU_WIDE.addEventListener("change", (e) => { if (e.matches) shut(); });

    return { card, dialog, opener };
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

  const scrollBehavior = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

  // A row hidden by the search or the paging is shown first (the search is
  // cleared, "View more" is opened far enough).
  function jumpToGuideRow(row) {
    if (revealGuideRow) revealGuideRow(row);
    row.tabIndex = -1;
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: "start", behavior: scrollBehavior() });
    highlight(row);
  }

  function scrollToHashDish() {
    let id = "";
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { return; }
    const behavior = scrollBehavior();

    if (id.startsWith("guide-")) {
      const row = document.getElementById(id);
      if (!row || !row.classList.contains("mp-guide__row")) return;
      jumpToGuideRow(row);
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

    // The nav's search (components/site-search) lands here, in place on this
    // page or as menu.html?q=<words> from the others:
    //   the best matching dish (a category word finds a dish of that kind)
    //   no match -> the top of "Let us guide you" (the full menu is there)
    const jumpTo = (id) => {
      const row = document.getElementById(`guide-${id}`);
      if (row && row.classList.contains("mp-guide__row")) jumpToGuideRow(row);
      return !!row;
    };
    window.MenuGuide = {
      jumpTo,
      search(text) {
        const q = normalize(text).trim();
        if (!q) return;
        const best = window.SiteSearch && window.SiteSearch.suggest(text).dishes[0];
        if (best && jumpTo(best.id)) return;
        const guide = mount("guide");
        if (guide) guide.closest("section").scrollIntoView({ block: "start", behavior: scrollBehavior() });
      },
    };
    const startQuery = new URLSearchParams(window.location.search).get("q");

    // after every section is built, so the page no longer grows above the row
    requestAnimationFrame(() => {
      if (startQuery && startQuery.trim()) window.MenuGuide.search(startQuery);
      else scrollToHashDish();
    });
    window.addEventListener("hashchange", scrollToHashDish);
  }

  // start once the menu (from the database) is ready
  window.Catalog.onReady(init);
})();
