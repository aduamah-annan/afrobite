// ==================================================================
// pricing.ts – Check a cart against the menu and price it
// ------------------------------------------------------------------
// Shared by both Edge Functions, so the cart pages and the order can
// never disagree:
//   priceOrder()  place-order: ANY problem refuses the whole order
//   quoteCart()   quote-cart:  prices what it can and lists the problems
//
// Pure functions: menu.ts loads the menu rows from the database and
// passes them in, so this file can be tested without a database.
//
// All money is in whole cents:
//   line total = (dish price + chosen add-ons) × quantity
//   subtotal   = sum of line totals;  total = subtotal + shipping
// ==================================================================

import type { CartLine } from "./validate.ts";

export interface MenuProduct {
  id: string;
  name: string;
  priceCents: number;
  isAvailable: boolean;
  addonIds: string[]; // add-ons this dish offers, in display order
}

export interface MenuAddon {
  id: string;
  name: string;
  priceCents: number;
  isAvailable: boolean;
}

export interface Menu {
  products: Map<string, MenuProduct>;
  addons: Map<string, MenuAddon>;
}

export interface PricedAddon {
  addonId: string;
  addonName: string;
  priceCents: number;
}

export interface PricedLine {
  productId: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
  addons: PricedAddon[];
  addonsCents: number;     // chosen add-ons, for ONE dish
  lineTotalCents: number;
}

export interface PricedOrder {
  lines: PricedLine[];
  itemCount: number; // total number of dishes
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

export interface Problem {
  index?: number;          // position of the line in the cart sent
  productId: string;
  addonId?: string;
  message: string;
}

export type PricingResult =
  | { ok: true; order: PricedOrder }
  | { ok: false; problems: Problem[] };

// ----- one line -----
// line: null when the dish itself can't be ordered (unknown / sold out).
// An add-on problem keeps the line, priced WITHOUT that add-on.
function priceLine(item: CartLine, menu: Menu): { line: PricedLine | null; problems: Problem[] } {
  const problems: Problem[] = [];
  const product = menu.products.get(item.productId);
  if (!product) {
    problems.push({
      productId: item.productId,
      message: "One dish in your cart is no longer on the menu. Please go back to your cart and remove it.",
    });
    return { line: null, problems };
  }
  if (!product.isAvailable) {
    problems.push({ productId: product.id, message: `${product.name} is sold out. Please remove it from your cart.` });
    return { line: null, problems };
  }

  const addons: PricedAddon[] = [];
  for (const addonId of item.selectedAddOnIds) {
    const addon = menu.addons.get(addonId);
    if (!addon || !product.addonIds.includes(addonId)) {
      problems.push({
        productId: product.id, addonId,
        message: `An extra chosen for ${product.name} is no longer offered. Please update your cart.`,
      });
    } else if (!addon.isAvailable) {
      problems.push({
        productId: product.id, addonId,
        message: `${addon.name} is no longer available for ${product.name}. Please update your cart.`,
      });
    } else {
      addons.push({ addonId: addon.id, addonName: addon.name, priceCents: addon.priceCents });
    }
  }

  // same order as on the menu
  addons.sort((a, b) => product.addonIds.indexOf(a.addonId) - product.addonIds.indexOf(b.addonId));
  const addonsCents = addons.reduce((sum, a) => sum + a.priceCents, 0);
  return {
    line: {
      productId: product.id,
      productName: product.name,
      unitPriceCents: product.priceCents,
      quantity: item.quantity,
      addons,
      addonsCents,
      lineTotalCents: (product.priceCents + addonsCents) * item.quantity,
    },
    problems,
  };
}

function totals(lines: PricedLine[], shippingCents: number) {
  const subtotalCents = lines.reduce((sum, line) => sum + line.lineTotalCents, 0);
  return {
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
  };
}

// ----- place-order: all or nothing -----
export function priceOrder(items: CartLine[], menu: Menu, shippingCents = 0): PricingResult {
  const problems: Problem[] = [];
  const lines: PricedLine[] = [];
  for (const item of items) {
    const result = priceLine(item, menu);
    problems.push(...result.problems);
    if (result.line && result.problems.length === 0) lines.push(result.line);
  }
  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, order: { lines, ...totals(lines, shippingCents) } };
}

// ----- quote-cart: price what can be ordered, list the rest -----
export interface QuoteLine {
  index: number;            // same position as in the cart sent
  available: boolean;       // false: the dish can't be ordered (not in the totals)
  line: PricedLine | null;
}

export interface Quote {
  lines: QuoteLine[];
  itemCount: number;
  subtotalCents: number;    // only the lines that can be ordered
  shippingCents: number;
  totalCents: number;
  problems: Problem[];      // each with the index of its line
}

export function quoteCart(items: CartLine[], menu: Menu, shippingCents = 0): Quote {
  const lines: QuoteLine[] = [];
  const problems: Problem[] = [];
  items.forEach((item, index) => {
    const result = priceLine(item, menu);
    lines.push({ index, available: !!result.line, line: result.line });
    result.problems.forEach((p) => problems.push({ ...p, index }));
  });
  const priced = lines.map((l) => l.line).filter((l): l is PricedLine => l !== null);
  // nothing can be ordered: no shipping either
  return { lines, ...totals(priced, priced.length ? shippingCents : 0), problems };
}
