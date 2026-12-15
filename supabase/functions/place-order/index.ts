// ==================================================================
// place-order – Supabase Edge Function (Deno)
// ------------------------------------------------------------------
// POST https://<project>.supabase.co/functions/v1/place-order
// Called by pickup-contact.js when the customer clicks "confirm your order".
//
//   1. CHECK the shape        _shared/validate.ts
//   2. CLEAN the text         _shared/clean.ts (via validate.ts)
//   3. VERIFY against menu    _shared/pricing.ts, menu from _shared/menu.ts
//   4. PRICE it (server side) _shared/pricing.ts (same maths as quote-cart)
//   5. MAKE the order code    order-code.ts
//   6. SAVE, all or nothing   SQL function public.place_order
//
// Replies (JSON):
//   201 { orderCode, currency, subtotalCents, shippingCents, totalCents, itemCount, phoneLast4 }
//   200 the same, when this requestId was already placed (double click / retry)
//   400 { error: "invalid", message, fields }       fix the form / cart
//   409 { error: "unavailable", message, problems } sold out or off the menu
//   405 / 413 / 500 { error, message }
//
// Secrets (set by Supabase automatically): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Optional secret: ALLOWED_ORIGINS (see _shared/http.ts)
// The owner is emailed by the website (EmailJS, components/order-email)
// after this function replies.
// ==================================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import { checkAndClean } from "../_shared/validate.ts";
import { priceOrder } from "../_shared/pricing.ts";
import { loadMenu } from "../_shared/menu.ts";
import { readJson, reply } from "../_shared/http.ts";
import { CURRENCY, SHIPPING_CENTS } from "../_shared/settings.ts";
import { newOrderCode } from "./order-code.ts";

const MAX_BODY_BYTES = 20_000;
const MAX_CODE_TRIES = 5;

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);

const SERVER_ERROR = { error: "server", message: "Sorry, we couldn't place your order right now. Please try again in a moment." };

function toReply(saved: Record<string, unknown>) {
  return {
    orderCode: saved.order_code,
    currency: saved.currency,
    subtotalCents: saved.subtotal_cents,
    shippingCents: saved.shipping_cents,
    totalCents: saved.total_cents,
    itemCount: saved.item_count,
    phoneLast4: String(saved.phone ?? "").slice(-4),
  };
}

Deno.serve(async (req) => {
  const read = await readJson(req, MAX_BODY_BYTES);
  if ("error" in read) return read.error;

  // ----- 1–2. check + clean -----
  const checked = checkAndClean(read.body);
  if (!checked.ok) return reply(req, 400, { error: "invalid", message: checked.message, fields: checked.fields });
  const { requestId, contact, items } = checked.value;

  try {
    // ----- 3–4. verify against the menu + price -----
    const productIds = [...new Set(items.map((i) => i.productId))];
    const addonIds = [...new Set(items.flatMap((i) => i.selectedAddOnIds))];
    const priced = priceOrder(items, await loadMenu(supabase, productIds, addonIds), SHIPPING_CENTS);
    if (!priced.ok) {
      return reply(req, 409, { error: "unavailable", message: priced.problems[0].message, problems: priced.problems });
    }
    const order = priced.order;

    const payload = {
      request_id: requestId,
      first_name: contact.firstName,
      last_name: contact.lastName,
      country: contact.country,
      state_town: contact.stateTown,
      email: contact.email,
      phone: contact.phone,
      currency: CURRENCY,
      subtotal_cents: order.subtotalCents,
      shipping_cents: order.shippingCents,
      total_cents: order.totalCents,
      item_count: order.itemCount,
      items: order.lines.map((line) => ({
        product_id: line.productId,
        product_name: line.productName,
        unit_price_cents: line.unitPriceCents,
        quantity: line.quantity,
        line_total_cents: line.lineTotalCents,
        addons: line.addons.map((a) => ({ addon_id: a.addonId, addon_name: a.addonName, price_cents: a.priceCents })),
      })),
    };

    // ----- 5–6. order code + save (new code if it is already used) -----
    for (let attempt = 0; attempt < MAX_CODE_TRIES; attempt++) {
      const { data, error } = await supabase.rpc("place_order", { p_order: { ...payload, order_code: newOrderCode() } });
      if (error) throw error;
      if (data?.status === "code_taken") continue;
      return reply(req, data.status === "replayed" ? 200 : 201, toReply(data));
    }
    throw new Error("could not find a free order code");
  } catch (err) {
    console.error("place-order failed", err); // visible in the Supabase dashboard logs
    return reply(req, 500, SERVER_ERROR);
  }
});
