// ==================================================================
// menu.ts – Load the menu rows a cart needs (shared by both functions)
// ------------------------------------------------------------------
// Reads public.products, public.addons and public.product_addons with
// the server's service-role client. Only the dishes and add-ons in the
// cart are loaded.
// ==================================================================

import type { Menu } from "./pricing.ts";

// The few supabase-js calls used here (keeps this file free of the npm import)
interface Db {
  from(table: string): {
    select(columns: string): {
      in(column: string, values: string[]): PromiseLike<{ data: any[] | null; error: unknown }>;
    };
  };
}

export async function loadMenu(db: Db, productIds: string[], addonIds: string[]): Promise<Menu> {
  const menu: Menu = { products: new Map(), addons: new Map() };
  if (productIds.length === 0) return menu;

  const [products, links, addons] = await Promise.all([
    db.from("products").select("id, name, price_cents, is_available").in("id", productIds),
    db.from("product_addons").select("product_id, addon_id, sort_order").in("product_id", productIds),
    addonIds.length
      ? db.from("addons").select("id, name, price_cents, is_available").in("id", addonIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const error = products.error ?? links.error ?? addons.error;
  if (error) throw error;

  const offered = new Map<string, { id: string; order: number }[]>();
  for (const l of links.data ?? []) {
    const list = offered.get(l.product_id) ?? [];
    list.push({ id: l.addon_id, order: l.sort_order });
    offered.set(l.product_id, list);
  }

  for (const p of products.data ?? []) {
    menu.products.set(p.id, {
      id: p.id, name: p.name, priceCents: p.price_cents, isAvailable: p.is_available,
      addonIds: (offered.get(p.id) ?? []).sort((a, b) => a.order - b.order).map((a) => a.id),
    });
  }
  for (const a of addons.data ?? []) {
    menu.addons.set(a.id, { id: a.id, name: a.name, priceCents: a.price_cents, isAvailable: a.is_available });
  }
  return menu;
}
