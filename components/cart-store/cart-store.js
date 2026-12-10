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
   ================================================================== */

(function () {
  "use strict";

  const clone = (items) => items.map((item) => ({
    ...item,
    addOns: (item.addOns || []).map((addOn) => ({ ...addOn, selected: !!addOn.selected })),
  }));

  const storageKey = () =>
    (window.SITE_CONFIG && window.SITE_CONFIG.header && window.SITE_CONFIG.header.cart.storageKey) || "aa-afrobite-cart";

  function loadSaved() {
    try {
      const items = JSON.parse(localStorage.getItem(storageKey()) || "null");
      return Array.isArray(items) ? items : null;
    } catch (err) {
      return null;
    }
  }
  function clearSaved() {
    try { localStorage.removeItem(storageKey()); } catch (err) { /* storage off: nothing saved */ }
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

    const lineTotal = (item) =>
      (item.unitPrice + item.addOns.reduce((sum, addOn) => sum + (addOn.selected ? addOn.price || 0 : 0), 0)) * item.quantity;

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
      subtotal: () => Math.round(items.reduce((sum, item) => sum + lineTotal(item), 0) * 100) / 100,
      count: () => items.reduce((sum, item) => sum + item.quantity, 0),

      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
    };

    if (limits.persist) {
      const save = () => {
        try { localStorage.setItem(storageKey(), JSON.stringify(items)); } catch (err) { /* storage off */ }
      };
      listeners.add(save);
      save();
    }
    return api;
  }

  window.CartStore = { create, loadSaved, clearSaved };
})();
