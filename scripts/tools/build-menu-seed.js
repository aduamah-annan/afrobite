/* ==================================================================
   build-menu-seed.js – Import a menu from data/catalog.js into the database
   ------------------------------------------------------------------
   The DATABASE owns the menu: the website reads it from there, and admins
   change it on admin.html. data/catalog.js is only the file you IMPORT a
   menu from (same shape as before; check it with node data/validateCatalog.js).

   Two modes:

     node scripts/tools/build-menu-seed.js
       -> supabase/seed.sql: ADDS dishes, add-ons, links and reviews that
          are not in the database yet. Never changes or removes anything,
          so admins' edits are safe. Loaded by:
            npx supabase@latest db push --remote --include-seed

     node scripts/tools/build-menu-seed.js --replace
       -> supabase/menu-replace.sql: makes the database menu EXACTLY match
          catalog.js (updates everything, removes dishes/add-ons/reviews not
          in the file). Use it for a brand-new menu, e.g. the real
          restaurant's. Admins' edits are overwritten. Past orders are safe
          (they keep their own copy of names and prices). Run it with:
            npx supabase@latest db query --remote --file supabase/menu-replace.sql
   ================================================================== */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const replace = process.argv.includes("--replace");
const root = path.resolve(__dirname, "..", "..");
const source = fs.readFileSync(path.join(root, "data", "catalog.js"), "utf8");
const sandbox = { window: {} };
vm.runInNewContext(source, sandbox, { filename: "catalog.js" });
const catalog = sandbox.window.CATALOG;
if (!catalog || !Array.isArray(catalog.products) || !Array.isArray(catalog.addOns)) {
  console.error("data/catalog.js did not define window.CATALOG with products and addOns.");
  process.exit(1);
}
const reviews = Array.isArray(catalog.reviews) ? catalog.reviews : [];

// ----- checks (the database would refuse these anyway) -----
const ID = /^[a-z0-9-]{1,64}$/;
const problems = [];
const productIds = new Set(catalog.products.map((p) => p.id));
const addOnIds = new Set(catalog.addOns.map((a) => a.id));
for (const item of [...catalog.products, ...catalog.addOns]) {
  if (!ID.test(item.id)) problems.push(`bad id "${item.id}"`);
  if (!Number.isInteger(item.price) || item.price < 0) problems.push(`${item.id}: price must be whole cents >= 0`);
  if (!item.name) problems.push(`${item.id}: missing name`);
}
for (const p of catalog.products) {
  for (const id of p.addOnIds || []) if (!addOnIds.has(id)) problems.push(`${p.id}: unknown add-on "${id}"`);
}
for (const r of reviews) {
  if (!ID.test(r.id)) problems.push(`review: bad id "${r.id}"`);
  if (!productIds.has(r.productId)) problems.push(`review ${r.id}: unknown dish "${r.productId}"`);
}
if (problems.length) {
  console.error("Fix data/catalog.js first:\n  " + problems.join("\n  "));
  process.exit(1);
}

// ----- SQL values -----
const q = (text) => (text == null ? "null" : `'${String(text).replace(/'/g, "''")}'`);
const bool = (v) => (v === false ? "false" : "true");
const arr = (list) => `array[${(list || []).map(q).join(", ")}]::text[]`;
const json = (value) => `${q(JSON.stringify(value))}::jsonb`;
const int = (n) => String(Math.round(Number(n) || 0));
const list = (ids) => ids.map(q).join(", ");

const productRow = (p) => `  (${[
  q(p.id), q(p.name), q(p.shortDescription || ""), q(p.description || ""), arr(p.longDescription),
  int(p.price), q(p.priceLabel || null), json(p.photos || []), q(p.category || ""), arr(p.tags),
  arr(p.ingredients), bool(p.isAvailable), p.isFeatured ? "true" : "false", int(p.orderCount), int(p.sortOrder),
].join(", ")})`;
const PRODUCT_COLS = "id, name, short_description, description, long_description, price_cents, price_label, photos, category, tags, ingredients, is_available, is_featured, order_count, sort_order";

const addonRow = (a, i) => `  (${[
  q(a.id), q(a.name), q(a.description || null), int(a.price), a.photo ? json(a.photo) : "null", bool(a.isAvailable), String(i + 1),
].join(", ")})`;
const ADDON_COLS = "id, name, description, price_cents, photo, is_available, sort_order";

const links = [];
for (const p of catalog.products) (p.addOnIds || []).forEach((id, i) => links.push(`  (${q(p.id)}, ${q(id)}, ${i + 1})`));

const reviewRow = (r) => `  (${[
  q(r.id), q(r.productId), q(r.authorName), q(r.avatarUrl || ""), int(r.rating), q(r.text), q(r.date),
].join(", ")})`;
const REVIEW_COLS = "id, product_id, author_name, avatar_url, rating, text, date";

const updateAll = (cols) => cols.split(", ").filter((c) => c !== "id").map((c) => `  ${c} = excluded.${c}`).join(",\n");

function insert(table, cols, rows, conflict) {
  if (rows.length === 0) return `-- (no ${table})\n`;
  return `insert into public.${table} (${cols}) values\n${rows.join(",\n")}\n${conflict};\n`;
}

const header = (title) => `-- ==================================================================
-- ${title}
-- GENERATED from data/catalog.js by scripts/tools/build-menu-seed.js${replace ? " --replace" : ""}
-- Generated: ${new Date().toISOString()}
-- ${catalog.products.length} dishes, ${catalog.addOns.length} add-ons, ${links.length} dish/add-on links, ${reviews.length} reviews
-- ==================================================================
`;

let sql;
if (!replace) {
  sql = `${header("seed.sql – ADDS menu items that are not in the database yet (never overwrites)")}
begin;

${insert("products", PRODUCT_COLS, catalog.products.map(productRow), "on conflict (id) do nothing")}
${insert("addons", ADDON_COLS, catalog.addOns.map(addonRow), "on conflict (id) do nothing")}
${insert("product_addons", "product_id, addon_id, sort_order", links, "on conflict (product_id, addon_id) do nothing")}
${insert("reviews", REVIEW_COLS, reviews.map(reviewRow), "on conflict (id) do nothing")}
commit;
`;
} else {
  sql = `${header("menu-replace.sql – makes the database menu EXACTLY match catalog.js")}
begin;

-- dishes and add-ons: add or overwrite
${insert("products", PRODUCT_COLS, catalog.products.map(productRow), `on conflict (id) do update set\n${updateAll(PRODUCT_COLS)}`)}
${insert("addons", ADDON_COLS, catalog.addOns.map(addonRow), `on conflict (id) do update set\n${updateAll(ADDON_COLS)}`)}
-- which add-ons each dish offers: rebuilt
delete from public.product_addons where true;
${insert("product_addons", "product_id, addon_id, sort_order", links, "")}
-- reviews: add or overwrite, then remove the ones not in the file
${insert("reviews", REVIEW_COLS, reviews.map(reviewRow), `on conflict (id) do update set\n${updateAll(REVIEW_COLS)}`)}
delete from public.reviews where id not in (${reviews.length ? list(reviews.map((r) => r.id)) : "''"});

-- remove dishes and add-ons that are not in the file (past orders keep their own copy)
delete from public.products where id not in (${list(catalog.products.map((p) => p.id))});
delete from public.addons where id not in (${list(catalog.addOns.map((a) => a.id))});

commit;
`;
}

const out = path.join(root, "supabase", replace ? "menu-replace.sql" : "seed.sql");
fs.writeFileSync(out, sql);
console.log(`Wrote ${path.relative(root, out)}: ${catalog.products.length} dishes, ${catalog.addOns.length} add-ons, ${links.length} links, ${reviews.length} reviews.`);
