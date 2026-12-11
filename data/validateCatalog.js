/* ==================================================================
   validateCatalog.js – Development-only checker for data/catalog.js
   ------------------------------------------------------------------
   Checks the catalog against the rules written at the top of
   data/catalog.js and lists every problem it finds. It never changes
   the data. Not loaded by any page.

   IN THE BROWSER (any page, dev tools console), after loading
   data/catalog.js and this file:
     validateCatalog(window.CATALOG)

   IN NODE (from the project folder):
     node data/validateCatalog.js

   Returns { errors: string[], warnings: string[] }.
     errors   = the data breaks a rule and WILL cause bugs: fix them.
     warnings = allowed, but probably a mistake (e.g. an unused add-on).
   ================================================================== */

(function (root) {
  "use strict";

  const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/; // lowercase-with-dashes
  const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
  const CURRENCY_PATTERN = /^[A-Z]{3}$/;           // ISO 4217, e.g. "USD"

  function validateCatalog(catalog, today = new Date()) {
    const errors = [];
    const warnings = [];
    const error = (msg) => errors.push(msg);
    const warn = (msg) => warnings.push(msg);

    const isText = (v) => typeof v === "string" && v.trim() !== "";
    const isCents = (v) => Number.isInteger(v) && v >= 0;
    const isTextList = (v) => Array.isArray(v) && v.every(isText);

    if (!catalog || typeof catalog !== "object") {
      error("The catalog is missing or is not an object (is data/catalog.js loaded?).");
      return { errors, warnings };
    }

    // Rule 5 / 7: no null or undefined anywhere, nothing that JSON can't hold.
    (function walk(value, path) {
      if (value === null) return error(`${path} is null: leave the field out instead.`);
      if (value === undefined) return error(`${path} is undefined: leave the field out instead.`);
      if (typeof value === "function") return error(`${path} is a function: the catalog must be plain data.`);
      if (typeof value === "number" && !Number.isFinite(value)) return error(`${path} is not a real number.`);
      if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${path}[${i}]`));
      if (typeof value === "object") Object.keys(value).forEach((k) => walk(value[k], `${path}.${k}`));
    })(catalog, "CATALOG");

    if (!Number.isInteger(catalog.schemaVersion) || catalog.schemaVersion < 1) error("schemaVersion must be a whole number (1 or more).");
    if (!CURRENCY_PATTERN.test(catalog.currency || "")) error(`currency must be a 3-letter code like "USD" (got ${JSON.stringify(catalog.currency)}).`);

    ["products", "addOns", "reviews"].forEach((list) => {
      if (!Array.isArray(catalog[list])) error(`${list} must be a list ([]).`);
    });
    const products = Array.isArray(catalog.products) ? catalog.products : [];
    const addOns = Array.isArray(catalog.addOns) ? catalog.addOns : [];
    const reviews = Array.isArray(catalog.reviews) ? catalog.reviews : [];

    // Rule 1: ids are present, well-formed and unique within their list.
    function checkIds(list, listName) {
      const seen = new Set();
      list.forEach((item, i) => {
        const where = `${listName}[${i}]`;
        if (!item || typeof item !== "object") return error(`${where} is not an object.`);
        if (!isText(item.id)) return error(`${where} has no id.`);
        if (!ID_PATTERN.test(item.id)) error(`${where} id "${item.id}" must be lowercase-with-dashes (a-z, 0-9, -).`);
        if (seen.has(item.id)) error(`${listName} id "${item.id}" is used more than once.`);
        seen.add(item.id);
      });
      return seen;
    }
    const productIds = checkIds(products, "products");
    const addOnIds = checkIds(addOns, "addOns");
    checkIds(reviews, "reviews");

    const label = (listName, item, i) => `${listName} "${item && item.id ? item.id : i}"`;

    function checkPhoto(photo, where) {
      if (!photo || typeof photo !== "object") return error(`${where} must be { url, alt }.`);
      if (!isText(photo.url)) error(`${where}.url is empty.`);
      else if (/^\/|^[a-z]:\\/i.test(photo.url)) warn(`${where}.url "${photo.url}" starts at the disk/server root; use a path like "assets/images/…".`);
      if (!isText(photo.alt)) error(`${where}.alt is empty (screen readers need it).`);
    }

    function checkBoolean(item, field, where) {
      if (typeof item[field] !== "boolean") error(`${where}.${field} must be true or false.`);
    }

    // Rule 2: prices are whole cents. Rule 3: links point at real ids.
    const usedAddOns = new Set();
    products.forEach((p, i) => {
      if (!p || typeof p !== "object") return;
      const where = label("product", p, i);
      ["name", "shortDescription", "description", "category"].forEach((f) => {
        if (!isText(p[f])) error(`${where}.${f} is missing or empty.`);
      });
      if (!isCents(p.price)) error(`${where}.price must be whole cents, e.g. 1499 for $14.99 (got ${JSON.stringify(p.price)}).`);
      if ("priceLabel" in p && !isText(p.priceLabel)) error(`${where}.priceLabel is empty: leave it out instead.`);
      if (!Array.isArray(p.longDescription) || !p.longDescription.every(isText)) error(`${where}.longDescription must be a list of paragraphs ([] if none).`);
      if (!Array.isArray(p.photos)) error(`${where}.photos must be a list ([] if none).`);
      else p.photos.forEach((ph, j) => checkPhoto(ph, `${where}.photos[${j}]`));
      if (!Array.isArray(p.addOnIds)) error(`${where}.addOnIds must be a list ([] if none).`);
      else {
        const seen = new Set();
        p.addOnIds.forEach((id) => {
          if (!addOnIds.has(id)) error(`${where} lists add-on "${id}", which is not in addOns.`);
          if (seen.has(id)) error(`${where} lists add-on "${id}" twice.`);
          seen.add(id);
          usedAddOns.add(id);
        });
      }
      ["tags", "ingredients"].forEach((f) => {
        if (f in p && !isTextList(p[f])) error(`${where}.${f} must be a list of words.`);
      });
      checkBoolean(p, "isAvailable", where);
      checkBoolean(p, "isFeatured", where);
      if (!Number.isInteger(p.orderCount) || p.orderCount < 0) error(`${where}.orderCount must be a whole number, 0 or more.`);
      if (typeof p.sortOrder !== "number") error(`${where}.sortOrder must be a number.`);
      if (p.isFeatured && (!Array.isArray(p.longDescription) || p.longDescription.length === 0)) {
        warn(`${where} is featured but has no longDescription, so its "Let us guide you" text will be empty.`);
      }
    });

    addOns.forEach((a, i) => {
      if (!a || typeof a !== "object") return;
      const where = label("add-on", a, i);
      if (!isText(a.name)) error(`${where}.name is missing or empty.`);
      if ("description" in a && !isText(a.description)) error(`${where}.description is empty: leave it out instead.`);
      if (!isCents(a.price)) error(`${where}.price must be whole cents, e.g. 150 for $1.50 (got ${JSON.stringify(a.price)}).`);
      if ("photo" in a) checkPhoto(a.photo, `${where}.photo`);
      checkBoolean(a, "isAvailable", where);
      if (a.id && !usedAddOns.has(a.id)) warn(`${where} is not offered by any dish.`);
    });

    // Rule 4: ratings 1–5, real dates that are not in the future.
    const todayText = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    reviews.forEach((r, i) => {
      if (!r || typeof r !== "object") return;
      const where = label("review", r, i);
      if (!productIds.has(r.productId)) error(`${where} points to product "${r.productId}", which is not in products.`);
      if (!isText(r.authorName)) error(`${where}.authorName is missing or empty.`);
      if (!isText(r.text)) error(`${where}.text is missing or empty.`);
      if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) error(`${where}.rating must be a whole number from 1 to 5 (got ${JSON.stringify(r.rating)}).`);
      if ("avatarUrl" in r && typeof r.avatarUrl !== "string") error(`${where}.avatarUrl must be text ("" for none).`);
      const validDate = DATE_PATTERN.test(r.date || "") && !Number.isNaN(Date.parse(r.date)) &&
        new Date(r.date + "T00:00:00Z").toISOString().slice(0, 10) === r.date;
      if (!validDate) error(`${where}.date must be a real date written "YYYY-MM-DD" (got ${JSON.stringify(r.date)}).`);
      else if (r.date > todayText) error(`${where}.date ${r.date} is in the future.`);
    });

    // Rule 6: plain text only (HTML would show as typed, never run).
    (function findHtml(value, path) {
      if (typeof value === "string" && /<[a-z/!][^>]*>/i.test(value)) warn(`${path} looks like HTML; it will show as plain text.`);
      else if (Array.isArray(value)) value.forEach((v, i) => findHtml(v, `${path}[${i}]`));
      else if (value && typeof value === "object") Object.keys(value).forEach((k) => findHtml(value[k], `${path}.${k}`));
    })(catalog, "CATALOG");

    return { errors, warnings };
  }

  root.validateCatalog = validateCatalog;

  // Node: `node data/validateCatalog.js` loads catalog.js and prints a report.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = validateCatalog;
    if (require.main === module) {
      const path = require("path");
      global.window = global.window || global;
      require(path.join(__dirname, "catalog.js"));
      const { errors, warnings } = validateCatalog(global.window.CATALOG);
      warnings.forEach((w) => console.log("warning: " + w));
      errors.forEach((e) => console.log("ERROR:   " + e));
      console.log(`\n${errors.length} error(s), ${warnings.length} warning(s).`);
      process.exitCode = errors.length ? 1 : 0;
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
