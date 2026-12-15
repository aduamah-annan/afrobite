/* ==================================================================
   order-email.js – "New order" email to the owner, through EmailJS
   ------------------------------------------------------------------
   Classic script. Exposes window.OrderEmail = { buildParams, send }.
   Used by scripts/pages/pickup-contact.js right after place-order has
   SAVED the order (never in demo mode, never for a failed order).

   Settings: window.API_CONFIG.emailjs (data/apiConfig.js)
     { publicKey, serviceId, templateId }   all from emailjs.com, all
     PUBLIC (made to be in website code). Any of them empty: no email.

   WHO GETS IT is set in the EmailJS template ("To Email"), not here, so
   this page can't be used to email anyone else. Set the template's
   "Reply To" to {{customer_email}}: hitting Reply writes to the customer.
   Template set-up: emailjs/README.md.

   Template variables sent:
     message_html      the whole email, ready to show: use {{{message_html}}}
                       (THREE braces) as the template's content
     message_text      the same as plain text
     subject           "New order AFB-7K3Q9: Ama Mensah, $56.99 (3 dishes)"
     order_code, customer_name, first_name, customer_email, customer_phone,
     location, item_count, total, items_text, placed_at,
     email_link, call_link, sms_link, whatsapp_link
   Everything the customer typed is escaped before it goes into
   message_html, so it shows as text, never as links or code.

   Sending uses fetch with keepalive, so the email still goes out while
   the browser moves on to the confirmation page.
   ================================================================== */

(function () {
  "use strict";

  const EMAILJS_URL = "https://api.emailjs.com/api/v1.0/email/send";
  const BRAND = "A&A Afrobite";

  const escapeHtml = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function money(cents, currency) {
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD" }).format(cents / 100);
    } catch (err) {
      return `${(cents / 100).toFixed(2)} ${currency || ""}`.trim();
    }
  }

  /** Links that open a reply to the customer with a ready-made message. */
  function contactLinks(contact, orderCode) {
    const greeting = `Hi ${contact.firstName}, thank you for your ${BRAND} order ${orderCode}. `;
    const phone = String(contact.phone || "").replace(/[^\d+]/g, "");
    const digits = phone.replace(/\D/g, "");
    return {
      email: `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent(`Your ${BRAND} order ${orderCode}`)}&body=${encodeURIComponent(`${greeting}\n\n`)}`,
      call: `tel:${phone}`,
      sms: `sms:${phone}?body=${encodeURIComponent(greeting)}`,
      // WhatsApp needs the full international number (+country code)
      whatsapp: phone.startsWith("+") && digits.length >= 8 ? `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}` : "",
    };
  }

  /**
   * order: { orderCode, currency, totalCents, subtotalCents?, shippingCents?,
   *          lines: [{ name, quantity, unitCents, lineCents, addOns: [{ name, cents }] }] }
   * contact: { firstName, lastName, email, phone, country, stateTown }
   */
  function buildParams(order, contact, placedAt) {
    const when = placedAt || new Date();
    const m = (cents) => money(cents, order.currency);
    const name = `${contact.firstName || ""} ${contact.lastName || ""}`.trim();
    const itemCount = order.lines.reduce((n, l) => n + l.quantity, 0);
    const dishes = itemCount === 1 ? "1 dish" : `${itemCount} dishes`;
    const subtotal = order.subtotalCents != null ? order.subtotalCents : order.totalCents;
    const shipping = order.shippingCents || 0;
    const location = [contact.stateTown, contact.country].filter(Boolean).join(", ");
    const links = contactLinks(contact, order.orderCode);
    const placedText = when.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
    const last4 = String(contact.phone || "").replace(/\D/g, "").slice(-4);
    const subject = `New order ${order.orderCode}: ${name}, ${m(order.totalCents)} (${dishes})`;

    // ---------- plain text ----------
    const itemsText = order.lines.map((l) => [
      `${l.quantity} x ${l.name}  ${m(l.unitCents)} each  =  ${m(l.lineCents)}`,
      ...l.addOns.map((a) => `      + ${a.name}  ${m(a.cents)}`),
    ].join("\n")).join("\n");
    const text = [
      `NEW ORDER ${order.orderCode}`, `Placed: ${placedText}`, "",
      "CUSTOMER", `Name:     ${name}`, `Email:    ${contact.email}`, `Phone:    ${contact.phone}`, `Location: ${location}`, "",
      "ORDER", itemsText, "",
      `Subtotal: ${m(subtotal)}`, ...(shipping ? [`Shipping: ${m(shipping)}`] : []), `TOTAL:    ${m(order.totalCents)}  (pay at pickup)`, "",
      `Reply to this email to write to ${contact.email}. Call or text: ${contact.phone}`,
      ...(links.whatsapp ? [`WhatsApp: ${links.whatsapp}`] : []), "",
      `At pickup: the customer gives the code ${order.orderCode} and the last 4 digits of their phone (${last4}).`,
    ].join("\n");

    // ---------- HTML (inline styles: email apps ignore <style> blocks) ----------
    const e = escapeHtml;
    const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;";
    const button = (href, label, filled) =>
      `<a href="${e(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 20px;border-radius:999px;${
        filled ? "background:#c1ff45;color:#111111;border:1px solid #c1ff45;" : "background:#ffffff;color:#111111;border:1px solid #111111;"
      }font-weight:600;font-size:14px;text-decoration:none;">${e(label)}</a>`;
    const row = (label, value) =>
      `<tr><td style="padding:4px 16px 4px 0;color:#666666;white-space:nowrap;vertical-align:top;">${e(label)}</td><td style="padding:4px 0;color:#111111;">${value}</td></tr>`;
    const cell = "border-top:1px solid #e6e6e6;vertical-align:top;";
    const itemRows = order.lines.map((l) => {
      const addOns = l.addOns.length
        ? `<div style="margin-top:4px;color:#555555;font-size:13px;">${l.addOns
          .map((a) => `+ ${e(a.name)} <span style="color:#888888;">(${e(m(a.cents))})</span>`).join("<br>")}</div>`
        : "";
      return `<tr>
        <td style="padding:12px 8px 12px 0;${cell}font-weight:700;white-space:nowrap;">${l.quantity} &times;</td>
        <td style="padding:12px 8px;${cell}"><div style="font-weight:600;">${e(l.name)}</div><div style="color:#666666;font-size:13px;">${e(m(l.unitCents))} each</div>${addOns}</td>
        <td style="padding:12px 0 12px 8px;${cell}text-align:right;white-space:nowrap;font-weight:600;">${e(m(l.lineCents))}</td>
      </tr>`;
    }).join("");

    const html = `<div style="margin:0;padding:24px 12px;background:#f2f2f2;${font}color:#111111;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;${font}">
  <tr><td style="padding:28px 28px 8px;">
    <div style="font-size:13px;color:#666666;text-transform:uppercase;letter-spacing:.08em;">${e(BRAND)} &middot; New order</div>
    <div style="margin:10px 0 4px;display:inline-block;padding:10px 16px;border:2px dashed #111111;border-radius:10px;font-family:Consolas,Menlo,monospace;font-size:26px;font-weight:700;letter-spacing:.08em;">${e(order.orderCode)}</div>
    <div style="font-size:13px;color:#666666;">Placed ${e(placedText)}</div>
  </td></tr>
  <tr><td style="padding:20px 28px 4px;">
    <div style="font-size:16px;font-weight:700;margin-bottom:8px;">Customer</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;">
      ${row("Name", e(name))}
      ${row("Email", `<a href="${e(links.email)}" style="color:#111111;">${e(contact.email)}</a>`)}
      ${row("Phone", `<a href="${e(links.call)}" style="color:#111111;">${e(contact.phone)}</a>`)}
      ${row("Location", e(location))}
    </table>
  </td></tr>
  <tr><td style="padding:16px 28px 8px;">
    <div style="font-size:16px;font-weight:700;margin-bottom:10px;">Contact the customer</div>
    ${button(links.email, "Reply by email", true)}${button(links.call, "Call")}${button(links.sms, "Text (SMS)")}${links.whatsapp ? button(links.whatsapp, "WhatsApp") : ""}
    <div style="font-size:13px;color:#666666;margin-top:2px;">Or just hit Reply: it goes to ${e(contact.email)}.</div>
  </td></tr>
  <tr><td style="padding:20px 28px 8px;">
    <div style="font-size:16px;font-weight:700;margin-bottom:4px;">Order (${e(dishes)})</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;">
      ${itemRows}
      <tr><td></td><td style="padding:12px 8px 2px;border-top:1px solid #e6e6e6;color:#666666;">Subtotal</td><td style="padding:12px 0 2px;border-top:1px solid #e6e6e6;text-align:right;white-space:nowrap;">${e(m(subtotal))}</td></tr>
      ${shipping ? `<tr><td></td><td style="padding:2px 8px;color:#666666;">Shipping</td><td style="padding:2px 0;text-align:right;">${e(m(shipping))}</td></tr>` : ""}
      <tr><td></td><td style="padding:6px 8px 0;font-weight:700;font-size:17px;">Total <span style="font-weight:400;font-size:13px;color:#666666;">(pay at pickup)</span></td><td style="padding:6px 0 0;text-align:right;font-weight:700;font-size:17px;white-space:nowrap;">${e(m(order.totalCents))}</td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:20px 28px 28px;">
    <div style="padding:14px 16px;background:#f2f2f2;border-radius:10px;font-size:14px;line-height:1.5;">
      <strong>At pickup:</strong> the customer gives the code <strong>${e(order.orderCode)}</strong> and the last 4 digits of their phone (<strong>${e(last4)}</strong>).
    </div>
  </td></tr>
</table>
</div>`;

    return {
      subject,
      message_html: html,
      message_text: text,
      order_code: order.orderCode,
      customer_name: name,
      first_name: contact.firstName || "",
      customer_email: contact.email || "",
      customer_phone: contact.phone || "",
      location,
      item_count: String(itemCount),
      total: m(order.totalCents),
      items_text: itemsText,
      placed_at: placedText,
      email_link: links.email,
      call_link: links.call,
      sms_link: links.sms,
      whatsapp_link: links.whatsapp,
    };
  }

  /** Sends through EmailJS. Never throws; resolves { sent, reason? }. */
  async function send(params, settings) {
    const s = settings || (window.API_CONFIG && window.API_CONFIG.emailjs) || {};
    if (!s.publicKey || !s.serviceId || !s.templateId) {
      return { sent: false, reason: "EmailJS isn't set up (data/apiConfig.js -> emailjs)" };
    }
    const body = JSON.stringify({ service_id: s.serviceId, template_id: s.templateId, user_id: s.publicKey, template_params: params });
    try {
      const response = await fetch(EMAILJS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: body.length < 60000, // finishes even while the page moves on (browsers cap this at 64 KB)
        body,
      });
      if (response.ok) return { sent: true };
      return { sent: false, reason: `EmailJS HTTP ${response.status}: ${await response.text().catch(() => "")}` };
    } catch (err) {
      return { sent: false, reason: err && err.message ? err.message : String(err) };
    }
  }

  window.OrderEmail = { buildParams, send, contactLinks };
})();
