/* ==================================================================
   order-confirmed.js – Placeholder "Order confirmed" page
   ------------------------------------------------------------------
   Shows the order saved by pickup-contact.js (sessionStorage). Text from
   window.PICKUP_CONTACT_CONFIG.confirmed. Replace with the real order
   details (from the API, by order id) later.
   ================================================================== */

(function () {
  "use strict";

  const config = (window.PICKUP_CONTACT_CONFIG || {}).confirmed || {};

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function rich(tag, className, source) {
    const node = el(tag, className);
    String(source || "").split("**").forEach((part, i) => {
      if (part) node.appendChild(i % 2 ? el("strong", null, part) : document.createTextNode(part));
    });
    return node;
  }

  function init() {
    let order = null;
    try { order = JSON.parse(sessionStorage.getItem("aa-afrobite-last-order") || "null"); } catch (err) { order = null; }

    const box = document.querySelector('[data-mount="confirmed"]');
    const title = el("h1", "pk-title pk-confirmed__title", config.title);
    const message = order
      ? config.message.replace("{name}", order.firstName).replace("{total}", order.total).replace("{email}", order.email)
      : config.missing;
    const back = el("a", "pk-btn", config.button);
    back.href = "menu.html";
    box.replaceChildren(title, el("p", "pk-confirmed__message", message), rich("p", "pk-payment-note", config.paymentNote), back);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
