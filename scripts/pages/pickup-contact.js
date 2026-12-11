/* ==================================================================
   pickup-contact.js – "How can we contact you for Pickup" page
   ------------------------------------------------------------------
   Classic script (works from file://). Reads:
     window.PICKUP_CONTACT_CONFIG  all text + field settings (data/pickupContactConfig.js)
     the SAME cart as the other pages (CartStore.loadSaved(), else MOCK_CART)
   Uses: CartStore, ProductCard.formatPrice, SiteHeader.setCartCount.

   PickupContactForm { firstName, lastName, country, stateTown, email, phone }
   Validation runs on blur and on submit (all required; email format;
   phone 7–15 digits). On a valid submit, onConfirmOrder(formData, cart)
   runs: replace its body with a real API call later.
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

      fields.set(f.name, { input, check });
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
    actions.append(rich("p", "pk-pickup-note", config.pickupNote), button, rich("p", "pk-payment-note", config.paymentNote));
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

      button.disabled = true;
      button.textContent = config.buttonBusyLabel;
      form.setAttribute("aria-busy", "true");
      try {
        await onSubmit(data);
      } catch (err) {
        // something went wrong: let the customer try again (values are kept)
        button.disabled = false;
        button.textContent = config.buttonLabel;
        form.removeAttribute("aria-busy");
      }
    });

    target.replaceChildren(form);
  }

  // ===== START-UP =====
  function init() {
    const saved = cartMode === "empty" ? [] : (window.CartStore.loadSaved() || window.CartStore.hydrate(window.MOCK_CART || []));
    const store = window.CartStore.create(saved, { persist: cartMode !== "empty" });
    const currency = store.currency();
    const total = store.subtotal(); // pickup: no shipping
    const isEmpty = store.getItems().length === 0;

    const strip = mount("total");
    strip.replaceChildren(
      document.createTextNode(`${config.orderTotalLabel} `),
      el("span", "pk-strip__amount", formatPrice(total, currency))
    );
    if (window.SiteHeader) window.SiteHeader.setCartCount(store.count());

    const empty = document.querySelector(".pk-empty");
    empty.querySelector(".pk-empty__message").textContent = config.empty.message;
    const back = empty.querySelector(".pk-empty__btn");
    back.textContent = config.empty.button;
    back.href = config.routes.menu;
    empty.hidden = !isEmpty;
    if (isEmpty) return;

    // Placeholder for placing the order. Later: POST { contact, items } to
    // the API, then go to the confirmation page with the order id.
    async function onConfirmOrder(formData, cart) {
      console.log("Pickup order", { contact: formData, cart });
      await new Promise((resolve) => setTimeout(resolve, 600)); // stand-in for the request
      try {
        sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({
          firstName: formData.firstName,
          email: formData.email,
          total: formatPrice(total, currency),
        }));
      } catch (err) { /* storage off: the confirmation page shows a generic message */ }
      // the order is placed, so the shared cart is emptied
      cart.getItems().slice().forEach((item) => cart.remove(item.id));
      location.href = config.routes.confirmed;
    }

    renderForm(mount("form"), (data) => onConfirmOrder(data, store));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
