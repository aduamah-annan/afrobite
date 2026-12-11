/* ==================================================================
   catalog-store.js – The ONE place pages read product data from
   ------------------------------------------------------------------
   Classic script (works from file://). Exposes window.Catalog.
   Reads window.CATALOG (data/catalog.js; shape documented there).

   Load order: data/catalog.js, then this file, then the page scripts.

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
  const mainPhoto = (product) => (product.photos && product.photos[0]) || null;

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
    currency, products, getProduct, getAddOn, getAddOns, getReviews, getRating,
    toAmount, formatCents, relativeDate, toCardProduct, toCartItem, toSavedLine,
  };
})();
