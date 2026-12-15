// ==================================================================
// quote-cart – Supabase Edge Function (Deno): a PRICE CHECK, saves nothing
// ------------------------------------------------------------------
// POST https://<project>.supabase.co/functions/v1/quote-cart
// Called by components/cart-quote/cart-quote.js on the customize-meal,
// checkout and pickup pages, ~0.3 s after the customer stops changing the
// cart. The page shows its own estimate at once; this reply replaces it.
//
// Request:  { items: [ { productId, quantity, selectedAddOnIds } ] }
//           (same lines as place-order; prices are never sent)
// Reply 200:
//   {
//     currency, itemCount, subtotalCents, shippingCents, totalCents,
//     lines: [ { index, available, unitPriceCents, addonsCents,
//                addons: [ { addonId, priceCents } ], quantity, lineTotalCents } ],
//     problems: [ { index, productId, addonId?, message } ]
//   }
//   lines[i] is the cart line sent at position i. A dish that can't be
//   ordered (sold out / off the menu) has available: false, its amounts
//   are null and it is left out of the totals. A missing add-on keeps the
//   line, priced without it. Each problem names its line by index.
// Errors: 400 { error: "invalid", message, fields } · 405 · 413 · 500
//
// Uses the SAME pricing code as place-order (_shared/pricing.ts), so the
// cart pages and the final order always agree.
// ==================================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import { checkCart } from "../_shared/validate.ts";
import { quoteCart } from "../_shared/pricing.ts";
import { loadMenu } from "../_shared/menu.ts";
import { readJson, reply } from "../_shared/http.ts";
import { CURRENCY, SHIPPING_CENTS } from "../_shared/settings.ts";

const MAX_BODY_BYTES = 20_000;

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);

Deno.serve(async (req) => {
  const read = await readJson(req, MAX_BODY_BYTES);
  if ("error" in read) return read.error;

  const checked = checkCart(read.body);
  if (!checked.ok) return reply(req, 400, { error: "invalid", message: checked.message, fields: checked.fields });
  const { items } = checked;

  try {
    const productIds = [...new Set(items.map((i) => i.productId))];
    const addonIds = [...new Set(items.flatMap((i) => i.selectedAddOnIds))];
    const quote = quoteCart(items, await loadMenu(supabase, productIds, addonIds), SHIPPING_CENTS);

    return reply(req, 200, {
      currency: CURRENCY,
      itemCount: quote.itemCount,
      subtotalCents: quote.subtotalCents,
      shippingCents: quote.shippingCents,
      totalCents: quote.totalCents,
      lines: quote.lines.map(({ index, available, line }) => ({
        index,
        available,
        unitPriceCents: line ? line.unitPriceCents : null,
        addonsCents: line ? line.addonsCents : null,
        addons: line ? line.addons.map((a) => ({ addonId: a.addonId, priceCents: a.priceCents })) : [],
        quantity: items[index].quantity,
        lineTotalCents: line ? line.lineTotalCents : null,
      })),
      problems: quote.problems,
    });
  } catch (err) {
    console.error("quote-cart failed", err);
    return reply(req, 500, { error: "server", message: "Prices couldn't be checked right now." });
  }
});
