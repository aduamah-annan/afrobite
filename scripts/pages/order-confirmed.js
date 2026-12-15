/* ==================================================================
   order-confirmed.js – "Order confirmed" page
   ------------------------------------------------------------------
   Shows the order saved by pickup-contact.js (sessionStorage): the
   thank-you message, the total from the server, and the ORDER CODE the
   customer shows at pickup with the last 4 digits of their phone.
   Text from window.PICKUP_CONTACT_CONFIG.confirmed.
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

    const parts = [title, el("p", "pk-confirmed__message", message)];
    if (order && order.orderCode) {
      const code = el("div", "pk-code");
      code.append(el("p", "pk-code__label", config.codeLabel), el("p", "pk-code__value", order.orderCode));
      parts.push(code);
      if (order.phoneLast4) parts.push(rich("p", "pk-code__note", config.codeNote.replace("{last4}", order.phoneLast4)));
      if (order.demo) parts.push(el("p", "pk-code__demo", config.demoNote));
    }
    parts.push(rich("p", "pk-payment-note", config.paymentNote), back);
    box.replaceChildren(...parts);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
