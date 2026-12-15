/* ==================================================================
   cart-store.js – Cart state (vanilla JS, no libraries)
   ------------------------------------------------------------------
   Classic script: exposes window.CartStore.

     const store = CartStore.create(items, { min: 1, max: 20 });
     store.subscribe((state) => { ... });   // called after every change
     store.increment(lineId);  store.decrement(lineId);
     store.setQuantity(lineId, n);          // clamped to min..max
     store.setAddOn(lineId, addOnId, true|false);
     store.toggleAddOn(lineId, addOnId);
     const removed = store.remove(lineId);  // -> { item, index } (for undo)
     store.restore(removed);                // puts it back as it was
     store.subtotal();   // sum of (unitPrice + selected add-ons) x quantity
     store.count();      // total number of dishes (sum of quantities)
     store.getItem(lineId);  store.getItems();

   The store never touches the DOM. It keeps its own copy of the items,
   so the source data (mock or API) is never mutated.

   ONE CART FOR EVERY PAGE: pass { persist: true } and the store saves
   itself to localStorage after every change. CartStore.loadSaved() reads
   it back, so the cart page and the checkout page share the same cart
   (and the header badge shows its count on every page).
     CartStore.loadSaved()   // -> CartItem[] or null if nothing saved
     CartStore.clearSaved()
     CartStore.hydrate(lines)               // saved lines -> full CartItems (via Catalog)
     CartStore.addProduct(productId, addOnIds, quantity)  // "Buy now": adds to the saved cart

   WHAT IS SAVED: only { id, productId, quantity, selectedAddOnIds } per
   line (components/catalog-store toSavedLine). Names, prices and photos
   are looked up in the catalog every time the cart is loaded, so a price
   change in data/catalog.js can never leave an old price in a cart.
   Dishes that were removed or sold out drop out of the cart on load.

   MONEY: totals are added up in whole cents, then turned into dollars,
   so there are no rounding errors like 0.1 + 0.2 = 0.30000000000000004.
   ================================================================== */

(function () {
  "use strict";

  const clone = (items) => items.map((item) => ({
    ...item,
    addOns: (item.addOns || []).map((addOn) => ({ ...addOn, selected: !!addOn.selected })),
  }));

  const storageKey = () =>
    (window.SITE_CONFIG && window.SITE_CONFIG.header && window.SITE_CONFIG.header.cart.storageKey) || "aa-afrobite-cart";

  const catalog = () => window.Catalog || null;

  // Saved lines (or older full lines) -> full CartItems. Without the catalog
  // helper on the page, lines are returned as they were saved.
  function hydrate(lines) {
    if (!Array.isArray(lines)) return [];
    if (!catalog()) return lines.slice();
    return lines.map((line) => catalog().toCartItem(line)).filter(Boolean);
  }

  function readRaw() {
    try {
      const items = JSON.parse(localStorage.getItem(storageKey()) || "null");
      return Array.isArray(items) ? items : null;
    } catch (err) {
      return null;
    }
  }
  function writeRaw(lines) {
    try { localStorage.setItem(storageKey(), JSON.stringify(lines)); } catch (err) { /* storage off */ }
  }

  function loadSaved() {
    const raw = readRaw();
    return raw ? hydrate(raw) : null;
  }
  function clearSaved() {
    try { localStorage.removeItem(storageKey()); } catch (err) { /* storage off: nothing saved */ }
  }

  // Adds a dish to the saved cart (used by "Buy now" / "Order now").
  // The same dish with the same add-ons adds to that line's quantity.
  // Returns the new total number of dishes in the cart.
  function addProduct(productId, addOnIds = [], quantity = 1, max = 20) {
    const key = (ids) => [...ids].sort().join("|");
    // Saved lines in the small shape (older saves listed add-ons as { id, selected }).
    const lines = (readRaw() || []).map((line) => ({
      id: line.id,
      productId: line.productId,
      quantity: Number(line.quantity) || 1,
      selectedAddOnIds: Array.isArray(line.selectedAddOnIds)
        ? line.selectedAddOnIds
        : (line.addOns || []).filter((a) => a.selected).map((a) => a.id),
    }));
    const match = lines.find((line) => line.productId === productId && key(line.selectedAddOnIds || []) === key(addOnIds));
    if (match) match.quantity = Math.min(max, (Number(match.quantity) || 0) + quantity);
    else lines.push({ id: `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, productId, quantity, selectedAddOnIds: [...addOnIds] });
    writeRaw(lines);
    return lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
  }

  function create(initialItems, limits = {}) {
    const min = limits.min ?? 1;
    const max = limits.max ?? 20;
    const clamp = (n) => Math.min(max, Math.max(min, Math.round(Number(n) || min)));

    let items = clone(initialItems || []).map((item) => ({ ...item, quantity: clamp(item.quantity) }));
    const listeners = new Set();

    const find = (lineId) => items.find((item) => item.id === lineId);

    function emit(change) {
      listeners.forEach((fn) => fn(api, change));
    }

    function update(lineId, fn) {
      const item = find(lineId);
      if (!item) return;
      const changed = fn(item);
      if (changed) emit({ lineId });
    }

    // Worked out in whole cents, returned in dollars.
    const cents = (amount) => Math.round((Number(amount) || 0) * 100);
    const lineCents = (item) =>
      (cents(item.unitPrice) + item.addOns.reduce((sum, addOn) => sum + (addOn.selected ? cents(addOn.price) : 0), 0)) * item.quantity;
    const lineTotal = (item) => lineCents(item) / 100;

    const api = {
      min,
      max,
      getItems: () => items,
      getItem: find,
      // carts are single-currency; use the first line's (or a default)
      currency: () => (items[0] && items[0].currency) || "USD",

      setQuantity(lineId, n) {
        update(lineId, (item) => {
          const next = clamp(n);
          if (next === item.quantity) return false;
          item.quantity = next;
          return true;
        });
      },
      increment(lineId) { const item = find(lineId); if (item) api.setQuantity(lineId, item.quantity + 1); },
      decrement(lineId) { const item = find(lineId); if (item) api.setQuantity(lineId, item.quantity - 1); },

      setAddOn(lineId, addOnId, selected) {
        update(lineId, (item) => {
          const addOn = item.addOns.find((a) => a.id === addOnId);
          if (!addOn || addOn.selected === !!selected) return false;
          addOn.selected = !!selected;
          return true;
        });
      },
      toggleAddOn(lineId, addOnId) {
        const addOn = find(lineId)?.addOns.find((a) => a.id === addOnId);
        if (addOn) api.setAddOn(lineId, addOnId, !addOn.selected);
      },

      // Deleting keeps the line exactly as it was (quantity, add-ons) so
      // restore() can bring it back in the same place.
      remove(lineId) {
        const index = items.findIndex((item) => item.id === lineId);
        if (index < 0) return null;
        const [item] = items.splice(index, 1);
        emit({ removed: lineId });
        return { item, index };
      },
      restore(entry) {
        if (!entry || find(entry.item.id)) return;
        items.splice(Math.min(entry.index, items.length), 0, entry.item);
        emit({ restored: entry.item.id });
      },

      lineTotal,
      subtotal: () => items.reduce((sum, item) => sum + lineCents(item), 0) / 100,
      count: () => items.reduce((sum, item) => sum + item.quantity, 0),

      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
    };

    if (limits.persist) {
      // Menu couldn't load (offline, database down): the cart showed up empty
      // only because no dish could be looked up, so don't save over it.
      const menuMissing = () => catalog() && catalog().source && catalog().source() === "none";
      const save = () => { if (!menuMissing()) writeRaw(catalog() ? items.map(catalog().toSavedLine) : items); };
      listeners.add(save);
      save();
    }
    return api;
  }

  window.CartStore = { create, loadSaved, clearSaved, hydrate, addProduct };
})();
