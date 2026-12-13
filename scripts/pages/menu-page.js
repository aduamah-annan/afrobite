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

    // --- paging: show `pageSize` dishes, "View more" adds `pageSize` more ---
    // `matches` = the dishes that pass the search/chips, in display order
    // (all dishes, by popularity, when nothing is filtered).
    const pageSize = Math.max(1, Number(config.pageSize) || 4);
    let limit = pageSize;
    let matches = items;

    const more = el("div", "mp-guide__more");
    const moreBtn = el("button", "mp-link-btn", config.viewMoreLabel || "View more");
    moreBtn.type = "button";
    moreBtn.setAttribute("aria-controls", list.id);
    const chevron = el("span", "mp-link-btn__icon");
    chevron.setAttribute("aria-hidden", "true");
    chevron.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';
    moreBtn.appendChild(chevron);
    more.appendChild(moreBtn);

    // Reorders and hides the rows, redoes the zig-zag and dividers.
    function showItems(next, { resetLimit = false } = {}) {
      if (next) matches = next;
      if (resetLimit) limit = pageSize;
      const matched = new Set(matches);
      list.append(...matches.map((it) => it.item), ...items.filter((it) => !matched.has(it)).map((it) => it.item));
      items.forEach((it) => { it.item.hidden = true; });
      matches.slice(0, limit).forEach((it, shown) => {
        it.item.hidden = false;
        it.divider.hidden = shown === 0;
        it.row.classList.toggle("mp-guide__row--reverse", shown % 2 === 1);
      });
      const remaining = matches.length - limit;
      more.hidden = remaining <= 0;
      if (remaining > 0) {
        moreBtn.setAttribute("aria-label", fill(config.viewMoreAriaLabel || "View {count} more dishes", { count: Math.min(remaining, pageSize) }));
      }
    }

    moreBtn.addEventListener("click", () => {
      const firstNew = matches[limit];
      limit += pageSize;
      showItems();
      // keyboard / screen-reader users continue at the first new dish
      if (firstNew) {
        firstNew.row.tabIndex = -1;
        firstNew.row.focus({ preventScroll: true });
      }
      const announcer = mount("announcer");
      if (announcer) {
        announcer.textContent = fill(config.viewMoreStatus || "Showing {shown} of {total} dishes", {
          shown: Math.min(limit, matches.length),
          total: matches.length,
        });
      }
    });

    // #guide-<id> jump to a dish that is filtered out or past "View more"
    revealGuideRow = (row) => {
      if (!row.closest("[hidden]")) return;
      if (resetGuideFilter) resetGuideFilter();
      const index = matches.findIndex((it) => it.row === row);
      if (index >= limit) {
        limit = Math.ceil((index + 1) / pageSize) * pageSize;
        showItems();
      }
    };

    showItems();

    if (config.search) {
      panel.append(...buildGuideSearch(config.search, items, list, showItems));
    }
    panel.appendChild(list);
    target.replaceChildren(panel, more);

    const searchbar = panel.querySelector(".mp-searchbar");
    // sticks under the nav while the dishes scroll past; the nav slides
    // away on the way down (components/sticky-bar)
    if (searchbar && window.StickyBar) window.StickyBar.attach(searchbar, panel);

    // decorative meteors across the grey band, showing through the frosted panel
    if (config.meteors && section && window.MeteorShower) {
      window.MeteorShower.attach(section);
    }
  }

  // ===== STEP 2b: SEARCH + CATEGORY CHIPS FOR "LET US GUIDE YOU" =====
  // Only the matching dishes stay visible, best match first, then in their
  // normal (popularity) order. The rows are built once and only hidden and
  // reordered, so the #guide-<id> links keep working.
  // Ranking per search word: name 3 (+1 if a name word starts with it),
  // category / tags / ingredients 2, description 1. Every word must match.

  // lower case, no accents ("Attiéké" -> "attieke")
  const normalize = (text) => String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const fill = (template, values) => String(template || "").replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m));
  const SEARCH_DEBOUNCE_MS = 150;
  let resetGuideFilter = null; // set by buildGuideSearch; used by the #guide-<id> jump
  let revealGuideRow = null;   // set by renderGuide; shows a hidden row before a jump

  // Searchable text for one dish (the catalog entry has category, tags, ingredients).
  function searchFieldsOf(product) {
    const entry = window.Catalog ? window.Catalog.getProduct(product.id) : null;
    const terms = entry ? [entry.category, ...(entry.tags || []), ...(entry.ingredients || [])] : [];
    return {
      category: entry ? entry.category || "" : "",
      name: normalize(product.name),
      nameWords: normalize(product.name).split(/[^a-z0-9]+/).filter(Boolean),
      terms: normalize(terms.join(" ")),
      text: normalize([product.description, ...paragraphsOf(product)].join(" ")),
    };
  }

  // 0 = no match
  function matchScore(fields, words, query) {
    let score = 0;
    for (const word of words) {
      let s = 0;
      if (fields.name.includes(word)) s = 3 + (fields.nameWords.some((w) => w.startsWith(word)) ? 1 : 0);
      else if (fields.terms.includes(word)) s = 2;
      else if (fields.text.includes(word)) s = 1;
      if (!s) return 0;
      score += s;
    }
    if (fields.name === query) score += 10;
    return score;
  }

  // showItems(matches, { resetLimit }) comes from renderGuide: it lays out
  // the matching rows and applies the "View more" paging.
  function buildGuideSearch(copy, items, list, showItems) {
    items.forEach((it) => { it.fields = searchFieldsOf(it.product); });
    const categoryName = (cat) => (copy.categoryLabels && copy.categoryLabels[cat]) || cat.charAt(0).toUpperCase() + cat.slice(1);
    let query = "";
    let category = ""; // "" = all

    const tools = el("div", "mp-guide__tools");

    // --- search box ---
    const form = el("form", "mp-search");
    form.setAttribute("role", "search");
    form.noValidate = true;
    const label = el("label", "visually-hidden", copy.label);
    label.htmlFor = "guide-search";
    const icon = el("span", "mp-search__icon");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    const input = el("input", "mp-search__input");
    input.type = "search";
    input.id = "guide-search";
    input.placeholder = copy.placeholder || "";
    input.autocomplete = "off";
    input.setAttribute("aria-controls", list.id);
    // round arrow button inside the right end, like the nav search
    const submit = el("button", "mp-search__btn");
    submit.type = "submit";
    submit.setAttribute("aria-label", copy.submitLabel || "Search");
    submit.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    form.append(label, icon, input, submit);

    // The search box sits in its own strip that sticks to the top while the
    // dishes scroll past (StickyBar.attach). When the nav slides away, a copy
    // of the nav's cart appears at the strip's right end.
    const searchbar = el("div", "mp-searchbar");
    searchbar.appendChild(form);
    const cart = window.StickyBar ? window.StickyBar.cartMirror() : null;
    if (cart) {
      cart.classList.add("mp-searchbar__cart");
      searchbar.appendChild(cart);
    }

    // --- category chips (only when there is more than one category) ---
    const categories = [...new Set(items.map((it) => it.fields.category).filter(Boolean))];
    const chips = [];
    if (categories.length > 1) {
      const group = el("div", "mp-chips");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", copy.chipsLabel || "Filter");
      [["", copy.allLabel || "All"], ...categories.map((c) => [c, categoryName(c)])].forEach(([value, text]) => {
        const chip = el("button", "mp-chip", text);
        chip.type = "button";
        chip.dataset.category = value;
        chip.setAttribute("aria-pressed", String(value === ""));
        chip.setAttribute("aria-controls", list.id);
        chip.addEventListener("click", () => { category = value; apply(); });
        chips.push(chip);
        group.appendChild(chip);
      });
      tools.appendChild(group);
    }

    // --- result line (read out by screen readers) + clear button ---
    const status = el("div", "mp-guide__status");
    const count = el("p", "mp-guide__count");
    count.setAttribute("aria-live", "polite");
    count.setAttribute("role", "status");
    const clear = el("button", "mp-btn mp-btn--outline mp-btn--sm", copy.clearLabel || "Clear");
    clear.type = "button";
    clear.hidden = true;
    clear.addEventListener("click", () => { reset(); input.focus(); });
    status.append(count, clear);
    tools.appendChild(status);

    // --- nothing found ---
    const empty = el("div", "mp-guide__empty");
    empty.hidden = true;
    empty.append(el("p", "mp-guide__empty-title", copy.emptyTitle || ""), el("p", "mp-guide__empty-text", copy.emptyText || ""));
    const suggestions = el("div", "mp-guide__suggestions");
    items.slice(0, copy.suggestionCount ?? 3).forEach((it) => {
      const btn = el("button", "mp-chip", it.product.name);
      btn.type = "button";
      btn.addEventListener("click", () => { reset(); jumpToGuideRow(it.row); });
      suggestions.appendChild(btn);
    });
    empty.appendChild(suggestions);

    function apply() {
      const q = normalize(query.trim());
      const words = q.split(/\s+/).filter(Boolean);
      const ranked = items
        .map((it) => ({ it, score: (category && it.fields.category !== category) ? 0 : (words.length ? matchScore(it.fields, words, q) : 1) }))
        .sort((a, b) => b.score - a.score || a.it.index - b.it.index);

      // matching rows, best first; a new search starts again at one page
      const matched = ranked.filter((r) => r.score > 0).map((r) => r.it);
      showItems(matched, { resetLimit: true });
      const shown = matched.length;

      chips.forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.category === category)));
      const filtered = words.length > 0 || category !== "";
      clear.hidden = !filtered;
      empty.hidden = shown > 0;
      list.hidden = shown === 0;
      count.textContent = filtered
        ? fill(copy.results, { count: shown, noun: shown === 1 ? copy.nounOne : copy.nounMany }) +
          (words.length ? fill(copy.forQuery, { query: query.trim() }) : "") +
          (category ? fill(copy.inCategory, { category: categoryName(category) }) : "")
        : "";
    }

    function reset() {
      query = "";
      category = "";
      input.value = "";
      apply();
    }

    let timer = 0;
    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => { query = input.value; apply(); }, SEARCH_DEBOUNCE_MS);
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && input.value) {
        event.preventDefault();
        clearTimeout(timer);
        query = "";
        input.value = "";
        apply();
      }
    });
    // Enter: show the results now and close the phone keyboard
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      clearTimeout(timer);
      query = input.value;
      apply();
      input.blur();
    });

    resetGuideFilter = () => { if (query || category) reset(); };
    return [searchbar, tools, empty];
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
    else if (row.closest("[hidden]") && resetGuideFilter) resetGuideFilter();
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

    // after every section is built, so the page no longer grows above the row
    requestAnimationFrame(scrollToHashDish);
    window.addEventListener("hashchange", scrollToHashDish);
  }

  init();
})();
