/* ==================================================================
   pickup-contact.js – "How can we contact you for Pickup" page
   ------------------------------------------------------------------
   Classic script (works from file://). Reads:
     window.PICKUP_CONTACT_CONFIG  all text + field settings (data/pickupContactConfig.js)
     the SAME cart as the other pages (CartStore.loadSaved(), else MOCK_CART)
   Uses: CartStore, CartQuote (server-confirmed "Order total"),
         ProductCard.formatPrice, SiteHeader.setCartCount.

   PickupContactForm { firstName, lastName, country, stateTown, email, phone }
   Validation runs on blur and on submit (all required; email format;
   phone 7–15 digits). On a valid submit, onConfirmOrder(formData, cart)
   sends the order to the place-order backend (supabase/functions/place-order,
   address in data/apiConfig.js). The browser sends only ids and quantities;
   the server looks up every price itself and replies with the order code.
   No address set in apiConfig.js = demo mode (nothing is saved).
   ================================================================== */

(function () {
  "use strict";

  const config = window.PICKUP_CONTACT_CONFIG || {};
  const formatPrice = (amount, currency) =>
    window.ProductCard ? window.ProductCard.formatPrice(amount, currency) : `${amount.toFixed(2)} ${currency}`;
  const LAST_ORDER_KEY = "aa-afrobite-last-order";

  // Dev-only test switch (not saved): ?cart=empty
  const cartMode = new URLSearchParams(location.search).get("cart");

  // ===== HELPERS =====
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  const mount = (name) => document.querySelector(`[data-mount="${name}"]`);

  // "Enter your **name**" -> text with <strong> parts (never parsed as HTML)
  function rich(tag, className, source) {
    const node = el(tag, className);
    String(source || "").split("**").forEach((part, i) => {
      if (!part) return;
      node.appendChild(i % 2 ? el("strong", null, part) : document.createTextNode(part));
    });
    return node;
  }

  // ===== VALIDATION =====
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_CHARS = /^\+?[\d\s\-()]+$/;

  function validate(name, raw) {
    const value = String(raw || "").trim();
    if (!value) return config.errors.required[name];
    if (name === "email" && !EMAIL.test(value)) return config.errors.email;
    if (name === "phone") {
      const digits = value.replace(/\D/g, "").length;
      if (!PHONE_CHARS.test(value) || digits < 7 || digits > 15) return config.errors.phone;
    }
    return "";
  }

  // ===== FORM =====
  function renderForm(target, onSubmit) {
    const form = el("form", "pk-form");
    form.noValidate = true;
    form.setAttribute("aria-labelledby", "pickup-title");

    const title = el("h1", "pk-title", config.title);
    title.id = "pickup-title";
    form.appendChild(title);

    const fields = new Map(); // name -> { input, error, setError }

    function buildField(f, group) {
      const id = `pk-${f.name}`;
      const row = el("div", f.help ? "pk-row pk-row--help" : "pk-row");

      const label = el("label", "pk-label", f.label);
      label.htmlFor = id;

      const input = el("input", "pk-input");
      input.id = id;
      input.name = f.name;
      input.type = f.type || "text";
      input.placeholder = f.placeholder;
      input.autocomplete = f.autocomplete;
      input.required = true;
      input.setAttribute("aria-required", "true");
      if (f.inputmode) input.inputMode = f.inputmode;
      if (f.maxLength) input.maxLength = f.maxLength;
      if (f.type === "email") input.spellcheck = false;

      const error = el("p", "pk-error");
      error.id = `${id}-error`;
      error.setAttribute("aria-live", "polite");

      row.append(label, input, error);

      let helpId = "";
      if (f.help) {
        const help = el("p", "pk-help", config[f.help]);
        helpId = help.id = `${id}-help`;
        row.appendChild(help);
      }
      const describe = (withError) =>
        input.setAttribute("aria-describedby", [helpId, withError ? error.id : ""].filter(Boolean).join(" "));
      describe(false);

      function setError(message) {
        error.textContent = message;
        row.classList.toggle("is-invalid", !!message);
        if (message) input.setAttribute("aria-invalid", "true");
        else input.removeAttribute("aria-invalid");
        describe(!!message);
      }
      const check = () => {
        const message = validate(f.name, input.value);
        setError(message);
        return !message;
      };
      input.addEventListener("blur", check);
      // once a field shows an error, clear it as soon as the value is fixed
      input.addEventListener("input", () => { if (row.classList.contains("is-invalid")) check(); });

      fields.set(f.name, { input, check, setError });
      group.appendChild(row);
    }

    [1, 2].forEach((n) => {
      const group = el("fieldset", `pk-group pk-group--${n}`);
      group.appendChild(rich("legend", "pk-group__label", config[`group${n}Label`]));
      config.fields.filter((f) => f.group === n).forEach((f) => buildField(f, group));
      form.appendChild(group);
    });

    const actions = el("div", "pk-actions");
    const button = el("button", "pk-submit", config.buttonLabel);
    button.type = "submit";
    // problems reported by the server (network down, dish sold out, ...)
    const formError = el("p", "pk-error pk-form-error");
    formError.setAttribute("role", "alert");
    actions.append(rich("p", "pk-pickup-note", config.pickupNote), formError, button, rich("p", "pk-payment-note", config.paymentNote));
    form.appendChild(actions);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (button.disabled) return; // already confirming: no double submits
      let firstInvalid = null;
      fields.forEach((f) => { if (!f.check() && !firstInvalid) firstInvalid = f.input; });
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }
      const data = {};
      fields.forEach((f, name) => { data[name] = f.input.value.trim(); });
      formError.textContent = "";

      button.disabled = true;
      button.textContent = config.buttonBusyLabel;
      form.setAttribute("aria-busy", "true");
      try {
        await onSubmit(data);
      } catch (err) {
        // something went wrong: show why, and let the customer try again
        // (the form values and the cart are kept)
        formError.textContent = (err && err.userMessage) || config.errors.server;
        let firstField = null;
        Object.entries((err && err.fields) || {}).forEach(([key, message]) => {
          const field = fields.get(key.replace(/^contact\./, ""));
          if (!field) return;
          field.setError(message);
          if (!firstField) firstField = field.input;
        });
        if (firstField) firstField.focus();
        button.disabled = false;
        button.textContent = config.buttonLabel;
        form.removeAttribute("aria-busy");
      }
    });

    target.replaceChildren(form);
  }

  // ===== SENDING THE ORDER =====
  const api = window.API_CONFIG || {};

  // An error the customer can read: message + optional { "contact.email": "..." }
  function orderError(message, fieldErrors) {
    const err = new Error(message);
    err.userMessage = message;
    err.fields = fieldErrors || {};
    return err;
  }

  function newRequestId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; // version 4
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  // POST the order. Resolves { orderCode, totalCents, currency, phoneLast4 }
  // or throws an orderError.
  async function sendOrder(payload, cartTotalCents, currency) {
    if (!api.placeOrderUrl) {
      // DEMO MODE (no backend address in data/apiConfig.js): nothing is saved
      console.warn("Demo mode: set placeOrderUrl in data/apiConfig.js to save orders.", payload);
      await new Promise((resolve) => setTimeout(resolve, 600));
      const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 32]).join("");
      return {
        orderCode: `DEMO-${code}`, totalCents: cartTotalCents, currency,
        phoneLast4: payload.contact.phone.replace(/\D/g, "").slice(-4), demo: true,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), api.timeoutMs || 15000);
    let response;
    try {
      response = await fetch(api.placeOrderUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      throw orderError(config.errors.network);
    } finally {
      clearTimeout(timer);
    }

    let data = null;
    try { data = await response.json(); } catch (err) { data = null; }
    if (response.ok && data && data.orderCode) return data;
    throw orderError((data && data.message) || config.errors.server, data && data.fields);
  }

  // ===== START-UP =====
  function init() {
    const saved = cartMode === "empty" ? [] : (window.CartStore.loadSaved() || window.CartStore.hydrate(window.MOCK_CART || []));
    const store = window.CartStore.create(saved, { persist: cartMode !== "empty" });
    const currency = store.currency();
    const total = store.subtotal(); // pickup: no shipping
    const isEmpty = store.getItems().length === 0;

    const strip = mount("total");
    const amount = el("span", "pk-strip__amount", formatPrice(total, currency)); // estimate first
    strip.replaceChildren(document.createTextNode(`${config.orderTotalLabel} `), amount);
    // then the server's total (quote-cart); place-order prices it again anyway
    if (window.CartQuote) {
      const quotes = window.CartQuote.attach(store, {
        onQuote: () => {
          const q = quotes.current();
          if (q) amount.textContent = formatPrice(q.total, q.currency);
        },
      });
    }
    if (window.SiteHeader) window.SiteHeader.setCartCount(store.count());

    const empty = document.querySelector(".pk-empty");
    empty.querySelector(".pk-empty__message").textContent = config.empty.message;
    const back = empty.querySelector(".pk-empty__btn");
    back.textContent = config.empty.button;
    back.href = config.routes.menu;
    empty.hidden = !isEmpty;
    if (isEmpty) return;

    // One id per order. A retry (double click, lost reply) sends the same id,
    // so the server returns the order it already saved instead of a second one.
    let requestId = null;

    // "New order" email to the owner (EmailJS). Only after the order is saved;
    // waits at most emailjs.waitMs, and a failed email never stops the order.
    async function emailOwner(result, formData, cart) {
      if (!window.OrderEmail) return;
      const cents = (dollars) => Math.round((Number(dollars) || 0) * 100);
      const lines = cart.getItems().map((item) => {
        const addOns = (item.addOns || []).filter((a) => a.selected).map((a) => ({ name: a.name, cents: cents(a.price) }));
        const unitCents = cents(item.unitPrice != null ? item.unitPrice : item.price);
        return {
          name: item.name,
          quantity: item.quantity,
          unitCents,
          addOns,
          lineCents: (unitCents + addOns.reduce((sum, a) => sum + a.cents, 0)) * item.quantity,
        };
      });
      const params = window.OrderEmail.buildParams({
        orderCode: result.orderCode,
        currency: result.currency || currency,
        subtotalCents: result.subtotalCents,
        shippingCents: result.shippingCents,
        totalCents: result.totalCents, // the server's total
        lines,
      }, formData);
      const settings = (window.API_CONFIG && window.API_CONFIG.emailjs) || {};
      const outcome = await Promise.race([
        window.OrderEmail.send(params, settings),
        new Promise((resolve) => setTimeout(() => resolve({ sent: false, reason: "still sending (keeps going in the background)" }), settings.waitMs || 3000)),
      ]);
      if (!outcome.sent) console.warn("Owner email:", outcome.reason);
    }

    async function onConfirmOrder(formData, cart) {
      if (!requestId) requestId = newRequestId();
      const items = cart.getItems().map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        selectedAddOnIds: (item.addOns || []).filter((a) => a.selected).map((a) => a.id),
      }));
      const result = await sendOrder({ requestId, contact: formData, items }, Math.round(total * 100), currency);
      if (!result.demo) await emailOwner(result, formData, cart);
      try {
        sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({
          firstName: formData.firstName,
          email: formData.email,
          total: formatPrice(result.totalCents / 100, result.currency || currency), // the server's total
          orderCode: result.orderCode,
          phoneLast4: result.phoneLast4,
          demo: !!result.demo,
        }));
      } catch (err) { /* storage off: the confirmation page shows a generic message */ }
      // the order is placed, so the shared cart is emptied
      cart.getItems().slice().forEach((item) => cart.remove(item.id));
      location.href = config.routes.confirmed;
    }

    renderForm(mount("form"), (data) => onConfirmOrder(data, store));
  }

  // start once the page AND the menu (from the database) are ready
  window.Catalog.onReady(init);
})();
