/* ==================================================================
   skeleton.js – Grey "loading" shapes while the menu loads
   ------------------------------------------------------------------
   Classic script. Most pages wait for the menu (it comes from the
   database: components/catalog-store) before they draw anything. While
   they wait, this fills their empty [data-skeleton] containers with grey
   shapes in the page's layout, and removes them the moment the menu is in,
   just before the page draws the real content.

   IN THE HTML (on a page's [data-mount] container):
     data-skeleton="dish-blocks"   which shapes (see TEMPLATES below)
     data-skeleton-count="3"       how many cards/rows (default: the template's own)
     data-skeleton-count="cart"    one per saved cart line (at most 3);
                                   nothing at all when the cart is empty

   LOAD ORDER: after components/catalog-store/catalog-store.js and BEFORE
   the page's own script, so the shapes are removed before the page draws:
     <script src="components/catalog-store/catalog-store.js" defer></script>
     <script src="components/skeleton/skeleton.js" defer></script>

   The menu already saved in the browser (another page opened in the last
   minute): there is nothing to wait for, so no shapes are drawn.
   Styles: components/skeleton/skeleton.css.
   ================================================================== */

(function () {
  "use strict";

  const LOADING_TEXT = "Loading…"; // read out by screen readers once per page
  const MAX_CART_ROWS = 3;

  // ===== BUILDING BLOCKS =====
  // Every shape is a <div>; the classes are in skeleton.css.
  function box(className, children) {
    const node = document.createElement("div");
    if (className) node.className = className;
    if (children) node.append(...children);
    return node;
  }
  const bone = (className) => box(`skel ${className || ""}`.trim()); // one grey shape
  const line = (width, className) => bone(`skel-line skel--w${width} ${className || ""}`); // text line, width in %
  const pill = (className) => bone(`skel-pill ${className || ""}`); // button
  const circle = (className) => bone(`skel-circle ${className || ""}`); // round button / avatar
  const stack = (className, children) => box(`skel-stack ${className || ""}`, children); // top to bottom
  const row = (className, children) => box(`skel-row ${className || ""}`, children); // side by side
  const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const paragraph = (widths, className) => stack(`skel-para ${className || ""}`, widths.map((w) => line(w)));

  // ===== TEMPLATES =====
  // name -> (count) => node or nodes. Each matches the layout of the
  // content that replaces it, so nothing jumps when the menu arrives.
  const TEMPLATES = {
    // index.html: dish cards (text left, photo right; stacked on phones).
    // Uses the real card classes, so the shapes sit exactly where the dish will.
    "dish-blocks": (count) => times(count || 3, () =>
      box("dish-block", [
        box("dish-card", [
          box("dish-card__body", [
            line(80, "skel-dish__title"),
            paragraph([100, 95, 60], "skel-dish__desc"),
            line(100, "skel-dish__price"),
            row("skel-dish__actions", [pill(), pill()]),
          ]),
          box("dish-card__media", [bone("skel-dish__photo")]),
        ]),
      ])),

    // menu.html, "What are you craving": heading + a row of product cards
    "product-row": (count) => stack("skel-section", [
      line(60, "skel-heading"),
      box("skel-cards", times(count || 4, () =>
        stack("skel-card", [
          bone("skel-card__img"),
          line(40, "skel-card__price"),
          line(70, "skel-card__name"),
          line(90, "skel-card__desc"),
          row("skel-card__chips", times(3, () => pill())),
          row("skel-card__actions", [pill("skel-card__buy"), circle()]),
        ]))),
    ]),

    // menu.html, "Let us guide you": photo + text rows, the full menu beside them on wide screens
    "menu-guide": (count) => box("skel-guide", [
      stack("skel-guide__main", [
        stack("skel-guide__head", [line(60, "skel-heading"), line(40, "skel-heading")]),
        ...times(count || 2, (i) =>
          box(`skel-guide__row${i % 2 ? " skel-guide__row--flip" : ""}`, [
            bone("skel-guide__img"),
            stack("skel-guide__text", [
              line(70, "skel-guide__title"),
              paragraph([100, 100, 90, 100, 70]),
              row("skel-guide__actions", [pill(), pill()]),
            ]),
          ])),
      ]),
      stack("skel-guide__side", [
        line(60, "skel-guide__side-title"),
        ...times(10, (i) => row("skel-guide__item", [line(i % 3 ? 60 : 80), line(20)])),
      ]),
    ]),

    // menu.html, "How to order a meal": heading + video
    "video": () => stack("skel-section", [line(40, "skel-heading"), bone("skel-video")]),

    // menu.html, "Steps": heading + numbered steps
    "steps": (count) => stack("skel-section", [
      line(20, "skel-heading"),
      ...times(count || 4, () =>
        row("skel-step", [circle(), stack("skel-step__text", [line(40, "skel-step__title"), line(80)])])),
    ]),

    // customize-meal.html: the white bar under the nav (Return to Menu · subtotal · Proceed)
    "checkout-bar": () => box("cm-container", [
      box("cm-checkout__inner", [pill("skel-bar__back"), line(100, "skel-bar__total"), pill("skel-bar__go")]),
    ]),

    // customize-meal.html: centred title and instructions
    "intro": () => stack("skel-intro", [
      line(60, "skel-heading"),
      paragraph([90, 70], "skel-intro__text"),
      paragraph([70, 20, 80], "skel-intro__hint"),
    ]),

    // customize-meal.html: one card per dish in the cart (photo left, add-ons right)
    "cart-cards": (count) => stack("skel-cart", times(count || 1, () =>
      box("cart-item", [
        bone("cart-item__media"),
        stack("skel-cart__details", [
          row("skel-cart__head", [line(60, "skel-cart__name"), pill("skel-cart__qty")]),
          stack("skel-cart__panel", [
            ...times(4, () => row("skel-cart__addon", [line(40), pill(), pill()])),
            row("skel-cart__foot", [line(40, "skel-cart__price"), line(20)]),
          ]),
        ]),
      ]))),

    // checkout.html: the band at the top ("Want to add something else?" + title)
    "checkout-band": () => stack("skel-band", [line(40, "skel-band__hint"), line(30, "skel-band__title")]),

    // checkout.html: the cart table, one row per dish
    "cart-table": (count) => stack("skel-table", [
      bone("skel-table__header"),
      ...times(count || 1, () =>
        row("skel-table__row", [
          circle("skel-table__remove"),
          bone("skel-table__thumb"),
          stack("skel-table__name", [line(80), row("skel-table__chips", [pill(), pill()])]),
          stack("skel-table__price", [line(70), line(90)]),
          pill("skel-table__qty"),
          line(60, "skel-table__total"),
        ])),
    ]),

    // checkout.html: the "Order summary" card
    "order-summary": () => stack("skel-summary", [
      line(60, "skel-summary__title"),
      ...times(3, () => row("skel-summary__line", [line(30), line(20)])),
      row("skel-summary__line skel-summary__total", [line(30), line(25)]),
      pill("skel-summary__btn"),
    ]),

    // pickup-contact.html: "Order total" in the grey strip
    "order-total": () => line(100, "skel-strip"),

    // pickup-contact.html: the contact form
    "contact-form": () => stack("skel-form", [
      line(70, "skel-form__title"),
      line(60, "skel-form__subtitle"),
      ...times(4, () => stack("skel-form__field", [line(30, "skel-form__label"), bone("skel-form__input")])),
      line(60, "skel-form__subtitle"),
      ...times(2, () => stack("skel-form__field", [line(30, "skel-form__label"), bone("skel-form__input")])),
      pill("skel-form__btn"),
    ]),

    // reviews.html: the dish at the top (photo, name, price, buttons)
    "review-dish": () => stack("skel-rdish", [
      line(100, "skel-rdish__back"),
      box("skel-rdish__layout", [
        bone("skel-rdish__img"),
        stack("skel-rdish__text", [
          line(30, "skel-rdish__eyebrow"),
          line(80, "skel-rdish__name"),
          line(20, "skel-rdish__price"),
          row("skel-rdish__actions", [pill(), circle()]),
          line(30, "skel-rdish__link"),
        ]),
      ]),
    ]),

    // reviews.html: average rating + the five star bars
    "rating-summary": () => box("skel-rating", [
      row("skel-rating__score", [line(100, "skel-rating__number"), stack("skel-rating__stars", [line(100), line(80)])]),
      stack("skel-rating__bars", times(5, () => row("skel-rating__bar", [line(100, "skel-rating__label"), line(100, "skel-rating__track"), line(100, "skel-rating__count")]))),
    ]),

    // reviews.html: filters + review list
    "review-list": (count) => stack("skel-section", [
      row("skel-reviews__filters", [...times(6, () => pill("skel-reviews__chip")), pill("skel-reviews__sort")]),
      line(20, "skel-reviews__count"),
      ...times(count || 3, () =>
        stack("skel-review", [
          row("skel-review__who", [circle("skel-review__avatar"), line(100, "skel-review__name")]),
          line(100, "skel-review__stars"),
          line(100, "skel-review__date"),
          paragraph([100, 95, 60], "skel-review__text"),
        ])),
    ]),
  };

  // ===== SHOWING AND REMOVING =====

  // Saved cart lines (components/cart-store saves them in the browser)
  function savedCartLines() {
    const cfg = window.SITE_CONFIG && window.SITE_CONFIG.header && window.SITE_CONFIG.header.cart;
    const key = (cfg && cfg.storageKey) || "aa-afrobite-cart";
    try {
      const lines = JSON.parse(localStorage.getItem(key) || "null");
      return Array.isArray(lines) ? lines.length : 0;
    } catch (err) {
      return 0;
    }
  }

  // data-skeleton-count -> a number, or 0 for "draw nothing"
  function countFor(target) {
    const wanted = target.dataset.skeletonCount;
    if (wanted === "cart") return Math.min(savedCartLines(), MAX_CART_ROWS);
    const n = parseInt(wanted, 10);
    return Number.isFinite(n) && n > 0 ? n : undefined; // undefined: the template's own number
  }

  function show() {
    const Catalog = window.Catalog;
    if (!Catalog || Catalog.isReady()) return; // menu already here: nothing to wait for
    const targets = document.querySelectorAll("[data-skeleton]");
    let shown = 0;
    targets.forEach((target) => {
      const template = TEMPLATES[target.dataset.skeleton];
      const count = countFor(target);
      if (!template || count === 0) return;
      const made = template(count);
      const nodes = Array.isArray(made) ? made : [made];
      nodes.forEach((node) => {
        node.classList.add("skel-wrap");
        node.setAttribute("aria-hidden", "true");
      });
      target.append(...nodes);
      target.setAttribute("aria-busy", "true");
      shown += 1;
    });
    if (!shown) return;

    const status = box("visually-hidden");
    status.setAttribute("role", "status");
    status.dataset.skeletonStatus = "";
    status.textContent = LOADING_TEXT;
    (document.querySelector("main") || document.body).append(status);

    // Registered before the page's own script, so this runs first.
    Catalog.onReady(clear);
  }

  function clear() {
    document.querySelectorAll(".skel-wrap, [data-skeleton-status]").forEach((node) => node.remove());
    document.querySelectorAll("[data-skeleton][aria-busy]").forEach((target) => target.removeAttribute("aria-busy"));
  }

  show();
  window.Skeleton = { clear, templates: Object.keys(TEMPLATES) };
})();
