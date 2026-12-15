// ==================================================================
// quote_test.ts – Tests for quote-cart's checking and pricing
//   node --test supabase/functions/_shared/quote_test.ts   (or deno test)
// ==================================================================

import { test } from "node:test";
import assert from "node:assert/strict";
import { checkCart } from "./validate.ts";
import { priceOrder, quoteCart, type Menu } from "./pricing.ts";

const menu = (): Menu => ({
  products: new Map([
    ["jollof-rice", { id: "jollof-rice", name: "Jollof Rice", priceCents: 1299, isAvailable: true, addonIds: ["fried-plantain", "shito", "boiled-egg"] }],
    ["banku-tilapia", { id: "banku-tilapia", name: "Banku & Tilapia", priceCents: 1099, isAvailable: true, addonIds: ["shito"] }],
    ["fufu-light-soup", { id: "fufu-light-soup", name: "Fufu & Light Soup", priceCents: 1500, isAvailable: false, addonIds: [] }],
  ]),
  addons: new Map([
    ["shito", { id: "shito", name: "Shito", priceCents: 150, isAvailable: true }],
    ["boiled-egg", { id: "boiled-egg", name: "Boiled egg", priceCents: 100, isAvailable: true }],
    ["fried-plantain", { id: "fried-plantain", name: "Fried plantain", priceCents: 250, isAvailable: false }],
  ]),
});

const items = (list: unknown[]) => {
  const result = checkCart({ items: list });
  if (!result.ok) throw new Error(JSON.stringify(result.fields));
  return result.items;
};

test("checkCart keeps every line in its place (no merging)", () => {
  const lines = items([
    { productId: "jollof-rice", quantity: 1, selectedAddOnIds: ["shito"] },
    { productId: "jollof-rice", quantity: 2, selectedAddOnIds: ["shito", "shito"] },
  ]);
  assert.equal(lines.length, 2);
  assert.deepEqual(lines[1], { productId: "jollof-rice", quantity: 2, selectedAddOnIds: ["shito"] });
});

test("checkCart allows an empty cart but refuses bad input", () => {
  assert.equal(checkCart({ items: [] }).ok, true);
  assert.equal(checkCart({}).ok, false);
  assert.equal(checkCart(null).ok, false);
  assert.equal(checkCart({ items: [{ productId: "jollof-rice", quantity: 0 }] }).ok, false);
  assert.equal(checkCart({ items: [{ productId: "Bad Id", quantity: 1 }] }).ok, false);
});

test("quoteCart: same numbers as priceOrder when everything is available", () => {
  const cart = items([
    { productId: "jollof-rice", quantity: 1, selectedAddOnIds: ["shito", "boiled-egg"] },
    { productId: "banku-tilapia", quantity: 2, selectedAddOnIds: ["shito"] },
  ]);
  const quote = quoteCart(cart, menu());
  const order = priceOrder(cart, menu());
  assert.ok(order.ok);
  if (!order.ok) return;
  assert.equal(quote.subtotalCents, order.order.subtotalCents);
  assert.equal(quote.totalCents, order.order.totalCents);
  assert.equal(quote.itemCount, 3);
  assert.equal(quote.lines[0].line?.addonsCents, 250);
  assert.equal(quote.lines[0].line?.lineTotalCents, 1549);
  assert.equal(quote.lines[1].line?.lineTotalCents, 2498);
  assert.deepEqual(quote.problems, []);
});

test("quoteCart: a sold-out dish is flagged by index and left out of the totals", () => {
  const quote = quoteCart(items([
    { productId: "jollof-rice", quantity: 1, selectedAddOnIds: [] },
    { productId: "fufu-light-soup", quantity: 2, selectedAddOnIds: [] },
  ]), menu(), 500);
  assert.equal(quote.lines[1].available, false);
  assert.equal(quote.lines[1].line, null);
  assert.equal(quote.subtotalCents, 1299);
  assert.equal(quote.totalCents, 1299 + 500);
  assert.equal(quote.itemCount, 1);
  assert.equal(quote.problems.length, 1);
  assert.equal(quote.problems[0].index, 1);
  assert.match(quote.problems[0].message, /sold out/);
});

test("quoteCart: an unavailable add-on is flagged, the dish is priced without it", () => {
  const quote = quoteCart(items([
    { productId: "jollof-rice", quantity: 2, selectedAddOnIds: ["fried-plantain", "shito"] },
  ]), menu());
  assert.equal(quote.lines[0].available, true);
  assert.equal(quote.lines[0].line?.lineTotalCents, (1299 + 150) * 2);
  assert.equal(quote.problems[0].addonId, "fried-plantain");
  // place-order refuses the same cart outright
  assert.equal(priceOrder(items([{ productId: "jollof-rice", quantity: 2, selectedAddOnIds: ["fried-plantain", "shito"] }]), menu()).ok, false);
});

test("quoteCart: nothing orderable -> zero, and no shipping", () => {
  const quote = quoteCart(items([{ productId: "fufu-light-soup", quantity: 1, selectedAddOnIds: [] }]), menu(), 500);
  assert.equal(quote.totalCents, 0);
  assert.equal(quoteCart([], menu(), 500).totalCents, 0);
});
