/* ==================================================================
   cart-item.js – One cart line as a card ("Customize your meal" page)
   ------------------------------------------------------------------
   Classic script: exposes window.CartItemCard.

     const card = CartItemCard.create(item, {
       labels: { qty, add, remove, unitPrice },
       min: 1, max: 20,
       formatPrice: (amount, currency) => "$1.00",   // reuse ProductCard.formatPrice
       onIncrement(lineId), onDecrement(lineId),
       onAddOn(lineId, addOnId, selected),
       onDelete(lineId),                 // optional: shows a "Delete" text button
       placeholderSrc: "assets/images/placeholder-dish.svg",
     });
     list.appendChild(card.element);
     card.update(item);   // after the store changes

   Layout (CSS does the breakpoints, see cart-item.css):
     desktop/tablet: image | details (name + Qty stepper, add-ons panel
                     with "Unit Price" pinned to its bottom)
     phone:          image (60% wide, centred), name + Qty row, panel;
                     Add/Remove become round "+" / "−" buttons.

   Nothing dish-specific in here; all text is set with textContent.
   ================================================================== */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  let uidCount = 0;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(d, className) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", className);
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
    return svg;
  }
  const PLUS = "M8 3.5v9M3.5 8h9";
  const MINUS = "M3.5 8h9";

  function checkIcon() {
    // filled circle with a white tick
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "cart-addon__check");
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "8");
    circle.setAttribute("cy", "8");
    circle.setAttribute("r", "8");
    circle.setAttribute("fill", "currentColor");
    const tick = document.createElementNS(SVG_NS, "path");
    tick.setAttribute("d", "M4.6 8.3 7 10.6l4.4-4.9");
    tick.setAttribute("fill", "none");
    tick.setAttribute("stroke", "var(--ci-check-tick, #fff)");
    tick.setAttribute("stroke-width", "1.8");
    tick.setAttribute("stroke-linecap", "round");
    tick.setAttribute("stroke-linejoin", "round");
    svg.append(circle, tick);
    return svg;
  }

  /**
   * The "−" | number | "+" pill, shared with the checkout page.
   *   const s = CartItemCard.createQtyStepper(item, { label, min, max, onIncrement, onDecrement });
   *   s.element; s.update(quantity);
   */
  function createQtyStepper(item, opts = {}) {
    const min = opts.min ?? 1;
    const max = opts.max ?? 20;
    const stepper = el("div", "qty-stepper");
    stepper.setAttribute("role", "group");
    stepper.setAttribute("aria-label", `${opts.label || "Quantity"}: ${item.name}`);
    const dec = el("button", "qty-stepper__btn qty-stepper__btn--dec");
    dec.type = "button";
    dec.setAttribute("aria-label", `Decrease quantity of ${item.name}`);
    dec.appendChild(icon(MINUS, "qty-stepper__icon"));
    const value = el("output", "qty-stepper__value");
    value.setAttribute("aria-live", "polite");
    value.setAttribute("aria-atomic", "true");
    value.setAttribute("aria-label", `Quantity of ${item.name}`);
    const inc = el("button", "qty-stepper__btn qty-stepper__btn--inc");
    inc.type = "button";
    inc.setAttribute("aria-label", `Increase quantity of ${item.name}`);
    inc.appendChild(icon(PLUS, "qty-stepper__icon"));
    dec.addEventListener("click", () => opts.onDecrement && opts.onDecrement(item.id));
    inc.addEventListener("click", () => opts.onIncrement && opts.onIncrement(item.id));
    stepper.append(dec, value, inc);

    function update(quantity) {
      value.textContent = String(quantity);
      dec.disabled = quantity <= min;
      inc.disabled = quantity >= max;
    }
    update(item.quantity);
    return { element: stepper, update };
  }

  function create(item, opts) {
    const o = {
      min: 1,
      max: 20,
      placeholderSrc: "assets/images/placeholder-dish.svg",
      formatPrice: (n, c) => `${n.toFixed(2)} ${c}`,
      ...opts,
    };
    const L = o.labels;
    const uid = `ci-${++uidCount}`;
    const nameId = `${uid}-name`;

    const card = el("article", "cart-item");
    card.setAttribute("aria-labelledby", nameId);
    card.dataset.lineId = item.id;

    // --- image ---
    const media = el("div", "cart-item__media");
    const img = el("img", "cart-item__image");
    img.alt = item.imageAlt || item.name;
    img.width = 640;
    img.height = 600;
    img.decoding = "async";
    img.addEventListener("error", () => {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "true";
      img.src = o.placeholderSrc;
    });
    img.src = item.imageUrl || o.placeholderSrc;
    media.appendChild(img);

    // --- details ---
    const details = el("div", "cart-item__details");

    const head = el("div", "cart-item__head");
    const name = el("h2", "cart-item__name", item.name);
    name.id = nameId;
    name.title = item.name;

    const qty = el("div", "cart-item__qty");
    const qtyLabel = el("span", "cart-item__qty-label", L.qty);
    qtyLabel.id = `${uid}-qty`;
    const stepper = createQtyStepper(item, {
      label: L.qty, min: o.min, max: o.max,
      onDecrement: o.onDecrement, onIncrement: o.onIncrement,
    });
    qty.append(qtyLabel, stepper.element);
    head.append(name, qty);

    // --- add-ons panel ---
    const panel = el("div", "cart-item__panel");
    const list = el("ul", "cart-item__addons");
    list.setAttribute("aria-label", `Add-ons for ${item.name}`);
    const rows = new Map();

    (item.addOns || []).forEach((addOn) => {
      const row = el("li", "cart-addon");
      const info = el("div", "cart-addon__info");
      const addOnName = el("span", "cart-addon__name", addOn.name);
      info.appendChild(addOnName);
      if (typeof addOn.price === "number") {
        info.appendChild(el("span", "cart-addon__price", `+${o.formatPrice(addOn.price, item.currency)}`));
      }
      info.appendChild(checkIcon());
      const status = el("span", "visually-hidden cart-addon__status");
      info.appendChild(status);

      const actions = el("div", "cart-addon__actions");
      const add = el("button", "cart-addon__btn cart-addon__btn--add");
      add.type = "button";
      add.setAttribute("aria-label", `${L.add} ${addOn.name}`);
      add.append(el("span", "cart-addon__btn-text", L.add), icon(PLUS, "cart-addon__btn-icon"));
      const remove = el("button", "cart-addon__btn cart-addon__btn--remove");
      remove.type = "button";
      remove.setAttribute("aria-label", `${L.remove} ${addOn.name}`);
      remove.append(el("span", "cart-addon__btn-text", L.remove), icon(MINUS, "cart-addon__btn-icon"));

      // the pressed button disables itself, so hand focus to its partner
      add.addEventListener("click", () => {
        o.onAddOn && o.onAddOn(item.id, addOn.id, true);
        if (!remove.disabled) remove.focus();
      });
      remove.addEventListener("click", () => {
        o.onAddOn && o.onAddOn(item.id, addOn.id, false);
        if (!add.disabled) add.focus();
      });

      actions.append(add, remove);
      row.append(info, actions);
      list.appendChild(row);
      rows.set(addOn.id, { row, add, remove, status });
    });
    // The list scrolls inside the panel (wheel, trackpad or swipe) so extra
    // add-ons never push "Unit Price" down. Fades show there's more.
    const scroller = el("div", "cart-item__addons-wrap");
    scroller.appendChild(list);
    if (rows.size) panel.appendChild(scroller);

    function updateHints() {
      const max = list.scrollHeight - list.clientHeight;
      scroller.classList.toggle("can-scroll-up", list.scrollTop > 2);
      scroller.classList.toggle("can-scroll-down", list.scrollTop < max - 2);
    }
    let hintFrame = 0;
    list.addEventListener("scroll", () => {
      if (!hintFrame) hintFrame = requestAnimationFrame(() => { hintFrame = 0; updateHints(); });
    }, { passive: true });
    if ("ResizeObserver" in window) new ResizeObserver(updateHints).observe(list);
    requestAnimationFrame(updateHints);

    const unit = el("p", "cart-item__unit");
    unit.append(
      el("span", "cart-item__unit-label", L.unitPrice),
      document.createTextNode(" "),
      el("span", "cart-item__unit-amount", o.formatPrice(item.unitPrice, item.currency))
    );
    // bottom of the panel: "Unit Price" left, "Delete" right
    const foot = el("div", "cart-item__foot");
    foot.appendChild(unit);
    if (o.onDelete) {
      const label = L.delete || "Delete";
      const del = el("button", "cart-item__delete", label);
      del.type = "button";
      del.setAttribute("aria-label", `${label} ${item.name} from your cart`);
      del.addEventListener("click", () => o.onDelete(item.id));
      foot.appendChild(del);
    }
    panel.appendChild(foot);

    details.append(head, panel);
    card.append(media, details);

    function update(next) {
      stepper.update(next.quantity);
      (next.addOns || []).forEach((addOn) => {
        const r = rows.get(addOn.id);
        if (!r) return;
        r.row.classList.toggle("is-selected", addOn.selected);
        r.add.disabled = addOn.selected;
        r.remove.disabled = !addOn.selected;
        r.status.textContent = addOn.selected ? "(added)" : "";
      });
    }
    update(item);

    return { element: card, update };
  }

  window.CartItemCard = { create, createQtyStepper };
})();
