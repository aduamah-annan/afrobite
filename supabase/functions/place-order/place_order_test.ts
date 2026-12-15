// ==================================================================
// place_order_test.ts – Tests for cleaning, validation, pricing and codes
// ------------------------------------------------------------------
// Uses only node:test / node:assert, so it runs in both:
//   node --test supabase/functions/place-order/      (Node 23.6+)
//   deno test supabase/functions/place-order/
// (index.ts is not imported: it needs the database.)
// ==================================================================

import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanEmail, cleanPhone, cleanText } from "../_shared/clean.ts";
import { checkAndClean, type OrderRequest } from "../_shared/validate.ts";
import { priceOrder, type Menu } from "../_shared/pricing.ts";
import { CODE_ALPHABET, CODE_PATTERN, newOrderCode } from "./order-code.ts";

const REQUEST_ID = "0b6f2a4e-3c1d-4e5f-9a7b-1c2d3e4f5a6b";
const goodBody = () => ({
  requestId: REQUEST_ID,
  contact: {
    firstName: "Ama", lastName: "Mensah", country: "Ghana", stateTown: "Accra",
    email: "ama@example.com", phone: "+233 24 123 4567",
  },
  items: [{ productId: "jollof-rice", quantity: 1, selectedAddOnIds: ["shito", "boiled-egg"] }],
});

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

const valid = (body: unknown): OrderRequest => {
  const result = checkAndClean(body);
  if (!result.ok) throw new Error(JSON.stringify(result.fields));
  return result.value;
};

// ----- clean.ts -----
test("cleanText trims, collapses spaces and removes invisible characters", () => {
  assert.equal(cleanText("  Ama \n\t Mensah\u200B "), "Ama Mensah");
  assert.equal(cleanText("Kwame\u0000"), "Kwame");
  assert.equal(cleanText(42), "");
  assert.equal(cleanText("Côte d'Ivoire"), "Côte d'Ivoire"); // spelling untouched
});

test("cleanEmail lowercases and removes spaces", () => {
  assert.equal(cleanEmail("  Ama.Mensah@Example.COM "), "ama.mensah@example.com");
});

test("cleanPhone keeps digits and a leading +", () => {
  assert.equal(cleanPhone("+233 (24) 123-4567"), "+233241234567");
  assert.equal(cleanPhone("024 123 4567"), "0241234567");
});

// ----- validate.ts -----
test("a good request passes and is cleaned", () => {
  const body = goodBody();
  body.contact.firstName = "  Ama  ";
  body.contact.email = "AMA@Example.com";
  const value = valid(body);
  assert.equal(value.contact.firstName, "Ama");
  assert.equal(value.contact.email, "ama@example.com");
  assert.equal(value.contact.phone, "+233241234567");
  assert.deepEqual(value.items[0].selectedAddOnIds, ["boiled-egg", "shito"]); // sorted
});

test("missing and bad contact fields are reported by field", () => {
  const body = goodBody();
  body.contact.firstName = "   ";
  body.contact.email = "not-an-email";
  body.contact.phone = "12";
  const result = checkAndClean(body);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.ok(result.fields["contact.firstName"]);
  assert.ok(result.fields["contact.email"]);
  assert.ok(result.fields["contact.phone"]);
});

test("text that is too long is refused, not cut", () => {
  const body = goodBody();
  body.contact.lastName = "x".repeat(61);
  const result = checkAndClean(body);
  assert.equal(result.ok, false);
});

test("bad request id, empty cart and bad quantities are refused", () => {
  assert.equal(checkAndClean({ ...goodBody(), requestId: "abc" }).ok, false);
  assert.equal(checkAndClean({ ...goodBody(), items: [] }).ok, false);
  for (const quantity of [0, 21, 1.5, "2"]) {
    const body = goodBody() as Record<string, unknown>;
    body.items = [{ productId: "jollof-rice", quantity, selectedAddOnIds: [] }];
    assert.equal(checkAndClean(body).ok, false, `quantity ${quantity}`);
  }
  assert.equal(checkAndClean(null).ok, false);
  assert.equal(checkAndClean("hello").ok, false);
});

test("bad ids are refused (no SQL or HTML can get in)", () => {
  const body = goodBody() as Record<string, unknown>;
  body.items = [{ productId: "jollof'; drop table orders;--", quantity: 1, selectedAddOnIds: [] }];
  assert.equal(checkAndClean(body).ok, false);
  body.items = [{ productId: "jollof-rice", quantity: 1, selectedAddOnIds: ["<b>shito</b>"] }];
  assert.equal(checkAndClean(body).ok, false);
});

test("duplicate add-ons merge, and identical lines merge their quantities", () => {
  const body = goodBody() as Record<string, unknown>;
  body.items = [
    { productId: "jollof-rice", quantity: 2, selectedAddOnIds: ["shito", "shito"] },
    { productId: "jollof-rice", quantity: 3, selectedAddOnIds: ["shito"] },
    { productId: "jollof-rice", quantity: 1, selectedAddOnIds: [] },
  ];
  const value = valid(body);
  assert.equal(value.items.length, 2);
  assert.deepEqual(value.items[0], { productId: "jollof-rice", quantity: 5, selectedAddOnIds: ["shito"] });
});

test("merged lines may not go over 20", () => {
  const body = goodBody() as Record<string, unknown>;
  body.items = [
    { productId: "jollof-rice", quantity: 15, selectedAddOnIds: [] },
    { productId: "jollof-rice", quantity: 6, selectedAddOnIds: [] },
  ];
  assert.equal(checkAndClean(body).ok, false);
});

// ----- pricing.ts -----
test("prices come from the menu: (dish + add-ons) × quantity", () => {
  const value = valid({
    ...goodBody(),
    items: [
      { productId: "jollof-rice", quantity: 1, selectedAddOnIds: ["shito", "boiled-egg"] },
      { productId: "banku-tilapia", quantity: 2, selectedAddOnIds: ["shito"] },
    ],
  });
  const result = priceOrder(value.items, menu(), 0);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const [jollof, banku] = result.order.lines;
  assert.equal(jollof.lineTotalCents, 1299 + 150 + 100);     // 1549
  assert.deepEqual(jollof.addons.map((a) => a.addonName), ["Shito", "Boiled egg"]); // menu order
  assert.equal(banku.lineTotalCents, (1099 + 150) * 2);      // 2498
  assert.equal(result.order.subtotalCents, 1549 + 2498);
  assert.equal(result.order.totalCents, 1549 + 2498);
  assert.equal(result.order.itemCount, 3);
});

test("shipping is added to the total", () => {
  const result = priceOrder(valid(goodBody()).items, menu(), 500);
  assert.equal(result.ok && result.order.totalCents, 1549 + 500);
});

test("sold-out dishes, unknown dishes and wrong add-ons are refused", () => {
  const check = (productId: string, selectedAddOnIds: string[]) => {
    const result = priceOrder([{ productId, quantity: 1, selectedAddOnIds }], menu());
    assert.equal(result.ok, false, `${productId} ${selectedAddOnIds}`);
    return result.ok ? "" : result.problems[0].message;
  };
  assert.match(check("fufu-light-soup", []), /sold out/);
  assert.match(check("pizza", []), /no longer on the menu/);
  assert.match(check("banku-tilapia", ["boiled-egg"]), /no longer offered/); // not offered with banku
  assert.match(check("jollof-rice", ["fried-plantain"]), /no longer available/); // add-on sold out
  assert.match(check("jollof-rice", ["caviar"]), /no longer offered/);       // unknown add-on
});

// ----- order-code.ts -----
test("order codes look like AFB-XXXXX with no lookalike characters", () => {
  for (let i = 0; i < 500; i++) {
    const code = newOrderCode();
    assert.match(code, CODE_PATTERN);
    assert.doesNotMatch(code.slice(4), /[O0I1]/);
  }
  assert.equal(CODE_ALPHABET.length, 32);
  assert.equal(new Set(CODE_ALPHABET).size, 32);
  assert.equal(newOrderCode((b) => b.fill(0)), "AFB-AAAAA");
  assert.equal(newOrderCode((b) => b.fill(255)), "AFB-99999");
});
