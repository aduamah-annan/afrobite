/* ==================================================================
   reviews.js – All reviews of one dish (reviews.html?product=<id>)
   ------------------------------------------------------------------
   Classic script (works from file://). Renders into the [data-mount]
   elements of reviews.html:

     renderHeader   back link, dish photo, name, price, Order now + "+"
     renderSummary  average rating, stars, 5-to-1 star breakdown
     renderReviews  rating filter chips, sort, the list ("Show more")

   Data: the dish and its reviews come from window.Catalog
   (data/catalog.js); every label from window.REVIEWS_PAGE_CONFIG
   (data/reviewsPageConfig.js). Text is set with textContent only.
   To use an API, change loadReviewsData() only.
   ================================================================== */

(function () {
  "use strict";

  const PLACEHOLDER_IMG = "assets/images/placeholder-dish.svg";
  const STAR_PATH = "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z";
  const SVG_NS = "http://www.w3.org/2000/svg";

  // ===== DATA SOURCE =====
  // The ONLY place this page reads data from. Later, e.g.:
  //   GET /api/products/<id>          -> product
  //   GET /api/products/<id>/reviews  -> reviews
  async function loadReviewsData(productId) {
    const C = window.Catalog;
    const product = C && productId ? C.getProduct(productId) : null;
    return {
      product,
      cardProduct: product ? C.toCardProduct(product) : null, // imageUrl, price in dollars...
      reviews: product ? C.getReviews(product.id) : [],      // newest first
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
  const fill = (template, values) => String(template || "").replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m));
  const noun = (config, n) => (n === 1 ? config.nounOne : config.nounMany);

  function image(src, alt, className) {
    const img = el("img", className);
    img.alt = alt || "";
    img.decoding = "async";
    img.addEventListener("error", () => {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "true";
      img.src = PLACEHOLDER_IMG;
    });
    img.src = src || PLACEHOLDER_IMG;
    return img;
  }

  // Five stars; `rating` may be a decimal (4.6 -> the 5th star 60% filled).
  function stars(rating, size, label) {
    const wrap = el("span", "rv-stars");
    if (label) {
      wrap.setAttribute("role", "img");
      wrap.setAttribute("aria-label", label);
    } else {
      wrap.setAttribute("aria-hidden", "true");
    }
    for (let i = 1; i <= 5; i += 1) {
      const part = Math.max(0, Math.min(1, rating - (i - 1)));
      const star = el("span", "rv-star");
      star.style.setProperty("--fill", `${Math.round(part * 100)}%`);
      star.style.width = star.style.height = `${size}px`;
      [["rv-star__empty"], ["rv-star__full"]].forEach(([cls]) => {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("class", cls);
        svg.setAttribute("focusable", "false");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", STAR_PATH);
        svg.appendChild(path);
        star.appendChild(svg);
      });
      wrap.appendChild(star);
    }
    return wrap;
  }

  // ===== CART (same as the menu page) =====
  //   "Order now" -> add the dish, go to the "Customize your meal" page
  //   "+"         -> add the dish, stay here ("✓ Added")
  const cartPageHref = () => window.SITE_CONFIG?.header?.cart?.href || "customize-meal.html";

  function addToCart(product) {
    if (!product || product.isAvailable === false || !window.CartStore) return false;
    const count = window.CartStore.addProduct(product.id, []);
    if (window.SiteHeader) window.SiteHeader.setCartCount(count);
    const announcer = mount("announcer");
    if (announcer) announcer.textContent = `${product.name} added to cart.`;
    return true;
  }

  // ===== DISH HEADER =====
  function renderHeader(target, config, product, cardProduct) {
    const back = el("a", "rv-back");
    back.href = config.backHref;
    back.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
    back.append(el("span", null, config.backLabel));
    // came from another page of this site: go back to exactly where they were
    back.addEventListener("click", (event) => {
      let sameSite = false;
      try { sameSite = document.referrer && new URL(document.referrer).origin === location.origin; } catch (err) { /* ignore */ }
      if (sameSite && history.length > 1) {
        event.preventDefault();
        history.back();
      }
    });

    const dish = el("div", "rv-dish");
    const media = el("div", "rv-dish__media");
    media.appendChild(image(cardProduct.imageUrl, cardProduct.imageAlt || product.name, "rv-dish__img"));

    const info = el("div", "rv-dish__info");
    const title = el("h1", "rv-dish__title");
    title.id = "rv-title";
    title.append(el("span", "rv-dish__eyebrow", config.eyebrow), el("span", "rv-dish__name", product.name));

    const isAvailable = product.isAvailable !== false;
    const price = window.ProductCard
      ? window.ProductCard.formatPrice(cardProduct.price, cardProduct.currency)
      : window.Catalog.formatCents(product.price);
    const priceLine = el("p", "rv-dish__price", price);
    if (product.priceLabel) priceLine.append(" ", el("span", "rv-dish__unit", product.priceLabel));

    const actions = el("div", "rv-dish__actions");
    const order = el("button", "rv-btn", isAvailable ? config.orderLabel : config.soldOutLabel);
    order.type = "button";
    order.disabled = !isAvailable;
    order.setAttribute("aria-label", isAvailable ? `${config.orderLabel}: ${product.name}` : `${config.soldOutLabel}: ${product.name}`);
    order.addEventListener("click", () => { if (addToCart(product)) window.location.href = cartPageHref(); });
    actions.appendChild(order);
    if (window.ProductCard && window.ProductCard.createAddButton) {
      actions.appendChild(window.ProductCard.createAddButton(cardProduct, { onAddToCart: () => addToCart(product) }));
    }

    const learn = el("a", "rv-text-link", config.learnMoreLabel);
    learn.href = fill(config.learnMoreHref, { id: encodeURIComponent(product.id) });

    info.append(title, priceLine, actions, learn);
    dish.append(media, info);
    target.replaceChildren(back, dish);
  }

  // ===== RATING SUMMARY =====
  function renderSummary(target, config, reviews) {
    const section = target.closest("section");
    if (!reviews.length) {
      if (section) section.hidden = true;
      return;
    }
    const total = reviews.length;
    const average = reviews.reduce((sum, r) => sum + r.rating, 0) / total;
    const shown = average.toFixed(1);

    const score = el("div", "rv-score");
    const big = el("p", "rv-score__value", shown);
    big.setAttribute("aria-hidden", "true");
    const side = el("div", "rv-score__side");
    side.append(
      stars(average, 22, fill(config.ratingAria, { average: shown })),
      el("p", "rv-score__count", fill(config.basedOn, { count: total, noun: noun(config, total) }))
    );
    score.append(big, side);

    // 5 to 1: label, bar, count
    const bars = el("ul", "rv-bars");
    for (let s = 5; s >= 1; s -= 1) {
      const count = reviews.filter((r) => r.rating === s).length;
      const li = el("li", "rv-bars__row");
      li.setAttribute("aria-label", fill(config.starRowAria, { stars: s, count, noun: noun(config, count) }));
      const label = el("span", "rv-bars__label", fill(config.starRowLabel, { stars: s }));
      const track = el("span", "rv-bars__track");
      const bar = el("span", "rv-bars__fill");
      bar.style.width = `${(count / total) * 100}%`;
      track.appendChild(bar);
      const num = el("span", "rv-bars__count", String(count));
      [label, track, num].forEach((n) => n.setAttribute("aria-hidden", "true"));
      li.append(label, track, num);
      bars.appendChild(li);
    }

    const heading = el("h2", "visually-hidden", config.eyebrow);
    heading.id = "rv-summary-title";
    target.replaceChildren(heading, score, bars);
  }

  // ===== REVIEWS: FILTER, SORT, LIST =====
  // Each review is a plain block (no card), top to bottom:
  //   avatar + name / stars / "Reviewed on 27 November 2026" / text
  // Phones: long text stops after a few lines with "Read more".
  const SILHOUETTE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="9" r="4.2"/><path d="M3.5 21.5c1.2-4.4 4.6-6.6 8.5-6.6s7.3 2.2 8.5 6.6z"/></svg>';

  function formatDate(iso) {
    const date = new Date(`${iso}T12:00:00`);
    return isNaN(date) ? iso : date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  }

  function reviewItem(review, config) {
    const li = el("li", "rv-item");
    const article = el("article", "rv-review");
    const nameId = `rv-${review.id}-name`;
    article.setAttribute("aria-labelledby", nameId);

    const who = el("div", "rv-review__who");
    const avatar = el("span", "rv-review__avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = SILHOUETTE; // grey person until there is a photo
    if (review.avatarUrl) {
      const img = el("img");
      img.alt = "";
      img.addEventListener("error", () => img.remove());
      img.src = review.avatarUrl;
      avatar.appendChild(img);
    }
    const name = el("h3", "rv-review__name", review.authorName);
    name.id = nameId;
    who.append(avatar, name);

    const rating = el("div", "rv-review__rating");
    rating.appendChild(stars(review.rating, 16, `Rated ${review.rating} out of 5`));

    const meta = el("p", "rv-review__date");
    const time = el("time", null, formatDate(review.date));
    time.dateTime = review.date;
    const [before, after = ""] = String(config.reviewedOn || "{date}").split("{date}");
    meta.append(before, time, after);

    const text = el("p", "rv-review__text", review.text);
    text.id = `rv-${review.id}-text`;
    const more = el("button", "rv-review__more", config.readMoreLabel);
    more.type = "button";
    more.hidden = true; // only when the text is cut (phones)
    more.setAttribute("aria-expanded", "false");
    more.setAttribute("aria-controls", text.id);
    more.addEventListener("click", () => {
      const open = article.classList.toggle("is-expanded");
      more.textContent = open ? config.readLessLabel : config.readMoreLabel;
      more.setAttribute("aria-expanded", String(open));
    });

    article.append(who, rating, meta, text, more);
    li.appendChild(article);
    return li;
  }

  // Shows "Read more" only under text that is actually cut off.
  function updateReadMore(list) {
    list.querySelectorAll(".rv-review").forEach((article) => {
      const text = article.querySelector(".rv-review__text");
      const more = article.querySelector(".rv-review__more");
      if (article.classList.contains("is-expanded")) { more.hidden = false; return; }
      more.hidden = text.scrollHeight <= text.clientHeight + 1;
    });
  }

  function renderReviews(target, config, reviews) {
    if (!reviews.length) {
      const empty = el("div", "rv-empty");
      empty.append(el("h2", "rv-empty__title", config.noReviewsTitle), el("p", "rv-empty__text", config.noReviewsText));
      target.replaceChildren(empty);
      return;
    }

    const pageSize = Math.max(1, Number(config.pageSize) || 10);
    let starsFilter = 0; // 0 = all
    let sort = (config.sortOptions[0] || {}).value || "newest";
    let limit = pageSize;

    const heading = el("h2", "visually-hidden", config.eyebrow);
    heading.id = "rv-list-title";

    // --- toolbar: chips (left) + sort (right) ---
    const tools = el("div", "rv-tools");
    const chips = el("div", "rv-chips");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", config.filterLabel);
    const chipButtons = [];
    [0, 5, 4, 3, 2, 1].forEach((s) => {
      const count = s ? reviews.filter((r) => r.rating === s).length : reviews.length;
      const chip = el("button", "rv-chip", s ? fill(config.starChip, { stars: s }) : config.allLabel);
      chip.type = "button";
      chip.dataset.stars = String(s);
      chip.setAttribute("aria-pressed", String(s === 0));
      chip.setAttribute("aria-controls", "rv-list");
      if (s) chip.setAttribute("aria-label", fill(config.starChipAria, { stars: s, count, noun: noun(config, count) }));
      chip.disabled = s !== 0 && count === 0;
      chip.addEventListener("click", () => { starsFilter = s; limit = pageSize; apply(); toListTop(); });
      chipButtons.push(chip);
      chips.appendChild(chip);
    });

    const sortWrap = el("div", "rv-sort");
    const sortLabel = el("label", "rv-sort__label", config.sortLabel);
    sortLabel.htmlFor = "rv-sort";
    const select = el("select", "rv-sort__select");
    select.id = "rv-sort";
    select.setAttribute("aria-controls", "rv-list");
    config.sortOptions.forEach((o) => {
      const opt = el("option", null, o.label);
      opt.value = o.value;
      select.appendChild(opt);
    });
    select.addEventListener("change", () => { sort = select.value; limit = pageSize; apply(); toListTop(); });
    sortWrap.append(sortLabel, select);
    // copy of the nav cart: shows at the bar's right end while the nav is away
    const cart = window.StickyBar ? window.StickyBar.cartMirror() : null;
    if (cart) {
      cart.classList.add("rv-tools__cart");
      sortWrap.appendChild(cart);
    }
    tools.append(chips, sortWrap);

    const status = el("p", "rv-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const list = el("ol", "rv-list");
    list.id = "rv-list";
    const noMatch = el("p", "rv-empty__text rv-nomatch");
    noMatch.hidden = true;

    const more = el("div", "rv-more");
    const moreBtn = el("button", "rv-text-link rv-text-link--strong", config.showMoreLabel);
    moreBtn.type = "button";
    moreBtn.setAttribute("aria-controls", "rv-list");
    more.appendChild(moreBtn);

    const cards = new Map(reviews.map((r) => [r.id, reviewItem(r, config)]));
    let current = [];

    function ordered() {
      const picked = starsFilter ? reviews.filter((r) => r.rating === starsFilter) : reviews.slice();
      if (sort === "highest") picked.sort((a, b) => b.rating - a.rating || (a.date < b.date ? 1 : -1));
      else if (sort === "lowest") picked.sort((a, b) => a.rating - b.rating || (a.date < b.date ? 1 : -1));
      // "newest": already newest first (Catalog.getReviews)
      return picked;
    }

    function apply(focusFrom) {
      current = ordered();
      const visible = current.slice(0, limit);
      list.replaceChildren(...visible.map((r) => cards.get(r.id)));
      updateReadMore(list);
      chipButtons.forEach((c) => c.setAttribute("aria-pressed", String(Number(c.dataset.stars) === starsFilter)));
      noMatch.hidden = current.length > 0;
      noMatch.textContent = fill(config.noMatchText, { stars: starsFilter });
      list.hidden = current.length === 0;
      more.hidden = current.length <= limit;
      status.textContent = current.length
        ? fill(starsFilter ? config.resultsFiltered : config.resultsAll, {
            shown: visible.length, total: current.length, stars: starsFilter, noun: noun(config, current.length),
          })
        : "";
      // after "Show more": keyboard users continue at the first new review
      if (focusFrom != null && visible[focusFrom]) {
        const card = cards.get(visible[focusFrom].id).firstElementChild;
        card.tabIndex = -1;
        card.focus({ preventScroll: true });
      }
    }

    // Filtering / sorting while the bar is stuck: show the new list from its
    // first review, just under the bar (not somewhere in the middle).
    function toListTop() {
      if (!tools.classList.contains("is-stuck")) return;
      // the jump scrolls up, so the nav comes back: leave room for it (+ its border)
      const navTotal = document.querySelector("[data-site-header]")?.offsetHeight || 47;
      const top = status.getBoundingClientRect().top + window.scrollY - tools.offsetHeight - navTotal - 8;
      window.scrollTo({ top: Math.max(0, top), behavior: "instant" }); // the page's smooth scrolling would land late
    }

    moreBtn.addEventListener("click", () => {
      const from = limit;
      limit += pageSize;
      apply(from);
    });

    target.replaceChildren(heading, tools, status, list, noMatch, more);
    apply();
    // the filter bar sticks under the nav while the reviews scroll past, and
    // the nav slides away on the way down (= the menu page's dish search)
    if (window.StickyBar) window.StickyBar.attach(tools, target);
    // screen width / font changes can cut (or uncut) the text
    if ("ResizeObserver" in window) new ResizeObserver(() => updateReadMore(list)).observe(list);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => updateReadMore(list));
  }

  // ===== NOT FOUND =====
  function renderNotFound(config) {
    const target = mount("dish");
    const box = el("div", "rv-empty rv-empty--page");
    const title = el("h1", "rv-empty__title", config.notFoundTitle);
    title.id = "rv-title";
    const link = el("a", "rv-btn", config.notFoundLink);
    link.href = config.backHref;
    box.append(title, el("p", "rv-empty__text", config.notFoundText), link);
    target.replaceChildren(box);
    ["summary", "reviews"].forEach((name) => {
      const section = mount(name)?.closest("section");
      if (section) section.hidden = true;
    });
  }

  // ===== START-UP =====
  async function init() {
    const config = window.REVIEWS_PAGE_CONFIG || {};
    const productId = new URLSearchParams(location.search).get("product");
    const { product, cardProduct, reviews } = await loadReviewsData(productId);

    if (!product) {
      renderNotFound(config);
      return;
    }
    document.title = fill(config.documentTitle, { name: product.name });
    renderHeader(mount("dish"), config, product, cardProduct);
    renderSummary(mount("summary"), config, reviews);
    renderReviews(mount("reviews"), config, reviews);
  }

  // start once the menu (from the database) is ready
  window.Catalog.onReady(init);
})();
