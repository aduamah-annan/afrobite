/* ==================================================================
   cart-quote.js – Server-confirmed cart prices (vanilla JS, no libraries)
   ------------------------------------------------------------------
   Classic script: exposes window.CartQuote. Talks to the quote-cart Edge
   Function (supabase/functions/quote-cart), address in data/apiConfig.js.

   "Instant estimate, then server confirmation":
     1. The page shows its own numbers at once (CartStore), as before.
     2. ~0.3 s after the last change, the cart is sent to quote-cart.
     3. The server's numbers replace the estimate. If they differ (a price
        changed in the database), the server wins.

     const quotes = CartQuote.attach(store, { onQuote: (quote) => redraw() });
     const q = quotes.current();   // server numbers for the cart AS IT IS NOW,
                                   // or null (still checking / offline) -> use the estimate
       q.subtotal, q.shipping, q.total     (dollars, like CartStore)
       q.itemCount, q.currency
       q.lines.get(lineId) -> { available, lineTotal }  (lineTotal null if not available)
       q.problems -> [{ lineId, message }]   e.g. "Fufu with Light Soup is sold out…"

     const notice = CartQuote.createNotice();   // box listing the problems
     notice.update(quote);                      // call from onQuote

   Rules:
   - Many quick clicks send ONE request (after the last one).
   - A newer request cancels the older one; late answers are ignored.
   - If the server can't be reached, the estimate stays (the order is
     priced again by place-order anyway). Nothing is shown to the customer.
   - No quoteCartUrl in apiConfig.js: does nothing (estimates only).
   ================================================================== */

(function () {
  "use strict";

  const api = () => window.API_CONFIG || {};

  // The cart lines as the server wants them (prices are never sent)
  function payloadItems(store) {
    return store.getItems().map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      selectedAddOnIds: (item.addOns || []).filter((a) => a.selected).map((a) => a.id).sort(),
    }));
  }
  // What the cart looks like right now (line ids + contents)
  const keyOf = (store, items) => JSON.stringify([store.getItems().map((item) => item.id), items]);

  function toQuote(data, lineIds) {
    const lines = new Map();
    (data.lines || []).forEach((line) => {
      const id = lineIds[line.index];
      if (!id) return;
      lines.set(id, {
        available: !!line.available,
        lineTotal: line.lineTotalCents == null ? null : line.lineTotalCents / 100,
      });
    });
    return {
      currency: data.currency || "USD",
      itemCount: Number(data.itemCount) || 0,
      subtotal: (Number(data.subtotalCents) || 0) / 100,
      shipping: (Number(data.shippingCents) || 0) / 100,
      total: (Number(data.totalCents) || 0) / 100,
      lines,
      problems: (data.problems || []).map((p) => ({ lineId: lineIds[p.index] || null, message: String(p.message || "") })),
    };
  }

  const EMPTY = { currency: "USD", itemCount: 0, subtotal: 0, shipping: 0, total: 0, lines: new Map(), problems: [] };

  function attach(store, options = {}) {
    const onQuote = options.onQuote || (() => {});
    const url = api().quoteCartUrl;
    const delay = options.delayMs ?? api().quoteDelayMs ?? 300;
    let latest = null;     // { key, quote }
    let timer = 0;
    let controller = null;
    let seq = 0;

    async function send() {
      timer = 0;
      const items = payloadItems(store);
      const key = keyOf(store, items);
      // Any request still on its way is for an older cart: cancel it, so its
      // late answer can't replace a newer one.
      if (controller) controller.abort();
      const mine = ++seq;
      if (latest && latest.key === key) { onQuote(latest.quote); return; } // e.g. undo back to the same cart
      if (items.length === 0) { latest = { key, quote: EMPTY }; onQuote(EMPTY); return; }

      const lineIds = store.getItems().map((item) => item.id);
      const ctrl = controller = new AbortController();
      const timeout = setTimeout(() => ctrl.abort(), api().timeoutMs || 15000);
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
          signal: ctrl.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error((data && data.message) || `HTTP ${response.status}`);
        if (mine !== seq) return; // a newer check is on its way
        latest = { key, quote: toQuote(data, lineIds) };
        onQuote(latest.quote);
      } catch (err) {
        if (mine === seq && err.name !== "AbortError") console.warn("Price check failed; showing the estimate.", err);
      } finally {
        clearTimeout(timeout);
      }
    }

    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(send, delay);
    }

    if (url) {
      store.subscribe(schedule);
      timer = setTimeout(send, 0); // check the cart as soon as the page opens
    }

    return {
      current() {
        if (!latest) return null;
        return latest.key === keyOf(store, payloadItems(store)) ? latest.quote : null;
      },
    };
  }

  // Box above the cart that lists what can't be ordered. Hidden when empty.
  function createNotice() {
    const element = document.createElement("div");
    element.className = "cart-quote-notice";
    element.setAttribute("role", "status");
    element.hidden = true;
    const list = document.createElement("ul");
    list.className = "cart-quote-notice__list";
    element.appendChild(list);
    return {
      element,
      update(quote) {
        if (!quote) return; // still checking: keep what is shown
        const messages = [...new Set(quote.problems.map((p) => p.message).filter(Boolean))];
        list.replaceChildren(...messages.map((text) => {
          const li = document.createElement("li");
          li.className = "cart-quote-notice__item";
          li.textContent = text;
          return li;
        }));
        element.hidden = messages.length === 0;
      },
    };
  }

  window.CartQuote = { attach, createNotice, payloadItems };
})();
