// ==================================================================
// validate.ts – Check the shape of the request and clean it (steps 1–2)
// ------------------------------------------------------------------
// The browser sends (pickup-contact.js):
//   {
//     requestId: "uuid",                  // same id on a retry = same order
//     contact: { firstName, lastName, country, stateTown, email, phone },
//     items: [ { productId, quantity, selectedAddOnIds: [] } ]
//   }
// Prices and names are NEVER taken from the browser: pricing.ts looks
// them up in the database.
//
// checkAndClean() (place-order) returns either the cleaned request, or the
// problems keyed by field ("contact.email", "items", ...) for a 400 reply.
// checkCart() (quote-cart) checks only { items } and keeps every line in
// its own position (no merging), so each price matches its cart line.
// ==================================================================

import { cleanEmail, cleanPhone, cleanText, phoneDigits } from "./clean.ts";

export interface Contact {
  firstName: string;
  lastName: string;
  country: string;
  stateTown: string;
  email: string;
  phone: string; // digits, optional leading "+"
}

export interface CartLine {
  productId: string;
  quantity: number;
  selectedAddOnIds: string[]; // no duplicates, sorted
}

export interface OrderRequest {
  requestId: string;
  contact: Contact;
  items: CartLine[];
}

export type CheckResult =
  | { ok: true; value: OrderRequest }
  | { ok: false; message: string; fields: Record<string, string> };

export const LIMITS = {
  maxLines: 30,          // different dishes / add-on combinations
  maxQuantity: 20,       // per line (same as the cart)
  maxAddOnsPerLine: 20,
  text: { firstName: 60, lastName: 60, country: 60, stateTown: 80, email: 254 },
} as const;

const ID = /^[a-z0-9-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/; // same rule as the form

const LABELS: Record<keyof typeof LIMITS.text, string> = {
  firstName: "first name",
  lastName: "last name",
  country: "country",
  stateTown: "state or town",
  email: "email address",
};

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function checkAndClean(body: unknown): CheckResult {
  const fields: Record<string, string> = {};
  const fail = (message: string): CheckResult => ({ ok: false, message, fields });

  if (!isObject(body)) return fail("The order could not be read. Please try again.");

  // ----- request id -----
  const requestId = typeof body.requestId === "string" ? body.requestId.toLowerCase() : "";
  if (!UUID.test(requestId)) fields.requestId = "Missing or invalid request id.";

  // ----- contact -----
  const raw = isObject(body.contact) ? body.contact : {};
  const contact: Contact = {
    firstName: cleanText(raw.firstName),
    lastName: cleanText(raw.lastName),
    country: cleanText(raw.country),
    stateTown: cleanText(raw.stateTown),
    email: cleanEmail(raw.email),
    phone: cleanPhone(raw.phone),
  };
  (Object.keys(LIMITS.text) as (keyof typeof LIMITS.text)[]).forEach((name) => {
    const value = contact[name];
    const max = LIMITS.text[name];
    if (!value) fields[`contact.${name}`] = `Please enter your ${LABELS[name]}.`;
    else if (value.length > max) fields[`contact.${name}`] = `Your ${LABELS[name]} is too long (${max} characters at most).`;
  });
  if (contact.email && !fields["contact.email"] && !EMAIL.test(contact.email)) {
    fields["contact.email"] = "Please enter a valid email address, for example name@example.com.";
  }
  const digits = phoneDigits(contact.phone);
  if (digits === 0) fields["contact.phone"] = "Please enter your phone number.";
  else if (digits < 7 || digits > 15) fields["contact.phone"] = "Please enter a valid phone number with 7 to 15 digits.";

  // ----- items -----
  const items = checkItems(body.items, fields, { merge: true, allowEmpty: false });

  if (Object.keys(fields).length > 0) {
    return fail("Some details need fixing before we can place your order.");
  }
  return { ok: true, value: { requestId, contact, items } };
}

// ----- items (shared) -----
// merge: same dish + same add-ons -> one line (place-order).
function checkItems(
  value: unknown,
  fields: Record<string, string>,
  opts: { merge: boolean; allowEmpty: boolean },
): CartLine[] {
  const rawItems = Array.isArray(value) ? value : null;
  const items: CartLine[] = [];
  if (!rawItems) {
    fields.items = "Your cart could not be read.";
    return items;
  }
  if (rawItems.length === 0) {
    if (!opts.allowEmpty) fields.items = "Your cart is empty.";
    return items;
  }
  if (rawItems.length > LIMITS.maxLines) {
    fields.items = `An order can have at most ${LIMITS.maxLines} different items.`;
    return items;
  }

  const byKey = new Map<string, CartLine>();
  rawItems.forEach((line, i) => {
    const where = `items.${i}`;
    if (!isObject(line)) { fields[where] = "Invalid cart line."; return; }

    const productId = typeof line.productId === "string" ? line.productId : "";
    if (!ID.test(productId)) { fields[`${where}.productId`] = "Invalid dish id."; return; }

    const quantity = line.quantity;
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > LIMITS.maxQuantity) {
      fields[`${where}.quantity`] = `Quantity must be a whole number from 1 to ${LIMITS.maxQuantity}.`;
      return;
    }

    const rawAddOns = line.selectedAddOnIds ?? [];
    if (!Array.isArray(rawAddOns) || rawAddOns.length > LIMITS.maxAddOnsPerLine ||
        !rawAddOns.every((id) => typeof id === "string" && ID.test(id))) {
      fields[`${where}.selectedAddOnIds`] = "Invalid add-ons.";
      return;
    }
    const selectedAddOnIds = [...new Set(rawAddOns as string[])].sort();

    if (opts.merge) {
      const key = `${productId}|${selectedAddOnIds.join(",")}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.quantity += quantity;
        if (existing.quantity > LIMITS.maxQuantity) {
          fields[where] = `You can order at most ${LIMITS.maxQuantity} of the same dish with the same add-ons.`;
        }
        return;
      }
      const cleanLine = { productId, quantity, selectedAddOnIds };
      byKey.set(key, cleanLine);
      items.push(cleanLine);
    } else {
      items.push({ productId, quantity, selectedAddOnIds });
    }
  });
  return items;
}

// ----- quote-cart -----
export type CartCheckResult =
  | { ok: true; items: CartLine[] }
  | { ok: false; message: string; fields: Record<string, string> };

/** quote-cart: { items } only. An empty cart is allowed (all totals 0). */
export function checkCart(body: unknown): CartCheckResult {
  const fields: Record<string, string> = {};
  if (!isObject(body)) return { ok: false, message: "The cart could not be read.", fields };
  const items = checkItems(body.items, fields, { merge: false, allowEmpty: true });
  if (Object.keys(fields).length > 0) return { ok: false, message: "The cart could not be read.", fields };
  return { ok: true, items };
}
