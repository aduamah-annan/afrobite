/* ==================================================================
   site-search.js – Site-wide dish search with suggestions
   ------------------------------------------------------------------
   Works with the nav rendered by components/site-header/site-header.js,
   on every page.

   Desktop / tablet (above 768px):
     the nav's search box gets a suggestions dropdown under it.
   Phones (768px and below):
     the search icon in the nav bar opens a full-screen search: the
     search box at the top, suggestions underneath.

   Suggestions (all from window.Catalog, data/catalog.js):
     - empty box: "Popular searches" (SITE_CONFIG.header.search.popular)
                  + the most popular dishes
     - typing:    matching dishes (name, category, tags, ingredients),
                  then matching categories / tags as quick searches
   A dish opens its row on the menu page (menu.html#guide-<id>).
   A search ("Enter" or a quick search) opens the menu page's dish search
   (menu.html?q=<words>). On the menu page itself both happen in place
   (window.MenuGuide, set by scripts/pages/menu-page.js).

   All wording is in data/siteConfig.js (header.search).
   Load after site-header.js (both `defer`).
   ================================================================== */

(function () {
  "use strict";

  const PHONE_QUERY = window.matchMedia("(max-width: 768px)");
  const SVG_NS = "http://www.w3.org/2000/svg";

  const DEFAULTS = {
    label: "Search",
    placeholder: "Search here...",
    overlayPlaceholder: "Search dishes",
    openLabel: "Search",
    closeLabel: "Close search",
    popularTitle: "Popular searches",
    popular: [],
    dishesTitle: "Popular dishes",
    matchesTitle: "Dishes",
    termsTitle: "Search for",
    searchFor: "Search for “{query}”",
    noMatch: "No dishes match “{query}”. Try a popular search:",
    maxDishes: 5,
    maxTerms: 4,
    resultsHref: "menu.html?q={query}",
    dishHref: "menu.html#guide-{id}",
  };

  const config = Object.assign({}, DEFAULTS, (window.SITE_CONFIG && window.SITE_CONFIG.header && window.SITE_CONFIG.header.search) || {});

  // ---------- helpers ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(paths, size, strokeWidth) {
    const node = document.createElementNS(SVG_NS, "svg");
    const attrs = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
      "stroke-width": strokeWidth, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" };
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    paths.forEach(([tag, a]) => {
      const child = document.createElementNS(SVG_NS, tag);
      Object.entries(a).forEach(([k, v]) => child.setAttribute(k, v));
      node.appendChild(child);
    });
    return node;
  }
  const searchIcon = (size, cls) => {
    const s = icon([["circle", { cx: 11, cy: 11, r: 7 }], ["path", { d: "m20 20-3.5-3.5" }]], size, 2);
    if (cls) s.setAttribute("class", cls);
    return s;
  };
  const arrowIcon = () => icon([["path", { d: "M5 12h14M13 6l6 6-6 6" }]], 14, 2.5);
  const closeIcon = () => icon([["path", { d: "M6 6l12 12M18 6 6 18" }]], 20, 2.5);

  const fill = (template, values) => String(template || "").replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m));
  // lower case, no accents ("Attiéké" -> "attieke")
  const normalize = (text) => String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const words = (text) => normalize(text).split(/[^a-z0-9]+/).filter(Boolean);

  const resultsHref = (query) => fill(config.resultsHref, { query: encodeURIComponent(query) });
  const dishHref = (id) => fill(config.dishHref, { id: encodeURIComponent(id) });

  // ---------- the dishes, ready to search ----------
  let index = null;
  function dishes() {
    if (index) return index;
    const catalog = window.Catalog;
    if (catalog && catalog.isReady && !catalog.isReady()) return []; // menu still loading: try again later
    const products = catalog ? catalog.products() : [];
    index = products.filter((p) => p.isAvailable !== false).map((p) => {
      const card = catalog.toCardProduct(p);
      const terms = [p.category, ...(p.tags || []), ...(p.ingredients || [])].filter(Boolean);
      return {
        id: p.id,
        name: p.name,
        category: p.category || "",
        price: catalog.formatCents ? catalog.formatCents(p.price) : "",
        imageUrl: card.imageUrl,
        nameWords: words(p.name),
        terms: terms.map(normalize),
        termWords: words(terms.join(" ")),
        textWords: words([p.shortDescription, p.description, ...(p.longDescription || [])].join(" ")), // same text the menu page searches
      };
    });
    return index;
  }

  // 0 = no match; every typed word must start a word somewhere
  // (so "ri" finds "Rice", not "gRIlled")
  function score(dish, typed) {
    let total = 0;
    const starts = (list, word) => list.some((w) => w.startsWith(word));
    for (const word of typed) {
      let s = 0;
      if (starts(dish.nameWords, word)) s = 3;
      else if (starts(dish.termWords, word)) s = 2;
      else if (starts(dish.textWords, word)) s = 1;
      if (!s) return 0;
      total += s;
    }
    return total;
  }

  // what to show for a query: { dishes, terms }
  function suggest(query) {
    const typed = words(query);
    const all = dishes();
    if (!typed.length) return { dishes: all.slice(0, config.maxDishes), terms: [] };
    const matches = all
      .map((dish, i) => ({ dish, i, s: score(dish, typed) }))
      .filter((m) => m.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((m) => m.dish)
      .slice(0, config.maxDishes);
    // categories / tags / ingredients starting with the last word typed
    const last = typed[typed.length - 1];
    const seen = new Set();
    const terms = [];
    all.forEach((dish) => dish.terms.forEach((term) => {
      if (term.startsWith(last) && term !== normalize(query).trim() && !seen.has(term)) { seen.add(term); terms.push(term); }
    }));
    return { dishes: matches, terms: terms.slice(0, config.maxTerms) };
  }

  // ---------- going somewhere ----------
  function runSearch(query) {
    const q = query.trim();
    if (!q) return;
    if (window.MenuGuide && window.MenuGuide.search) window.MenuGuide.search(q);
    else window.location.href = resultsHref(q);
  }

  function openDish(id, event) {
    if (window.MenuGuide && window.MenuGuide.jumpTo) {
      if (event) event.preventDefault();
      window.MenuGuide.jumpTo(id);
    }
  }

  // ---------- the suggestions list (used by the dropdown and the overlay) ----------
  // Fills `panel` for `query`; `done` is called after a choice (to close).
  function renderSuggestions(panel, query, done) {
    const q = query.trim();
    const { dishes: found, terms } = suggest(q);
    panel.replaceChildren();

    const group = (title) => {
      const section = el("div", "site-search__group");
      section.appendChild(el("p", "site-search__title", title));
      panel.appendChild(section);
      return section;
    };

    const chipRow = (section, values) => {
      const row = el("ul", "site-search__chips");
      values.forEach((value) => {
        const li = el("li");
        const link = el("a", "site-search__chip site-search__option", value);
        link.href = resultsHref(value);
        link.addEventListener("click", (event) => {
          event.preventDefault();
          done();
          runSearch(value);
        });
        li.appendChild(link);
        row.appendChild(li);
      });
      section.appendChild(row);
    };

    if (q) {
      // first line: search for exactly what was typed
      const all = el("a", "site-search__row site-search__option site-search__row--query");
      all.href = resultsHref(q);
      all.append(searchIcon(16, "site-search__row-icon"), el("span", "site-search__row-name", fill(config.searchFor, { query: q })));
      all.addEventListener("click", (event) => { event.preventDefault(); done(); runSearch(q); });
      panel.appendChild(all);
    }

    if (q && !found.length) {
      panel.appendChild(el("p", "site-search__empty", fill(config.noMatch, { query: q })));
    }

    if (found.length) {
      const section = group(q ? config.matchesTitle : config.dishesTitle);
      const list = el("ul", "site-search__list");
      found.forEach((dish) => {
        const li = el("li");
        const link = el("a", "site-search__row site-search__option");
        link.href = dishHref(dish.id);
        const thumb = el("span", "site-search__thumb");
        if (dish.imageUrl) {
          const img = el("img");
          img.src = dish.imageUrl;
          img.alt = "";
          img.loading = "lazy";
          img.addEventListener("error", () => img.remove());
          thumb.appendChild(img);
        }
        const textWrap = el("span", "site-search__row-text");
        textWrap.append(el("span", "site-search__row-name", dish.name), el("span", "site-search__row-meta", capitalize(dish.category)));
        link.append(thumb, textWrap, el("span", "site-search__row-price", dish.price));
        link.addEventListener("click", (event) => { done(); openDish(dish.id, event); });
        li.appendChild(link);
        list.appendChild(li);
      });
      section.appendChild(list);
    }

    if (terms.length) chipRow(group(config.termsTitle), terms.map(capitalize));
    if ((!q || !found.length) && config.popular.length) chipRow(group(config.popularTitle), config.popular);
  }

  // Up / down arrows move between the suggestions; Escape goes back to the box.
  function arrowKeys(input, panel) {
    const options = () => [...panel.querySelectorAll(".site-search__option")];
    const move = (from, step) => {
      const list = options();
      if (!list.length) return;
      const at = list.indexOf(from);
      const next = at === -1 ? (step > 0 ? 0 : list.length - 1) : at + step;
      if (next < 0) { input.focus(); return; }
      list[Math.min(next, list.length - 1)].focus();
    };
    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") { event.preventDefault(); move(null, 1); }
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") { event.preventDefault(); move(document.activeElement, 1); }
      else if (event.key === "ArrowUp") { event.preventDefault(); move(document.activeElement, -1); }
    });
  }

  // ---------- desktop / tablet: dropdown under the nav's search box ----------
  function initDropdown(nav) {
    const form = nav.querySelector(".nav__search");
    const input = form && form.querySelector(".nav__search-input");
    const inner = nav.querySelector(".nav__inner");
    if (!form || !input || !inner) return;

    const panel = el("div", "site-search__dropdown");
    panel.id = "site-search-suggestions";
    panel.hidden = true;
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", config.popularTitle);
    inner.appendChild(panel);
    input.setAttribute("aria-controls", panel.id);
    input.setAttribute("aria-expanded", "false");

    const place = () => {
      // right edge and width follow the search box (it grows while typing)
      const box = form.getBoundingClientRect();
      const host = inner.getBoundingClientRect();
      panel.style.right = `${Math.max(0, host.right - box.right)}px`;
      panel.style.setProperty("--site-search-box-w", `${box.width}px`);
    };
    const show = () => {
      if (PHONE_QUERY.matches) return;
      renderSuggestions(panel, input.value, hide);
      place();
      panel.hidden = false;
      input.setAttribute("aria-expanded", "true");
    };
    function hide() {
      panel.hidden = true;
      input.setAttribute("aria-expanded", "false");
    }

    input.addEventListener("focus", show);
    input.addEventListener("input", () => requestAnimationFrame(show)); // after the box has grown
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!input.value.trim()) return;
      hide();
      input.blur();
      runSearch(input.value);
    });
    // close when focus or a click leaves the box and the list
    const inside = (node) => node && (form.contains(node) || panel.contains(node));
    document.addEventListener("pointerdown", (event) => { if (!inside(event.target)) hide(); });
    nav.addEventListener("focusout", (event) => { if (!inside(event.relatedTarget)) hide(); });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !panel.hidden) { hide(); input.focus(); }
    });
    window.addEventListener("resize", () => { if (!panel.hidden) place(); });
    PHONE_QUERY.addEventListener("change", (e) => { if (e.matches) hide(); });
    arrowKeys(input, panel);
  }

  // ---------- phones: full-screen search ----------
  function initOverlay(nav) {
    const opener = nav.querySelector(".nav__search-toggle");
    if (!opener) return;

    const overlay = el("div", "site-search");
    overlay.id = "site-search-dialog";
    overlay.hidden = true;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", config.label);

    const bar = el("div", "site-search__bar");
    const form = el("form", "nav__search site-search__form");
    form.setAttribute("role", "search");
    form.action = "#";
    const label = el("label", "visually-hidden", config.label);
    label.htmlFor = "site-search-input";
    const input = el("input", "nav__search-input");
    Object.assign(input, { id: "site-search-input", type: "search", name: "q", placeholder: config.overlayPlaceholder, autocomplete: "off", enterKeyHint: "search" });
    const submit = el("button", "nav__search-btn");
    submit.type = "submit";
    submit.setAttribute("aria-label", "Submit search");
    submit.appendChild(arrowIcon());
    form.append(label, searchIcon(14, "nav__search-icon"), input, submit);

    const close = el("button", "site-search__close");
    close.type = "button";
    close.setAttribute("aria-label", config.closeLabel);
    close.appendChild(closeIcon());
    bar.append(form, close);

    const panel = el("div", "site-search__panel");
    overlay.append(bar, panel);
    document.body.appendChild(overlay);

    const isOpen = () => !overlay.hidden;
    function open() {
      // the hamburger menu closes first (only one panel at a time)
      const toggle = nav.querySelector(".nav__toggle");
      if (toggle && toggle.getAttribute("aria-expanded") === "true") toggle.click();
      renderSuggestions(panel, input.value, shut);
      overlay.hidden = false;
      document.documentElement.classList.add("is-search-open");
      opener.setAttribute("aria-expanded", "true");
      input.focus(); // inside the tap, so phones open the keyboard
    }
    function shut(returnFocus) {
      if (!isOpen()) return;
      overlay.hidden = true;
      document.documentElement.classList.remove("is-search-open");
      opener.setAttribute("aria-expanded", "false");
      if (returnFocus) opener.focus();
    }

    opener.addEventListener("click", () => (isOpen() ? shut(true) : open()));
    close.addEventListener("click", () => shut(true));
    input.addEventListener("input", () => renderSuggestions(panel, input.value, shut));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!input.value.trim()) return;
      input.blur();
      shut();
      runSearch(input.value);
    });
    overlay.addEventListener("keydown", (event) => {
      if (event.key === "Escape") { event.preventDefault(); shut(true); return; }
      if (event.key !== "Tab") return;
      // keep Tab inside the search while it is open
      const focusables = [...overlay.querySelectorAll("input, button, a[href]")].filter((n) => n.offsetParent !== null);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    // close the keyboard when the list is scrolled, so more of it shows
    panel.addEventListener("touchmove", () => { if (document.activeElement === input) input.blur(); }, { passive: true });
    PHONE_QUERY.addEventListener("change", (e) => { if (!e.matches) shut(); });
    arrowKeys(input, panel);
  }

  // also used by the menu page (scripts/pages/menu-page.js: best match for a search)
  window.SiteSearch = { renderSuggestions, arrowKeys, suggest };

  const nav = document.querySelector("[data-site-header]");
  if (nav) {
    initDropdown(nav);
    initOverlay(nav);
  }
})();
