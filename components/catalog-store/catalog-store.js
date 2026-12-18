/* ==================================================================
   catalog-store.js – The ONE place pages read product data from
   ------------------------------------------------------------------
   Classic script (works from file://). Exposes window.Catalog.

   WHERE THE MENU COMES FROM: the Supabase database (products, addons,
   product_addons, reviews), which admins edit on admin.html. It is read
   with the PUBLIC key from data/apiConfig.js (the database rules only let
   that key read the menu) and turned into the same shape as
   data/catalog.js, so nothing else on the site had to change.
     - Saved in the browser for 60 s, so moving between pages is instant;
       an admin's change shows on the site within a minute.
     - Database unreachable: the last saved copy is used, else the menu is
       empty (pages show their empty states) and carts are NOT overwritten.
     - window.CATALOG already on the page (data/catalog.js loaded by hand,
       e.g. for offline testing): used as it is, no database.

   PAGES WAIT FOR IT: start page code with
     Catalog.onReady(init)   // after the page has loaded AND the menu is here
     Catalog.isReady()       // true once the menu (or its fallback) is in
     Catalog.source()        // "live" | "cache" | "file" | "none" | "loading"

   Load order: data/apiConfig.js, then this file, then the page scripts.

     Catalog.currency()                 -> "USD"
     Catalog.products()                 -> available + sold-out dishes, by sortOrder
     Catalog.getProduct(id)             -> Product | null
     Catalog.getAddOns(product)         -> the dish's add-ons (available ones), in its order
     Catalog.getReviews(productId)      -> reviews, newest first
     Catalog.getRating(productId)       -> { average, count } (average 0 when no reviews)
     Catalog.toAmount(cents)            -> 1499 -> 14.99 (for display / ProductCard)
     Catalog.formatCents(cents)         -> "$14.99"
     Catalog.relativeDate("2026-11-27") -> "2 weeks ago"
     Catalog.toCardProduct(product)     -> the shape ProductCard.create() expects
     Catalog.toCartItem(line)           -> full cart line for the cart pages, or null
     Catalog.toSavedLine(item)          -> { id, productId, quantity, selectedAddOnIds }

   PRICES: the catalog stores whole cents. Money is added up in cents
   (see components/cart-store) and only turned into dollars for display.

   GOING LIVE: replace data()'s body with data fetched once from your API
   (same shape as data/catalog.js), e.g. at start-up:
     window.CATALOG = await (await fetch("/api/catalog")).json();
   Nothing else changes.
   ================================================================== */

(function () {
  "use strict";

  const EMPTY = { currency: "USD", products: [], addOns: [], reviews: [] };
  const data = () => window.CATALOG || EMPTY;

  // ===== LOADING THE MENU FROM THE DATABASE =====
  const CACHE_KEY = "aa-afrobite-menu";
  const FRESH_MS = 60 * 1000;
  let source = window.CATALOG ? "file" : "loading";

  const text = (v) => (v == null ? "" : String(v));
  const list = (v) => (Array.isArray(v) ? v.map(String) : []);
  // Photos are stored as a file name ("product_akara_01.jpg") or a full address;
  // data/apiConfig.js turns a file name into its path in the images folder.
  const imageSrc = (url) => {
    const cfg = window.API_CONFIG;
    if (cfg && typeof cfg.imageSrc === "function") return cfg.imageSrc(url);
    const v = text(url).trim();
    return !v || /[/:\\]/.test(v) ? v : `assets/images/${v}`;
  };
  const photoOf = (p, fallbackAlt) =>
    p && typeof p === "object" && p.url ? { url: imageSrc(p.url), alt: text(p.alt) || fallbackAlt } : null;

  // Database rows -> the data/catalog.js shape (optional fields left out, never null)
  function fromRows(products, addons, reviews, currencyCode) {
    return {
      schemaVersion: 1,
      currency: currencyCode || "USD",
      products: products.map((r) => {
        const product = {
          id: r.id,
          name: text(r.name),
          shortDescription: text(r.short_description),
          description: text(r.description),
          longDescription: list(r.long_description),
          price: Number(r.price_cents) || 0,
          photos: (Array.isArray(r.photos) ? r.photos : []).map((p) => photoOf(p, r.name)).filter(Boolean),
          addOnIds: (r.product_addons || []).slice()
            .sort((a, b) => a.sort_order - b.sort_order).map((l) => l.addon_id),
          category: text(r.category),
          tags: list(r.tags),
          ingredients: list(r.ingredients),
          isAvailable: r.is_available !== false,
          isFeatured: !!r.is_featured,
          orderCount: Number(r.order_count) || 0,
          sortOrder: Number(r.sort_order) || 0,
        };
        if (r.price_label) product.priceLabel = text(r.price_label);
        return product;
      }),
      addOns: addons.map((r) => {
        const addOn = { id: r.id, name: text(r.name), price: Number(r.price_cents) || 0, isAvailable: r.is_available !== false };
        if (r.description) addOn.description = text(r.description);
        const photo = photoOf(r.photo, r.name);
        if (photo) addOn.photo = photo;
        return addOn;
      }),
      reviews: reviews.map((r) => ({
        id: r.id, productId: r.product_id, authorName: text(r.author_name), avatarUrl: text(r.avatar_url),
        rating: Number(r.rating) || 0, text: text(r.text), date: text(r.date),
      })),
    };
  }

  async function fetchMenu(cfg) {
    const base = `${String(cfg.supabaseUrl).replace(/\/+$/, "")}/rest/v1/`;
    const headers = { apikey: cfg.publishableKey, Accept: "application/json" };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.menuTimeoutMs || 6000);
    const get = async (query) => {
      const response = await fetch(base + query, { headers, signal: controller.signal });
      if (!response.ok) throw new Error(`${query.split("?")[0]}: HTTP ${response.status}`);
      return response.json();
    };
    try {
      const [products, addons, reviews] = await Promise.all([
        get("products?select=*,product_addons(addon_id,sort_order)&order=sort_order.asc,name.asc"),
        get("addons?select=*&order=sort_order.asc,name.asc"),
        get("reviews?select=*&order=date.desc"),
      ]);
      return fromRows(products, addons, reviews, cfg.currency);
    } finally {
      clearTimeout(timer);
    }
  }

  function readCache() {
    try {
      const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      return saved && saved.catalog && Array.isArray(saved.catalog.products) ? saved : null;
    } catch (err) {
      return null;
    }
  }

  function load() {
    if (window.CATALOG) return Promise.resolve(); // data/catalog.js on the page: use it as it is
    const cfg = window.API_CONFIG || {};
    const cached = readCache();
    const fallBack = (why) => {
      if (cached) { window.CATALOG = cached.catalog; source = "cache"; }
      else source = "none";
      console.warn(`Menu: database unavailable (${why}); using ${source === "cache" ? "the last saved copy" : "an empty menu"}.`);
    };
    if (cached && Date.now() - cached.savedAt < FRESH_MS) {
      window.CATALOG = cached.catalog;
      source = "cache";
      return Promise.resolve();
    }
    if (!cfg.supabaseUrl || !cfg.publishableKey) {
      fallBack("no supabaseUrl/publishableKey in data/apiConfig.js");
      return Promise.resolve();
    }
    return fetchMenu(cfg).then((catalog) => {
      window.CATALOG = catalog;
      source = "live";
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), catalog })); } catch (err) { /* storage full/off */ }
    }).catch((err) => fallBack(err && err.message ? err.message : "network error"));
  }

  const loaded = load();

  /** Runs fn once the page has loaded AND the menu is in (in the order pages ask). */
  function onReady(fn) {
    const run = () => loaded.then(() => fn());
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run, { once: true });
    else run();
  }
  const isReady = () => source !== "loading";
  /** Forget the saved copy (admin.html calls this after a change). */
  function clearCache() {
    try { localStorage.removeItem(CACHE_KEY); } catch (err) { /* storage off */ }
  }

  // Lookups are rebuilt only if window.CATALOG is replaced.
  let indexedFor = null;
  let productsById = new Map();
  let addOnsById = new Map();
  function index() {
    const catalog = data();
    if (indexedFor === catalog) return;
    indexedFor = catalog;
    productsById = new Map((catalog.products || []).map((p) => [p.id, p]));
    addOnsById = new Map((catalog.addOns || []).map((a) => [a.id, a]));
  }

  const currency = () => data().currency || "USD";

  function products() {
    return (data().products || [])
      .map((p, i) => ({ p, i }))
      .sort((a, b) => (a.p.sortOrder ?? 0) - (b.p.sortOrder ?? 0) || a.i - b.i)
      .map(({ p }) => p);
  }

  function getProduct(id) {
    index();
    return productsById.get(id) || null;
  }

  function getAddOn(id) {
    index();
    return addOnsById.get(id) || null;
  }

  /** The dish's add-ons in its own order; missing or unavailable ones are skipped. */
  function getAddOns(product) {
    if (!product) return [];
    return (product.addOnIds || []).map(getAddOn).filter((a) => a && a.isAvailable !== false);
  }

  function getReviews(productId) {
    return (data().reviews || [])
      .filter((r) => r.productId === productId)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }

  function getRating(productId) {
    const reviews = getReviews(productId);
    const count = reviews.length;
    const average = count ? reviews.reduce((sum, r) => sum + r.rating, 0) / count : 0;
    return { average, count };
  }

  // ===== MONEY =====
  const toAmount = (cents) => Math.round(Number(cents) || 0) / 100;

  function formatCents(cents) {
    const amount = toAmount(cents);
    if (window.ProductCard) return window.ProductCard.formatPrice(amount, currency());
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency: currency() }).format(amount);
    } catch (err) {
      return `${amount.toFixed(2)} ${currency()}`;
    }
  }

  // ===== DATES =====
  /** "today", "yesterday", "5 days ago", "2 weeks ago", "1 month ago", "1 year ago". */
  function relativeDate(isoDate, now = new Date()) {
    const then = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(then.getTime())) return "";
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.max(0, Math.round((today - then) / 86400000));
    const plural = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
    if (days === 0) return "today";
    if (days === 1) return "yesterday";
    if (days < 7) return plural(days, "day");
    if (days < 30) return plural(Math.floor(days / 7), "week");
    if (days < 365) return plural(Math.floor(days / 30), "month");
    return plural(Math.floor(days / 365), "year");
  }

  // ===== ADAPTERS =====
  // (photoOf again: a menu from data/catalog.js holds file names too)
  const mainPhoto = (product) => photoOf(product.photos && product.photos[0], product.name);

  /** Shape expected by components/product-card (prices in dollars). */
  function toCardProduct(product) {
    const photo = mainPhoto(product);
    return {
      id: product.id,
      name: product.name,
      description: product.shortDescription,
      longDescription: product.longDescription || [],
      price: toAmount(product.price),
      currency: currency(),
      priceLabel: product.priceLabel,
      imageUrl: photo ? photo.url : "",
      imageAlt: photo ? photo.alt : product.name,
      addOns: getAddOns(product).map((a) => ({ id: a.id, name: a.name, price: toAmount(a.price) })),
      isAvailable: product.isAvailable !== false,
      isFeatured: !!product.isFeatured,
    };
  }

  /**
   * Saved cart line -> full cart line (name, price, photo, add-ons from the
   * catalog, so they are never out of date). Returns null when the dish no
   * longer exists or is sold out.
   * Accepts the saved shape { id, productId, quantity, selectedAddOnIds }
   * and, for carts saved by older versions, { ..., addOns: [{ id, selected }] }.
   */
  function toCartItem(line) {
    if (!line) return null;
    const product = getProduct(line.productId);
    if (!product || product.isAvailable === false) return null;
    const chosen = new Set(
      Array.isArray(line.selectedAddOnIds)
        ? line.selectedAddOnIds
        : (line.addOns || []).filter((a) => a.selected).map((a) => a.id)
    );
    const photo = mainPhoto(product);
    return {
      id: String(line.id || `line-${product.id}`),
      productId: product.id,
      name: product.name,
      imageUrl: photo ? photo.url : "",
      imageAlt: photo ? photo.alt : product.name,
      unitPrice: toAmount(product.price),
      currency: currency(),
      quantity: Number(line.quantity) || 1,
      addOns: getAddOns(product).map((a) => ({
        id: a.id, name: a.name, price: toAmount(a.price), selected: chosen.has(a.id),
      })),
    };
  }

  /** Full cart line -> the small shape that is saved (and later sent to the API). */
  function toSavedLine(item) {
    return {
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      selectedAddOnIds: (item.addOns || []).filter((a) => a.selected).map((a) => a.id),
    };
  }

  window.Catalog = {
    onReady, isReady, source: () => source, clearCache, fromRows,
    currency, products, getProduct, getAddOn, getAddOns, getReviews, getRating,
    toAmount, formatCents, relativeDate, toCardProduct, toCartItem, toSavedLine,
    imageSrc, // stored photo value -> address for <img src>
  };
})();
