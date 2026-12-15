/* ==================================================================
   customize-meal.js – "Customize your meal" (cart) page
   ------------------------------------------------------------------
   Classic script (works from file://). Reads:
     window.CUSTOMIZE_PAGE_CONFIG  text, labels, routes  (data/customizePageConfig.js)
     the saved cart (CartStore.loadSaved), else window.MOCK_CART (data/mockCart.js)
     window.Catalog                names, prices, photos, add-ons (components/catalog-store)
   Uses:
     CartStore      components/cart-store  (quantities, add-ons, the instant subtotal estimate)
     CartQuote      components/cart-quote  (server-confirmed subtotal from quote-cart;
                                            "sold out" notice above the cards)
     CartItemCard   components/cart-item   (one card per cart line)
     MeteorShower   components/meteor-shower (decorative, behind the cards)
     ProductCard.formatPrice               (shared Intl price formatting)
     SiteHeader.setCartCount               (header badge)

   To use a real backend, change only loadCart() below.
   ================================================================== */

(function () {
  "use strict";

  const config = window.CUSTOMIZE_PAGE_CONFIG || {};
  const formatPrice = (amount, currency) =>
    window.ProductCard ? window.ProductCard.formatPrice(amount, currency) : `${amount.toFixed(2)} ${currency}`;

  // ===== DATA =====
  // Swap the body for an API call later, e.g.
  //   const res = await fetch("/api/cart"); return res.json();
  // The cart is shared with checkout.html through the browser (see
  // CartStore.loadSaved); the mock is only the starting point.
  // Dev-only test switches (not saved): ?cart=empty, ?cart=edge (adds a line
  // with no add-ons). ?cart=reset puts the mock cart back.
  const cartMode = new URLSearchParams(location.search).get("cart");

  // Cart lines only hold { id, productId, quantity, selectedAddOnIds };
  // CartStore.hydrate fills in names and prices from data/catalog.js.
  async function loadCart() {
    if (cartMode === "reset") window.CartStore.clearSaved();
    if (cartMode === "empty") return [];
    const saved = cartMode === "edge" ? null : window.CartStore.loadSaved();
    if (saved) return saved;
    const lines = (window.MOCK_CART || []).slice();
    if (cartMode === "edge") {
      // a dish with no add-ons, at the maximum quantity
      lines.push({ id: "line-edge", productId: "kelewele", quantity: 20, selectedAddOnIds: [] });
    }
    return window.CartStore.hydrate(lines);
  }

  // ===== HELPERS =====
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  const mount = (name) => document.querySelector(`[data-mount="${name}"]`);

  // A label that changes with the screen size: both versions are in the
  // DOM, CSS shows one (display: none hides the other from screen readers too).
  function responsiveLabel(labels, strong) {
    const tag = strong ? "strong" : "span";
    const frag = document.createDocumentFragment();
    frag.append(
      el(tag, "cm-when-wide", labels.desktop),
      el(tag, "cm-when-narrow", labels.mobile)
    );
    return frag;
  }

  function linkButton(className, labels, href) {
    const a = el("a", `cm-btn ${className}`);
    a.href = href;
    a.appendChild(responsiveLabel(labels));
    return a;
  }

  // ===== RENDER =====
  function renderCheckoutBar(target, store, onCheckout, quotes) {
    const inner = el("div", "cm-container cm-checkout__inner");

    const menuBtn = linkButton("cm-checkout__menu", config.buttons.menu, config.routes.menu);

    const subtotal = el("p", "cm-subtotal");
    const amount = el("span", "cm-subtotal__amount");
    amount.setAttribute("aria-live", "polite");
    amount.setAttribute("aria-atomic", "true");
    subtotal.append(el("span", "cm-subtotal__label", config.subtotalLabel), document.createTextNode(" "), amount);

    const checkout = el("button", "cm-btn cm-checkout__go");
    checkout.type = "button";
    checkout.appendChild(responsiveLabel(config.buttons.checkout));
    checkout.addEventListener("click", onCheckout);

    inner.append(menuBtn, subtotal, checkout);
    target.replaceChildren(inner);

    return {
      update() {
        // the server's subtotal when it has confirmed this exact cart, else the estimate
        const q = quotes && quotes.current();
        const text = q ? formatPrice(q.subtotal, q.currency) : formatPrice(store.subtotal(), store.currency());
        if (amount.textContent !== text) amount.textContent = text; // no repeat announcements
        checkout.hidden = store.count() === 0;
      },
    };
  }

  function renderIntro(target) {
    const title = el("h1", "cm-title", config.title);
    title.id = "customize-title";
    const subtitle = el("p", "cm-subtitle", config.subtitle);

    const instructions = el("div", "cm-instructions");
    (config.instructions || []).forEach((line) => {
      const p = el("p", "cm-instructions__line");
      line.forEach((part) => {
        if (typeof part === "string") p.appendChild(document.createTextNode(part));
        else if (part.button) p.appendChild(responsiveLabel(config.buttons[part.button], true));
        else if (part.strong) p.appendChild(el("strong", null, part.strong));
      });
      instructions.appendChild(p);
    });

    target.replaceChildren(title, subtitle, instructions);
    return {
      // the instructions name the Checkout button, which an empty cart hides
      update(isEmpty) { instructions.hidden = isEmpty; },
    };
  }

  function renderCart(target, store, onDelete) {
    const list = el("ul", "cm-cart__list");
    const cards = new Map(); // lineId -> { card, li }

    function build(item) {
      const card = window.CartItemCard.create(item, {
        labels: {
          qty: config.qtyLabel, add: config.addLabel, remove: config.removeLabel,
          unitPrice: config.unitPriceLabel, delete: config.deleteLabel,
        },
        min: store.min,
        max: store.max,
        formatPrice,
        onIncrement: (id) => store.increment(id),
        onDecrement: (id) => store.decrement(id),
        onAddOn: (id, addOnId, selected) => store.setAddOn(id, addOnId, selected),
        onDelete,
      });
      const li = el("li", "cm-cart__item");
      li.appendChild(card.element);
      cards.set(item.id, { card, li });
      return li;
    }
    store.getItems().forEach((item) => list.appendChild(build(item)));

    const empty = el("div", "cm-empty");
    empty.append(el("p", "cm-empty__message", config.empty.message));
    const back = el("a", "cm-btn cm-empty__btn", config.empty.button);
    back.href = config.routes.menu;
    empty.appendChild(back);

    target.replaceChildren(list, empty);

    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    return {
      // where keyboard focus should go once a card is gone
      focusAfter(lineId) {
        const items = store.getItems();
        const i = items.findIndex((item) => item.id === lineId);
        const next = items[i + 1] || items[i - 1];
        return next ? cards.get(next.id).li.querySelector(".cart-item__delete") : back;
      },
      deleteButton: (lineId) => cards.get(lineId)?.li.querySelector(".cart-item__delete"),

      update(change) {
        const isEmpty = store.getItems().length === 0;
        list.hidden = isEmpty;
        empty.hidden = !isEmpty;
        if (!change) return;

        if (change.removed) {
          const entry = cards.get(change.removed);
          cards.delete(change.removed);
          if (entry && animate && !isEmpty) {
            entry.li.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.98)" }], { duration: 180, easing: "ease-in" })
              .onfinish = () => entry.li.remove();
          } else if (entry) {
            entry.li.remove();
          }
        } else if (change.restored) {
          const items = store.getItems();
          const i = items.findIndex((item) => item.id === change.restored);
          const nextId = items[i + 1] && items[i + 1].id;
          const li = build(items[i]);
          list.insertBefore(li, nextId ? cards.get(nextId).li : null);
          if (animate) li.animate([{ opacity: 0, transform: "scale(0.98)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
        } else if (change.lineId) {
          cards.get(change.lineId)?.card.update(store.getItem(change.lineId));
        }
      },
    };
  }

  // ===== UNDO POP-UP =====
  // One pop-up at a time: a new delete replaces it (the earlier delete then
  // stays deleted). The timer pauses while it's hovered or focused.
  function createUndoToast(announcer) {
    const toast = el("div", "cm-toast");
    const message = el("p", "cm-toast__message");
    const undo = el("button", "cm-toast__undo", config.undo.button);
    undo.type = "button";
    toast.append(message, undo);
    document.body.appendChild(toast);

    let onUndo = null;
    let fallbackFocus = null;
    let timer = 0;
    let remaining = 0;
    let startedAt = 0;
    let hovered = false;

    function startTimer() {
      clearTimeout(timer);
      startedAt = Date.now();
      timer = setTimeout(hide, remaining);
    }
    function pause() {
      if (!timer) return;
      clearTimeout(timer);
      timer = 0;
      remaining = Math.max(1500, remaining - (Date.now() - startedAt));
    }
    function resume() {
      if (!timer && onUndo && !hovered && !toast.contains(document.activeElement)) startTimer();
    }
    function hide() {
      clearTimeout(timer);
      timer = 0;
      onUndo = null;
      const hadFocus = toast.contains(document.activeElement);
      toast.classList.remove("is-visible");
      if (hadFocus && fallbackFocus && fallbackFocus.isConnected) fallbackFocus.focus();
    }

    undo.addEventListener("click", () => {
      const fn = onUndo;
      hide();
      if (fn) fn();
    });
    toast.addEventListener("mouseenter", () => { hovered = true; pause(); });
    toast.addEventListener("mouseleave", () => { hovered = false; resume(); });
    toast.addEventListener("focusin", pause);
    toast.addEventListener("focusout", () => setTimeout(resume, 0));
    toast.addEventListener("keydown", (event) => { if (event.key === "Escape") hide(); });

    return {
      show(text, undoFn, { focus = false, afterFocus = null } = {}) {
        message.textContent = text;
        onUndo = undoFn;
        fallbackFocus = afterFocus;
        toast.classList.add("is-visible");
        if (announcer) announcer.textContent = `${text}. ${config.undo.button} is available.`;
        remaining = config.undo.durationMs;
        if (focus) undo.focus();
        else startTimer();
      },
    };
  }

  // ===== START-UP =====
  async function init() {
    const persist = cartMode !== "empty" && cartMode !== "edge";
    const store = window.CartStore.create(await loadCart(), { ...config.quantity, persist });
    const announcer = mount("announcer");

    function onCheckout() {
      location.href = config.routes.checkout;
    }

    // Server-confirmed prices: the estimate shows at once, the server's
    // numbers replace it ~0.3 s after the last change (components/cart-quote)
    const notice = window.CartQuote ? window.CartQuote.createNotice() : null;
    let bar = null;
    const quotes = window.CartQuote
      ? window.CartQuote.attach(store, {
          onQuote: (quote) => {
            if (bar) bar.update();
            if (notice) notice.update(quote);
          },
        })
      : null;

    bar = mount("checkout") ? renderCheckoutBar(mount("checkout"), store, onCheckout, quotes) : null;
    const intro = mount("intro") ? renderIntro(mount("intro")) : null;
    const toast = createUndoToast(announcer);
    let cart = null;

    // Delete a dish, with an Undo pop-up that puts it back exactly as it was
    function onDelete(lineId) {
      const item = store.getItem(lineId);
      if (!item || !cart) return;
      const deleteBtn = cart.deleteButton(lineId);
      // keyboard users: move focus to Undo (a mouse click also focuses the
      // button, but then the pop-up should still time out on its own)
      const hadFocus = !!deleteBtn && deleteBtn.matches(":focus-visible");
      const afterFocus = cart.focusAfter(lineId);
      const removed = store.remove(lineId);
      toast.show(config.undo.message.replace("{name}", item.name), () => {
        store.restore(removed);
        const btn = cart.deleteButton(lineId);
        if (btn && hadFocus) btn.focus();
      }, { focus: hadFocus, afterFocus });
    }

    cart = mount("cart") ? renderCart(mount("cart"), store, onDelete) : null;
    if (notice && mount("cart")) mount("cart").prepend(notice.element);

    function refresh(change) {
      if (bar) bar.update();
      if (cart) cart.update(change);
      if (intro) intro.update(store.count() === 0);
      if (window.SiteHeader) window.SiteHeader.setCartCount(store.count());
    }
    store.subscribe((_, change) => refresh(change));
    refresh();
    initAutoHideNav(mount("checkout"));

    // Meteors behind the heading and cards (same effect as the menu page).
    // They launch below the sticky nav + checkout bar.
    const section = document.querySelector(".cm-section");
    if (config.meteors && section && window.MeteorShower) {
      const bar = mount("checkout");
      window.MeteorShower.attach(section, {
        headerClearance: () => (bar ? bar.getBoundingClientRect().bottom : 70),
      });
    }
  }

  // ===== NAV AUTO-HIDE (this page only) =====
  // Scrolling down slides the nav away and the checkout bar moves up to the
  // very top; scrolling up brings the nav back. The bar never leaves the
  // screen. Styles: .nav--autohide (styles.css), .nav-hidden (customize-meal.css).
  function initAutoHideNav(bar) {
    const nav = document.querySelector("[data-site-header]");
    if (!nav || !bar) return;
    nav.classList.add("nav--autohide");
    const toggle = nav.querySelector(".nav__toggle");
    const THRESHOLD = 6; // px of scrolling before it reacts (ignores jitter)
    let lastY = window.scrollY;
    let hidden = false;
    let frame = 0;

    function setHidden(next) {
      if (next === hidden) return;
      hidden = next;
      nav.classList.toggle("is-hidden", next);
      document.body.classList.toggle("nav-hidden", next);
    }

    function check() {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const menuOpen = toggle && toggle.getAttribute("aria-expanded") === "true";
      const navHeight = nav.querySelector(".nav__inner")?.offsetHeight || 47;
      bar.classList.toggle("is-stuck", y > 0);
      if (menuOpen || y <= navHeight) {
        setHidden(false);
        lastY = y;
      } else if (y - lastY > THRESHOLD) {
        setHidden(true);
        lastY = y;
      } else if (lastY - y > THRESHOLD) {
        setHidden(false);
        lastY = y;
      }
    }

    window.addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(check); }, { passive: true });
    // keyboard users tabbing into the nav always see it
    nav.addEventListener("focusin", () => { setHidden(false); lastY = window.scrollY; });
    check();
  }

  // start once the page AND the menu (from the database) are ready
  window.Catalog.onReady(init);
})();
