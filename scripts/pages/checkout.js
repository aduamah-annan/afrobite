/* ==================================================================
   checkout.js – Checkout (cart review) page
   ------------------------------------------------------------------
   Classic script (works from file://). Reads:
     window.CHECKOUT_PAGE_CONFIG  text, labels, shipping, routes (data/checkoutPageConfig.js)
     the SAME cart as customize-meal.html: CartStore.loadSaved(), falling
       back to window.MOCK_CART (data/mockCart.js) the first time; names,
       prices and photos come from data/catalog.js (via CartStore.hydrate)
   Uses:
     CartStore                   components/cart-store (quantities, removal, totals; saves itself)
     CartItemCard.createQtyStepper  components/cart-item ("−" | n | "+" pill)
     ProductCard.formatPrice     shared Intl price formatting
     SiteHeader.setCartCount     header badge
     CartQuote                   components/cart-quote (server-confirmed numbers from quote-cart)

   Every number is first ESTIMATED from the cart, then replaced by the
   server's (quote-cart) once it has checked this exact cart. A dish the
   server can't sell shows "Unavailable" and a notice above the table.
   The estimate:
     line subtotal = (unitPrice + selected add-ons) × quantity
     items         = total quantity (title, "Items" row and header badge)
     sub total     = sum of line subtotals; total = sub total + shipping

   To use a real backend, change only loadCart() below (and save changes
   from store.subscribe, e.g. PATCH /api/cart/:id).
   ================================================================== */

(function () {
  "use strict";

  const config = window.CHECKOUT_PAGE_CONFIG || {};
  const SVG_NS = "http://www.w3.org/2000/svg";
  const PLACEHOLDER = "assets/images/placeholder-dish.svg";
  const formatPrice = (amount, currency) =>
    window.ProductCard ? window.ProductCard.formatPrice(amount, currency) : `${amount.toFixed(2)} ${currency}`;

  // ===== DATA =====
  // Dev-only test switches: ?cart=empty, ?cart=long (adds the dish with the
  // long name and no photo). ?cart=reset puts the mock cart back.
  const cartMode = new URLSearchParams(location.search).get("cart");

  async function loadCart() {
    if (cartMode === "reset") window.CartStore.clearSaved();
    if (cartMode === "empty") return [];
    const items = (window.CartStore.loadSaved() || window.CartStore.hydrate(window.MOCK_CART || [])).slice();
    if (cartMode === "long" && !items.some((item) => item.id === "line-long")) {
      const line = window.CartStore.hydrate([{ id: "line-long", productId: "waakye-special", quantity: 2, selectedAddOnIds: [] }])[0];
      if (line) items.push(line);
    }
    return items;
  }

  // ===== HELPERS =====
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  const mount = (name) => document.querySelector(`[data-mount="${name}"]`);

  function closeIcon() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.4");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M3.5 3.5l9 9M12.5 3.5l-9 9");
    svg.appendChild(path);
    return svg;
  }

  // ===== TOP BAND =====
  function renderBand(target) {
    const line = el("p", "co-band__line");
    const here = el("a", "co-btn co-band__here", config.band.button);
    here.href = config.routes.menu;
    line.append(
      document.createTextNode(`${config.band.before} `),
      here,
      document.createTextNode(` ${config.band.after} `),
      el("strong", null, config.band.strong)
    );

    const title = el("h1", "co-band__title");
    title.id = "checkout-title";
    const count = el("span", "co-band__count");
    count.setAttribute("aria-live", "polite");
    title.append(document.createTextNode(`${config.title} `), count);

    target.replaceChildren(line, title);
    return { update: (n) => { count.textContent = `(${n})`; } };
  }

  // ===== ADD-ON CHIPS =====
  // One pill per chosen add-on: "Shito | +$1.50". After `visible` chips a
  // "+N more" pill shows the rest (and becomes "Show less").
  function renderAddOns(item, chosen) {
    const A = config.addOns || {};
    const visible = Math.max(1, Number(A.visible) || 3);
    const list = el("ul", "co-addons");
    list.setAttribute("aria-label", `${A.listLabel || "Add-ons for"} ${item.name}`);

    chosen.forEach((addOn, i) => {
      const chip = el("li", "co-addon");
      chip.title = addOn.name;
      chip.append(
        el("span", "co-addon__name", addOn.name),
        el("span", "co-addon__price", `+${formatPrice(addOn.price, item.currency)}`)
      );
      if (i >= visible) chip.hidden = true;
      list.appendChild(chip);
    });

    const hidden = chosen.length - visible;
    if (hidden <= 0) return list;

    const id = `co-addons-${item.id}`;
    list.id = id;
    const moreText = (A.more || "+{n} more").replace("{n}", hidden);
    const toggle = el("button", "co-addons__more", moreText);
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", id);
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? (A.less || "Show less") : moreText;
      list.querySelectorAll(".co-addon").forEach((chip, i) => { if (i >= visible) chip.hidden = !open; });
    });
    const more = el("li", "co-addons__toggle");
    more.appendChild(toggle);
    list.appendChild(more);
    return list;
  }

  // "+ $7.00 add-ons" (per dish) under the dish price; null when none chosen.
  function addOnNote(item, chosen) {
    if (!chosen.length) return null;
    const cents = chosen.reduce((sum, a) => sum + Math.round((Number(a.price) || 0) * 100), 0);
    const note = (config.addOns && config.addOns.priceNote) || "add-ons";
    return el("span", "co-price__extra", `+ ${formatPrice(cents / 100, item.currency)} ${note}`);
  }

  // ===== CART TABLE =====
  function renderTable(target, store, onRemove) {
    const C = config.columns;
    const table = el("div", "co-table");
    table.setAttribute("role", "table");
    table.setAttribute("aria-labelledby", "checkout-title");

    const head = el("div", "co-table__head");
    head.setAttribute("role", "row");
    const removeHead = el("span", "co-table__th co-table__th--remove");
    removeHead.append(el("span", "visually-hidden", C.remove));
    head.append(removeHead);
    [C.product, C.price, C.qty, C.subtotal].forEach((label) => head.append(el("span", "co-table__th", label)));
    head.querySelectorAll("span.co-table__th").forEach((th) => th.setAttribute("role", "columnheader"));
    table.appendChild(head);

    const rows = new Map(); // lineId -> { row, stepper, total, remove }

    function cell(className) {
      const node = el("div", `co-cell ${className}`);
      node.setAttribute("role", "cell");
      return node;
    }

    store.getItems().forEach((item) => {
      const row = el("div", "co-row");
      row.setAttribute("role", "row");
      row.dataset.lineId = item.id;

      // remove ×
      const removeCell = cell("co-cell--remove");
      const remove = el("button", "co-remove");
      remove.type = "button";
      remove.setAttribute("aria-label", `${config.removeLabel} ${item.name}`);
      remove.appendChild(closeIcon());
      remove.addEventListener("click", () => onRemove(item.id));
      removeCell.appendChild(remove);

      // thumbnail + name (+ chosen add-ons, which the subtotal includes)
      const product = cell("co-cell--product");
      const thumb = el("div", "co-thumb");
      const img = el("img", "co-thumb__img");
      img.alt = item.imageAlt || item.name;
      img.width = 120;
      img.height = 120;
      img.decoding = "async";
      img.addEventListener("error", () => {
        if (img.dataset.fallback) return;
        img.dataset.fallback = "true";
        img.src = PLACEHOLDER;
      });
      img.src = item.imageUrl || PLACEHOLDER;
      thumb.appendChild(img);
      const text = el("div", "co-product");
      const name = el("p", "co-product__name", item.name);
      name.title = item.name;
      text.appendChild(name);
      const chosen = (item.addOns || []).filter((a) => a.selected);
      if (chosen.length) text.appendChild(renderAddOns(item, chosen));
      // phones: the unit price sits under the name (the Price column is hidden)
      const mprice = el("p", "co-product__mprice", formatPrice(item.unitPrice, item.currency));
      const extra = addOnNote(item, chosen);
      if (extra) mprice.append(" ", extra);
      text.appendChild(mprice);
      product.append(thumb, text);

      const price = cell("co-cell--price");
      price.append(el("span", "co-price__dish", formatPrice(item.unitPrice, item.currency)));
      const priceExtra = addOnNote(item, chosen);
      if (priceExtra) price.append(priceExtra);

      const qty = cell("co-cell--qty");
      const stepper = window.CartItemCard.createQtyStepper(item, {
        label: config.columns.qty, min: store.min, max: store.max,
        onIncrement: (id) => store.increment(id),
        onDecrement: (id) => store.decrement(id),
      });
      qty.append(el("span", "co-mlabel", config.mobileQtyLabel), stepper.element);

      const sub = cell("co-cell--subtotal");
      const total = el("span", "co-line-total");
      sub.append(el("span", "co-mlabel", config.mobileSubtotalLabel), total);

      row.append(removeCell, product, price, qty, sub);
      table.appendChild(row);
      rows.set(item.id, { row, stepper, total, remove });
    });

    target.replaceChildren(table);

    // q: the server's numbers for this exact cart, or null (use the estimate)
    function update(q) {
      store.getItems().forEach((item) => {
        const r = rows.get(item.id);
        if (!r) return;
        r.stepper.update(item.quantity);
        const line = q && q.lines.get(item.id);
        const unavailable = !!line && !line.available;
        const text = unavailable
          ? config.unavailableLabel
          : line ? formatPrice(line.lineTotal, q.currency) : formatPrice(store.lineTotal(item), item.currency);
        if (r.total.textContent !== text) r.total.textContent = text;
        r.row.classList.toggle("is-unavailable", unavailable);
      });
    }

    return {
      update,
      // focus target after removing a line: the next row, else the previous
      neighbourButton(lineId) {
        const items = store.getItems();
        const i = items.findIndex((item) => item.id === lineId);
        const next = items[i + 1] || items[i - 1];
        return next ? rows.get(next.id).remove : null;
      },
      removeRow(lineId) {
        const r = rows.get(lineId);
        if (r) r.row.remove();
        rows.delete(lineId);
      },
    };
  }

  // ===== ORDER SUMMARY =====
  function renderSummary(target, onCheckout) {
    const S = config.summary;
    const title = el("h2", "co-summary__title", S.title);
    title.id = "co-summary-title";
    target.setAttribute("aria-labelledby", title.id);

    function row(list, label) {
      const dt = el("dt", "co-summary__label", label);
      const dd = el("dd", "co-summary__value");
      list.append(dt, dd);
      return dd;
    }
    const list = el("dl", "co-summary__list");
    const items = row(list, S.items);
    const subtotal = row(list, S.subtotal);
    const shipping = row(list, S.shipping);
    const totalList = el("dl", "co-summary__list co-summary__list--total");
    const total = row(totalList, S.total);
    [items, subtotal, total].forEach((dd) => dd.setAttribute("aria-live", "polite"));

    const button = el("button", "co-btn co-btn--block co-summary__checkout", S.button);
    button.type = "button";
    button.addEventListener("click", onCheckout);

    target.replaceChildren(title, el("hr", "co-rule"), list, el("hr", "co-rule"), totalList, button);
    return {
      button,
      update(t) {
        // only touch what changed, so screen readers don't hear it twice
        const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
        set(items, String(t.count));
        set(subtotal, t.subtotal);
        set(shipping, t.shipping);
        set(total, t.total);
      },
    };
  }

  // ===== MOBILE STICKY BAR =====
  // Phones only: "Total" + Checkout at the bottom of the screen, hidden while
  // the summary's own Checkout button is on screen.
  function renderMobileBar(target, summaryButton, onCheckout) {
    const label = el("p", "co-mbar__total");
    const amount = el("strong", "co-mbar__amount");
    label.append(document.createTextNode(`${config.mobileTotalLabel} `), amount);
    const button = el("button", "co-btn co-mbar__checkout", config.summary.button);
    button.type = "button";
    button.addEventListener("click", onCheckout);
    target.replaceChildren(label, button);

    const phone = window.matchMedia("(max-width: 767px)");
    let summaryVisible = false;
    let empty = false;
    function sync() {
      const show = phone.matches && !empty && !summaryVisible;
      target.classList.toggle("is-visible", show);
      document.body.classList.toggle("has-co-mbar", phone.matches && !empty);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        summaryVisible = entries[entries.length - 1].isIntersecting;
        sync();
      }).observe(summaryButton);
    }
    phone.addEventListener("change", sync);

    return {
      update(totalText, isEmpty) {
        if (amount.textContent !== totalText) amount.textContent = totalText;
        empty = isEmpty;
        sync();
      },
    };
  }

  // ===== START-UP =====
  async function init() {
    const persist = cartMode !== "empty" && cartMode !== "long";
    const store = window.CartStore.create(await loadCart(), { ...config.quantity, persist });

    // next step: pickup contact details (pickup-contact.html)
    function onCheckout() {
      location.href = config.routes.placeOrder;
    }

    const band = renderBand(mount("band"));
    let table = null;

    const back = document.querySelector(".co-empty__btn");
    function onRemove(lineId) {
      const focusNext = table.neighbourButton(lineId);
      const hadFocus = document.activeElement && document.activeElement.closest(`[data-line-id="${lineId}"]`);
      store.remove(lineId);
      if (hadFocus) (focusNext || back).focus();
    }

    table = renderTable(mount("table"), store, onRemove);
    // "sold out" notice above the table (filled by the server's answers)
    const notice = window.CartQuote ? window.CartQuote.createNotice() : null;
    if (notice) mount("table").prepend(notice.element);
    const summary = renderSummary(mount("summary"), onCheckout);
    const mbar = renderMobileBar(mount("mobile-bar"), summary.button, onCheckout);

    const emptyBox = document.querySelector(".co-empty");
    const layout = document.querySelector(".co-layout");
    emptyBox.querySelector(".co-empty__message").textContent = config.empty.message;
    back.textContent = config.empty.button;
    back.href = config.routes.menu;

    // Server-confirmed numbers (components/cart-quote): null until the
    // server has checked the cart as it is now; the estimate shows meanwhile.
    let quotes = null;

    // All the money on the page: the server's when available, else the estimate
    function showNumbers() {
      const q = quotes && quotes.current();
      const isEmpty = store.getItems().length === 0;
      let totals;
      if (q) {
        totals = {
          count: q.itemCount,
          subtotal: formatPrice(q.subtotal, q.currency),
          shipping: formatPrice(q.shipping, q.currency),
          total: formatPrice(q.total, q.currency),
        };
      } else {
        const currency = store.currency();
        const subtotal = store.subtotal();
        const shipping = Number(config.shipping) || 0;
        totals = {
          count: store.count(),
          subtotal: formatPrice(subtotal, currency),
          shipping: formatPrice(shipping, currency),
          total: formatPrice(isEmpty ? 0 : subtotal + shipping, currency),
        };
      }
      table.update(q);
      summary.update(totals);
      mbar.update(totals.total, isEmpty);
    }

    function refresh(change) {
      if (change && change.removed) table.removeRow(change.removed);
      const count = store.count();
      const isEmpty = store.getItems().length === 0;
      band.update(count);
      showNumbers();
      layout.hidden = isEmpty;
      emptyBox.hidden = !isEmpty;
      if (window.SiteHeader) window.SiteHeader.setCartCount(count);
    }
    store.subscribe((_, change) => refresh(change));
    if (window.CartQuote) {
      quotes = window.CartQuote.attach(store, {
        onQuote: (quote) => {
          showNumbers();
          if (notice) notice.update(quote);
        },
      });
    }
    refresh();
  }

  // start once the page AND the menu (from the database) are ready
  window.Catalog.onReady(init);
})();
