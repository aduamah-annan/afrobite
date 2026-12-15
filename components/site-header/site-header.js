/* ==================================================================
   site-header.js – Config-driven navigation bar
   ------------------------------------------------------------------
   Renders the nav bar from window.SITE_CONFIG.header (data/siteConfig.js)
   into every <header data-site-header data-active="menu"> on the page.

   It produces the SAME markup and BEM classes as the hand-written nav
   in index.html, so styles.css styles it and script.js (initNav) wires
   up the mobile hamburger panel and search box unchanged.

   Load order: data/siteConfig.js, then this file, then script.js (all
   `defer`). This file renders immediately when it runs, which is
   before script.js's DOMContentLoaded set-up.

   Also exposes window.SiteHeader.setCartCount(n) to update the badge.
   ================================================================== */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  // Builds an inline SVG from simple shape descriptions.
  function svg(attrs, children) {
    const node = document.createElementNS(SVG_NS, "svg");
    Object.entries({ "aria-hidden": "true", focusable: "false", ...attrs }).forEach(([k, v]) => node.setAttribute(k, v));
    children.forEach(([tag, childAttrs]) => {
      const child = document.createElementNS(SVG_NS, tag);
      Object.entries(childAttrs).forEach(([k, v]) => child.setAttribute(k, v));
      node.appendChild(child);
    });
    return node;
  }

  const STROKE = { fill: "none", stroke: "currentColor", "stroke-linecap": "round", "stroke-linejoin": "round" };

  const ICONS = {
    star: () => svg({ class: "nav__logo", width: 16, height: 16, viewBox: "0 0 24 24" }, [
      ["path", { fill: "currentColor", d: "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" }],
    ]),
    square: () => svg({ class: "nav__logo", width: 16, height: 16, viewBox: "0 0 16 16" }, [
      ["rect", { width: 16, height: 16, rx: 3, fill: "currentColor" }],
    ]),
    search: () => svg({ class: "nav__search-icon", width: 14, height: 14, viewBox: "0 0 24 24", ...STROKE, "stroke-width": 2 }, [
      ["circle", { cx: 11, cy: 11, r: 7 }], ["path", { d: "m20 20-3.5-3.5" }],
    ]),
    arrow: () => svg({ width: 14, height: 14, viewBox: "0 0 24 24", ...STROKE, "stroke-width": 2.5 }, [
      ["path", { d: "M5 12h14M13 6l6 6-6 6" }],
    ]),
    cart: () => svg({ width: 20, height: 20, viewBox: "0 0 24 24", ...STROKE, "stroke-width": 2 }, [
      ["circle", { cx: 9, cy: 20, r: 1.5 }], ["circle", { cx: 18, cy: 20, r: 1.5 }],
      ["path", { d: "M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.6L21.5 8H6.2" }],
    ]),
    menuOpen: () => svg({ class: "nav__toggle-icon nav__toggle-icon--open", width: 18, height: 18, viewBox: "0 0 24 24", ...STROKE, "stroke-width": 2 }, [
      ["path", { d: "M4 6h16M4 12h16M4 18h16" }],
    ]),
    menuClose: () => svg({ class: "nav__toggle-icon nav__toggle-icon--close", width: 18, height: 18, viewBox: "0 0 24 24", ...STROKE, "stroke-width": 2 }, [
      ["path", { d: "M6 6l12 12M18 6 6 18" }],
    ]),
  };

  const cartLabel = (n) => `Cart, ${n} ${n === 1 ? "item" : "items"}`;

  // Number of dishes in the cart saved by the cart pages (null if none saved).
  // With the catalog on the page, dishes that were removed or sold out don't count
  // (the cart pages drop them too).
  function savedCartCount(key) {
    try {
      let items = JSON.parse(localStorage.getItem(key) || "null");
      if (!Array.isArray(items)) return null;
      const catalog = window.Catalog;
      // (before the menu has loaded every dish would look unknown, so count them all)
      if (catalog && (!catalog.isReady || (catalog.isReady() && catalog.source() !== "none"))) {
        items = items.filter((item) => catalog.toCartItem(item));
      }
      return items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    } catch (err) {
      return null;
    }
  }

  function renderHeader(host, config) {
    const active = host.dataset.active || "";

    const inner = el("div", "container nav__inner");

    // Left: logo
    const brand = el("a", "nav__brand");
    brand.href = config.brand.href;
    brand.appendChild((ICONS[config.brand.icon] || ICONS.square)());
    brand.appendChild(el("span", "nav__brand-name", config.brand.name));
    inner.appendChild(brand);

    // Center (desktop) / dropdown panel (mobile): links + search
    const menu = el("div", "nav__menu");
    menu.id = "nav-menu";
    const list = el("ul", "nav__links");
    config.links.forEach((link) => {
      const li = el("li");
      const a = el("a", "nav__link", link.label);
      a.href = link.href;
      a.dataset.text = link.label; // reserves the bold hover width (styles.css)
      if (link.id === active) a.setAttribute("aria-current", "page");
      li.appendChild(a);
      list.appendChild(li);
    });
    menu.appendChild(list);

    const form = el("form", "nav__search");
    form.setAttribute("role", "search");
    form.action = "#";
    const label = el("label", "visually-hidden", config.search.label);
    label.htmlFor = "site-search";
    const input = el("input", "nav__search-input");
    Object.assign(input, { id: "site-search", type: "search", name: "q", placeholder: config.search.placeholder, autocomplete: "off" });
    const submit = el("button", "nav__search-btn");
    submit.type = "submit";
    submit.setAttribute("aria-label", "Submit search");
    submit.appendChild(ICONS.arrow());
    form.append(label, ICONS.search(), input, submit);
    menu.appendChild(form);
    inner.appendChild(menu);

    // Right: search icon (phones only: opens the full-screen search,
    // components/site-search), cart with badge, hamburger
    const end = el("div", "nav__end");
    const searchToggle = el("button", "nav__search-toggle");
    searchToggle.type = "button";
    searchToggle.setAttribute("aria-label", config.search.openLabel || config.search.label);
    searchToggle.setAttribute("aria-expanded", "false");
    searchToggle.setAttribute("aria-controls", "site-search-dialog");
    searchToggle.appendChild(svg({ width: 20, height: 20, viewBox: "0 0 24 24", ...STROKE, "stroke-width": 2 }, [
      ["circle", { cx: 11, cy: 11, r: 7 }], ["path", { d: "m20 20-3.5-3.5" }],
    ]));
    const cart = el("a", "nav__cart");
    cart.href = config.cart.href;
    const count = savedCartCount(config.cart.storageKey) ?? config.cart.count;
    cart.setAttribute("aria-label", cartLabel(count));
    const badge = el("span", "nav__badge", String(count));
    badge.setAttribute("aria-hidden", "true");
    cart.append(ICONS.cart(), badge);
    const toggle = el("button", "btn btn--icon nav__toggle");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "nav-menu");
    toggle.setAttribute("aria-label", "Menu");
    toggle.append(ICONS.menuOpen(), ICONS.menuClose());
    end.append(searchToggle, cart, toggle);
    inner.appendChild(end);

    host.classList.add("nav");
    host.replaceChildren(inner);
  }

  /** Updates every rendered cart badge (and its screen-reader label). */
  function setCartCount(count) {
    // also copies of the cart outside the nav (e.g. the menu page's sticky search bar)
    document.querySelectorAll("[data-site-header] .nav__cart, .nav__cart[data-cart-mirror]").forEach((cart) => {
      cart.setAttribute("aria-label", cartLabel(count));
      const badge = cart.querySelector(".nav__badge");
      if (badge) badge.textContent = String(count);
    });
  }

  const config = window.SITE_CONFIG && window.SITE_CONFIG.header;
  if (config) document.querySelectorAll("[data-site-header]").forEach((host) => renderHeader(host, config));

  window.SiteHeader = { setCartCount, savedCartCount };
})();
