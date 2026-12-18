/* ==================================================================
   admin.js – Admin page (admin.html): orders, dishes, add-ons
   ------------------------------------------------------------------
   Classic script. Reads:
     window.API_CONFIG    supabaseUrl + publishableKey (data/apiConfig.js)
     window.ADMIN_CONFIG  all text (data/adminConfig.js)
   Uses supabase-js (window.supabase, loaded in admin.html) for log-in,
   database reads/writes and photo uploads.

   SECURITY: this page holds no secrets. What a logged-in person may do is
   decided by the DATABASE RULES (supabase/migrations/..._menu_content_and_admins.sql):
   only accounts listed in public.admins can change the menu or an order's
   status. Anyone else who logs in (or edits this script) is refused there.

   After every menu change, the site's saved menu copy in this browser is
   cleared, so the change shows on the site at once here (other visitors
   see it within a minute).
   ================================================================== */

(function () {
  "use strict";

  const api = window.API_CONFIG || {};
  const T = window.ADMIN_CONFIG || {};
  const MENU_CACHE_KEY = "aa-afrobite-menu"; // components/catalog-store
  const PHOTO_BUCKET = "menu-photos";
  const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
  const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
  // Stored photo (file name in assets/images, or a full address) -> what <img> shows
  const imageSrc = (url) => (typeof api.imageSrc === "function" ? api.imageSrc(url) : url);
  const ID = /^[a-z0-9-]{1,64}$/;

  const sb = window.supabase.createClient(api.supabaseUrl, api.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "aa-afrobite-admin-auth" },
  });

  // ===== HELPERS =====
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  const $ = (selector) => document.querySelector(selector);
  const fill = (text, values) => String(text || "").replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m));

  function button(label, className, onClick, type = "button") {
    const b = el("button", className, label);
    b.type = type;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }

  function field(labelText, input, help) {
    const wrap = el("div", "ad-field");
    const id = input.id || `ad-f-${Math.random().toString(36).slice(2, 9)}`;
    input.id = id;
    const label = el("label", "ad-label", labelText);
    label.htmlFor = id;
    wrap.append(label, input);
    if (help) {
      const note = el("p", "ad-help", help);
      note.id = `${id}-help`;
      input.setAttribute("aria-describedby", note.id);
      wrap.appendChild(note);
    }
    return wrap;
  }
  function input(type, value, attrs = {}) {
    const node = el(type === "textarea" ? "textarea" : "input", "ad-input");
    if (type !== "textarea") node.type = type;
    if (value != null) node.value = value;
    Object.entries(attrs).forEach(([k, v]) => { if (v != null) node[k] = v; });
    return node;
  }
  /** A password box with a Show/Hide button. Returns { wrap, box, hide } */
  function passwordInput(attrs) {
    const S = T.showPassword;
    const wrap = el("div", "ad-password");
    const box = input("password", "", attrs);
    box.id = `ad-pw-${Math.random().toString(36).slice(2, 9)}`;
    const toggle = button(S.show, "ad-password__toggle");
    toggle.setAttribute("aria-controls", box.id);
    toggle.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-label", S.showLabel);
    const set = (visible) => {
      box.type = visible ? "text" : "password";
      toggle.textContent = visible ? S.hide : S.show;
      toggle.setAttribute("aria-pressed", String(visible));
      toggle.setAttribute("aria-label", visible ? S.hideLabel : S.showLabel);
    };
    toggle.addEventListener("click", () => {
      const start = box.selectionStart, end = box.selectionEnd;
      set(box.type === "password");
      box.focus();
      try { box.setSelectionRange(start, end); } catch (err) { /* some browsers */ }
    });
    wrap.append(box, toggle);
    // always hidden again before the form is sent (so browsers save it as a password)
    return { wrap, box, hide: () => set(false) };
  }
  /** field() for a password: the label points at the box, the wrapper holds the button */
  function passwordField(labelText, pw) {
    const f = field(labelText, pw.box);
    f.replaceChild(pw.wrap, pw.box);
    pw.wrap.insertBefore(pw.box, pw.wrap.firstChild);
    return f;
  }

  function checkbox(labelText, checked) {
    const wrap = el("label", "ad-check");
    const box = el("input");
    box.type = "checkbox";
    box.checked = !!checked;
    wrap.append(box, el("span", null, labelText));
    return { wrap, box };
  }

  // Money: the database stores whole cents
  function formatCents(cents) {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency: api.currency || "USD" }).format((cents || 0) / 100);
    } catch (err) {
      return `$${((cents || 0) / 100).toFixed(2)}`;
    }
  }
  const centsToInput = (cents) => ((Number(cents) || 0) / 100).toFixed(2);
  /** "12", "12.5", "$12.50" -> 1250; anything else -> null */
  function inputToCents(value) {
    const text = String(value || "").trim().replace(/^\$/, "").replace(/,/g, "");
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) return null;
    const [whole, frac = ""] = text.split(".");
    return Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  }
  const slugify = (text) => String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  const splitList = (text) => String(text || "").split(",").map((s) => s.trim()).filter(Boolean);
  const splitParagraphs = (text) => String(text || "").split(/\n\s*\n/).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);

  // Database error -> a sentence for staff
  function explain(error) {
    if (!error) return T.errors.generic.replace("{message}", "unknown error");
    const code = error.code || "";
    if (code === "23505") return T.errors.duplicate;
    if (code === "23514" || code === "22P02" || code === "23502") return T.errors.invalid;
    if (code === "42501" || /row-level security|permission denied/i.test(error.message || "")) return T.errors.permission;
    if (/fetch|network|Failed to fetch/i.test(error.message || "")) return T.errors.network;
    return fill(T.errors.generic, { message: error.message || String(error) });
  }

  // Writes blocked by the rules don't always raise an error: they just change
  // no rows. So every update/delete asks for the changed rows back.
  async function changeRows(query) {
    const { data, error } = await query.select();
    if (error) throw error;
    if (!data || data.length === 0) throw { message: T.errors.notSaved, code: "none" };
    return data;
  }

  const clearSiteMenuCache = () => { try { localStorage.removeItem(MENU_CACHE_KEY); } catch (err) { /* storage off */ } };

  // ----- messages -----
  let toastTimer = 0;
  function toast(message, isError) {
    const box = $(".ad-toast");
    box.textContent = message;
    box.classList.toggle("is-error", !!isError);
    box.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove("is-visible"), isError ? 8000 : 3500);
  }
  const fail = (error) => { console.error(error); toast(error && error.code === "none" ? error.message : explain(error), true); };

  // ===== VIEWS =====
  function show(view) {
    document.querySelectorAll("[data-view]").forEach((section) => { section.hidden = section.dataset.view !== view; });
    $(".ad-top__account").hidden = view !== "app";
  }

  // ----- log-in -----
  function renderLogin(message) {
    const box = $('[data-view="login"]');
    const form = el("form", "ad-card ad-login");
    form.noValidate = true;
    const title = el("h1", "ad-title", T.login.title);
    const email = input("email", "", { autocomplete: "username", required: true, spellcheck: false });
    const pw = passwordInput({ autocomplete: "current-password", required: true });
    const password = pw.box;
    const status = el("p", "ad-form-status");
    status.setAttribute("role", "alert");
    if (message) status.textContent = message;
    const submit = button(T.login.button, "ad-btn ad-btn--fill ad-btn--block", null, "submit");
    const forgot = button(T.login.forgot, "ad-link");

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      status.textContent = "";
      pw.hide();
      if (!email.value.trim() || !password.value) { status.textContent = T.login.wrong; return; }
      submit.disabled = true;
      submit.textContent = T.login.busy;
      const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: password.value });
      submit.disabled = false;
      submit.textContent = T.login.button;
      if (error) {
        status.textContent = /invalid/i.test(error.message) ? T.login.wrong : explain(error);
        password.select();
        return;
      }
      password.value = "";
      const { data } = await sb.auth.getSession();
      enter(data.session);
    });

    forgot.addEventListener("click", async () => {
      const address = email.value.trim();
      if (!address) { status.textContent = T.login.forgotNeedEmail; email.focus(); return; }
      const { error } = await sb.auth.resetPasswordForEmail(address, { redirectTo: location.href.split("#")[0] });
      status.textContent = error ? explain(error) : fill(T.login.forgotSent, { email: address });
    });

    form.append(title, el("p", "ad-muted", T.login.intro), field(T.login.email, email), passwordField(T.login.password, pw), status, submit, forgot);
    box.replaceChildren(form);
    show("login");
    email.focus();
  }

  // ----- new password (from the e-mailed link) -----
  function renderReset() {
    const box = $('[data-view="reset"]');
    const form = el("form", "ad-card ad-login");
    form.noValidate = true;
    const pw = passwordInput({ autocomplete: "new-password", minLength: 8 });
    const password = pw.box;
    const status = el("p", "ad-form-status");
    status.setAttribute("role", "alert");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      pw.hide();
      if (password.value.length < 8) { status.textContent = T.reset.tooShort; return; }
      const { error } = await sb.auth.updateUser({ password: password.value });
      if (error) { status.textContent = explain(error); return; }
      toast(T.reset.done);
      const { data } = await sb.auth.getSession();
      enter(data.session);
    });
    form.append(el("h1", "ad-title", T.reset.title), passwordField(T.reset.password, pw), status,
      button(T.reset.button, "ad-btn ad-btn--fill ad-btn--block", null, "submit"));
    box.replaceChildren(form);
    show("reset");
    password.focus();
  }

  // ----- after log-in: only admins get in -----
  let entered = false;
  async function enter(session) {
    if (!session) { renderLogin(); return; }
    const { data, error } = await sb.from("admins").select("user_id").eq("user_id", session.user.id).maybeSingle();
    if (error || !data) {
      await sb.auth.signOut();
      renderLogin(error ? explain(error) : T.login.notAdmin);
      return;
    }
    $(".ad-top__who").textContent = fill(T.signedInAs, { email: session.user.email || "" });
    show("app");
    if (!entered) {
      entered = true;
      buildApp();
    }
    route();
  }

  // ===== THE APP: tabs =====
  const tabs = {};
  function buildApp() {
    const nav = $(".ad-tabs");
    nav.replaceChildren();
    ["orders", "dishes", "addons"].forEach((name) => {
      const a = el("a", "ad-tab", T.tabs[name]);
      a.href = `#${name}`;
      nav.appendChild(a);
    });
    tabs.orders = ordersTab($('[data-panel="orders"]'));
    tabs.dishes = dishesTab($('[data-panel="dishes"]'));
    tabs.addons = addonsTab($('[data-panel="addons"]'));
    window.addEventListener("hashchange", route);
  }

  let current = "";
  function route() {
    const name = (location.hash || "#orders").slice(1);
    const tab = tabs[name] ? name : "orders";
    document.querySelectorAll(".ad-tab").forEach((a) => {
      if (a.getAttribute("href") === `#${tab}`) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    if (tab !== current) {
      current = tab;
      tabs[tab].load();
    }
    document.title = `${T.tabs[tab]} – ${T.title} – ${T.brand}`;
  }

  // ===== ORDERS =====
  function ordersTab(panel) {
    const O = T.orders;
    const statuses = Object.keys(O.statusNames);

    // pickup check
    const pickup = el("form", "ad-card ad-pickup");
    pickup.noValidate = true;
    const code = input("text", "", { placeholder: O.codePlaceholder, autocomplete: "off", spellcheck: false, maxLength: 9 });
    code.classList.add("ad-input--code");
    const last4 = input("text", "", { inputMode: "numeric", maxLength: 4, autocomplete: "off" });
    const result = el("div", "ad-pickup__result");
    result.setAttribute("aria-live", "polite");
    pickup.append(el("h2", "ad-subtitle", O.pickupTitle), el("p", "ad-muted", O.pickupIntro));
    const row = el("div", "ad-row");
    row.append(field(O.code, code), field(O.last4, last4), button(O.check, "ad-btn ad-btn--fill", null, "submit"));
    pickup.append(row, result);
    pickup.addEventListener("submit", async (event) => {
      event.preventDefault();
      const c = code.value.trim().toUpperCase().replace(/^AFB(?!-)/, "AFB-");
      code.value = c;
      const digits = last4.value.replace(/\D/g, "");
      if (!c || digits.length !== 4) return;
      const { data, error } = await sb.from("order_overview").select("*").eq("order_code", c).eq("phone_last4", digits).maybeSingle();
      if (error) { fail(error); return; }
      result.replaceChildren(data ? orderCard(data, el("p", "ad-match", O.match)) : el("p", "ad-nomatch", O.noMatch));
    });

    // filters
    const statusSelect = el("select", "ad-input");
    O.statusOptions.forEach((o) => statusSelect.appendChild(new Option(o.label, o.value)));
    const periodSelect = el("select", "ad-input");
    O.periodOptions.forEach((o) => periodSelect.appendChild(new Option(o.label, o.value)));
    const filters = el("div", "ad-row ad-filters");
    filters.append(field(O.status, statusSelect), field(O.period, periodSelect), button(O.refresh, "ad-btn", () => load()));
    statusSelect.addEventListener("change", () => load());
    periodSelect.addEventListener("change", () => load());

    const count = el("p", "ad-muted ad-count");
    count.setAttribute("aria-live", "polite");
    const list = el("div", "ad-orders");
    panel.replaceChildren(pickup, filters, count, list);

    function orderCard(order, extra) {
      const card = el("article", "ad-order");
      card.dataset.status = order.status;
      const head = el("div", "ad-order__head");
      head.append(el("p", "ad-order__code", order.order_code));
      const select = el("select", "ad-input ad-order__status");
      select.setAttribute("aria-label", `${O.status}: ${order.order_code}`);
      statuses.forEach((s) => select.appendChild(new Option(O.statusNames[s], s)));
      select.value = order.status;
      select.addEventListener("change", async () => {
        const previous = order.status;
        try {
          await changeRows(sb.from("orders").update({ status: select.value }).eq("id", order.id));
          order.status = select.value;
          card.dataset.status = order.status;
          toast(fill(O.statusSaved, { code: order.order_code, status: O.statusNames[order.status] }));
        } catch (error) {
          select.value = previous;
          fail(error);
        }
      });
      head.append(select, el("p", "ad-order__total", formatCents(order.total_cents)));

      const details = el("dl", "ad-order__details");
      const add = (label, node) => { details.append(el("dt", null, label)); const dd = el("dd"); dd.append(node); details.append(dd); };
      add(O.placed, document.createTextNode(new Date(order.created_at).toLocaleString()));
      add(O.phone, Object.assign(el("a", null, order.phone), { href: `tel:${order.phone}` }));
      add(O.email, Object.assign(el("a", null, order.email), { href: `mailto:${order.email}` }));
      add(O.items, document.createTextNode(order.items || ""));
      card.append(head, el("p", "ad-order__customer", order.customer), details);
      if (extra) card.prepend(extra);
      return card;
    }

    let timer = 0;
    async function load() {
      clearTimeout(timer);
      let query = sb.from("order_overview").select("*").order("created_at", { ascending: false }).limit(200);
      const status = statusSelect.value;
      if (status === "open") query = query.in("status", ["new", "preparing", "ready"]);
      else if (status !== "all") query = query.eq("status", status);
      const period = periodSelect.value;
      if (period !== "all") {
        const since = new Date();
        if (period === "today") since.setHours(0, 0, 0, 0);
        else since.setDate(since.getDate() - Number(period));
        query = query.gte("created_at", since.toISOString());
      }
      const { data, error } = await query;
      if (error) { fail(error); return; }
      count.textContent = fill(O.count, { n: data.length });
      list.replaceChildren(...(data.length ? data.map((o) => orderCard(o)) : [el("p", "ad-empty", O.empty)]));
      // keep the list fresh while this tab is open
      timer = setTimeout(() => { if (current === "orders" && !document.hidden) load(); }, (O.autoRefreshSeconds || 60) * 1000);
    }
    return { load };
  }

  // ===== SHARED: a list of menu items with inline price + availability =====
  function menuTable(panel, opts) {
    const toolbar = el("div", "ad-row ad-toolbar");
    const search = input("search", "", { placeholder: opts.text.search, autocomplete: "off" });
    search.setAttribute("aria-label", opts.text.search);
    toolbar.append(search, button(opts.text.add, "ad-btn ad-btn--fill", () => opts.edit(null)));
    const wrap = el("div", "ad-table-wrap");
    panel.replaceChildren(toolbar, wrap);
    let rows = [];

    function draw() {
      const q = search.value.trim().toLowerCase();
      const shown = rows.filter((r) => !q || r.name.toLowerCase().includes(q) || r.id.includes(q));
      if (!shown.length) { wrap.replaceChildren(el("p", "ad-empty", opts.text.empty)); return; }
      const table = el("table", "ad-table");
      const head = el("tr");
      opts.columns.forEach((c) => { const th = el("th", null, opts.text.columns[c]); th.scope = "col"; head.appendChild(th); });
      const thead = el("thead");
      thead.appendChild(head);
      table.appendChild(thead);
      const body = el("tbody");
      shown.forEach((r) => body.appendChild(opts.row(r)));
      table.appendChild(body);
      wrap.replaceChildren(table);
    }
    search.addEventListener("input", draw);

    return {
      set(list) { rows = list; draw(); },
      // a price box that saves when changed
      priceCell(row, table) {
        const td = el("td", "ad-cell-price");
        const box = input("text", centsToInput(row.price_cents), { inputMode: "decimal", size: 7 });
        box.setAttribute("aria-label", `${opts.text.columns.price}: ${row.name}`);
        const save = async () => {
          const cents = inputToCents(box.value);
          if (cents === null) { toast(T.form.badPrice, true); box.value = centsToInput(row.price_cents); return; }
          if (cents === row.price_cents) { box.value = centsToInput(cents); return; }
          try {
            await changeRows(sb.from(table).update({ price_cents: cents }).eq("id", row.id));
            row.price_cents = cents;
            box.value = centsToInput(cents);
            clearSiteMenuCache();
            toast(fill(opts.text.priceSaved, { name: row.name, price: formatCents(cents) }));
          } catch (error) {
            box.value = centsToInput(row.price_cents);
            fail(error);
          }
        };
        box.addEventListener("change", save);
        box.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); box.blur(); } });
        td.append(el("span", "ad-cell-price__sign", "$"), box);
        return td;
      },
      // an on/off switch that saves at once
      availableCell(row, table) {
        const td = el("td");
        const label = el("label", "ad-switch");
        const box = el("input");
        box.type = "checkbox";
        box.setAttribute("role", "switch");
        box.checked = row.is_available;
        box.setAttribute("aria-label", `${opts.text.columns.available}: ${row.name}`);
        box.addEventListener("change", async () => {
          try {
            await changeRows(sb.from(table).update({ is_available: box.checked }).eq("id", row.id));
            row.is_available = box.checked;
            clearSiteMenuCache();
            toast(fill(box.checked ? opts.text.availableOn : opts.text.availableOff, { name: row.name }));
          } catch (error) {
            box.checked = row.is_available;
            fail(error);
          }
        });
        label.append(box, el("span", "ad-switch__track"));
        td.appendChild(label);
        return td;
      },
      photoCell(url, alt) {
        const td = el("td");
        const tile = el("div", "ad-thumb");
        if (url) {
          const img = el("img");
          img.src = imageSrc(url);
          img.alt = alt || "";
          img.loading = "lazy";
          img.addEventListener("error", () => img.remove());
          tile.appendChild(img);
        }
        td.appendChild(tile);
        return td;
      },
    };
  }

  // ===== PHOTOS =====
  // Some Windows files come with no type: then go by the file name's ending
  const TYPE_BY_EXT = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".jfif": "image/jpeg", ".png": "image/png",
    ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif" };

  async function uploadPhoto(file, folder) {
    const ext = (file.name.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase();
    const type = PHOTO_TYPES.includes(file.type) ? file.type : (!file.type && TYPE_BY_EXT[ext]) || "";
    if (!type || file.size > PHOTO_MAX_BYTES) {
      throw { code: "none", message: fill(T.form.badFile, { name: file.name }) };
    }
    const path = `${folder}/${Date.now()}-${slugify(file.name.replace(/\.[^.]+$/, "")) || "photo"}${ext}`;
    const { error } = await sb.storage.from(PHOTO_BUCKET).upload(path, file, { cacheControl: "31536000", upsert: false, contentType: type });
    if (error) throw error;
    return sb.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  // Editable list of { url, alt } (the first is the main photo)
  function photoEditor(photos, { single, folder, fallbackAlt }) {
    const wrap = el("div", "ad-photos");
    const list = el("ul", "ad-photos__list");
    const picker = el("input");
    picker.type = "file";
    picker.accept = PHOTO_TYPES.join(",");
    picker.multiple = !single;
    picker.className = "ad-file";
    picker.id = `ad-file-${Math.random().toString(36).slice(2, 8)}`;
    const pickLabel = el("label", "ad-btn", single ? T.form.uploadOne : T.form.upload);
    pickLabel.htmlFor = picker.id;
    const status = el("p", "ad-help");
    status.setAttribute("aria-live", "polite");
    let items = photos.map((p) => ({ url: p.url, alt: p.alt || "" }));

    function draw() {
      list.replaceChildren(...items.map((photo, i) => {
        const li = el("li", "ad-photo");
        const tile = el("div", "ad-thumb");
        const img = el("img");
        img.src = imageSrc(photo.url);
        img.alt = "";
        img.addEventListener("error", () => img.remove());
        tile.appendChild(img);
        const alt = input("text", photo.alt, { maxLength: 200 });
        alt.addEventListener("input", () => { photo.alt = alt.value; });
        const controls = el("div", "ad-photo__controls");
        if (!single) {
          const up = button("↑", "ad-icon-btn", () => { [items[i - 1], items[i]] = [items[i], items[i - 1]]; draw(); });
          up.setAttribute("aria-label", `${T.form.moveUp} (${i + 1})`);
          up.disabled = i === 0;
          const down = button("↓", "ad-icon-btn", () => { [items[i + 1], items[i]] = [items[i], items[i + 1]]; draw(); });
          down.setAttribute("aria-label", `${T.form.moveDown} (${i + 1})`);
          down.disabled = i === items.length - 1;
          controls.append(up, down);
        }
        const remove = button("×", "ad-icon-btn", () => { items.splice(i, 1); draw(); });
        remove.setAttribute("aria-label", `${T.form.removePhoto} (${i + 1})`);
        controls.appendChild(remove);
        li.append(tile, field(T.form.photoAlt, alt), controls);
        return li;
      }));
      if (!items.length) list.appendChild(el("li", "ad-help", T.form.noPhotos));
      // one-photo editors (add-ons): the button stays, and replaces the photo
      if (single) pickLabel.textContent = items.length ? T.form.replacePhoto : T.form.uploadOne;
    }

    picker.addEventListener("change", async () => {
      const files = Array.from(picker.files || []);
      picker.value = "";
      const dir = folder();
      if (!dir) { status.textContent = T.form.needIdForPhoto; return; }
      for (const file of files) {
        status.textContent = fill(T.form.uploading, { name: file.name });
        try {
          const url = await uploadPhoto(file, dir);
          if (single) {
            // keep a description someone already wrote; drop the old photo
            const keptAlt = items[0] && items[0].alt.trim();
            items = [{ url, alt: keptAlt || fallbackAlt() }];
          } else {
            items.push({ url, alt: fallbackAlt() });
          }
          draw();
        } catch (error) {
          fail(error);
        }
      }
      status.textContent = "";
    });

    wrap.append(list, picker, pickLabel, status);
    draw();
    return { element: wrap, value: () => items.filter((p) => p.url).map((p) => ({ url: p.url, alt: p.alt.trim() || fallbackAlt() })) };
  }

  // ===== EDIT DIALOG (shared) =====
  function openDialog(titleText, buildBody, { onSave, onDelete }) {
    const dialog = $(".ad-dialog");
    const form = el("form", "ad-dialog__form");
    form.noValidate = true;
    const title = el("h2", "ad-subtitle", titleText);
    title.id = "ad-dialog-title";
    dialog.setAttribute("aria-labelledby", title.id);
    const status = el("p", "ad-form-status");
    status.setAttribute("role", "alert");
    const body = el("div", "ad-dialog__body");
    buildBody(body);
    const actions = el("div", "ad-dialog__actions");
    const save = button(T.form.save, "ad-btn ad-btn--fill", null, "submit");
    const cancel = button(T.form.cancel, "ad-btn", () => dialog.close());
    actions.append(save, cancel);
    if (onDelete) {
      const del = button(T.form.delete, "ad-btn ad-btn--danger", async () => {
        try { if (await onDelete()) dialog.close(); } catch (error) { status.textContent = error.code === "none" ? error.message : explain(error); }
      });
      actions.appendChild(del);
    }
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      status.textContent = "";
      save.disabled = true;
      save.textContent = T.form.saving;
      try {
        const problem = await onSave();
        if (problem) status.textContent = problem;
        else dialog.close();
      } catch (error) {
        console.error(error);
        status.textContent = error.code === "none" ? error.message : explain(error);
      } finally {
        save.disabled = false;
        save.textContent = T.form.save;
      }
    });
    form.append(title, body, status, actions);
    dialog.replaceChildren(form);
    dialog.showModal();
  }

  // ===== DISHES =====
  function dishesTab(panel) {
    const D = T.dishes;
    let addons = [];
    const table = menuTable(panel, {
      text: D,
      columns: ["photo", "name", "price", "available", "edit"],
      edit: (row) => editDish(row),
      row(r) {
        const tr = el("tr");
        const photo = (r.photos || [])[0];
        tr.appendChild(table.photoCell(photo && photo.url, photo && photo.alt));
        const name = el("td");
        name.append(el("strong", null, r.name), el("span", "ad-muted ad-block", r.category || ""));
        tr.append(name, table.priceCell(r, "products"), table.availableCell(r, "products"));
        const edit = el("td");
        const b = button(D.edit, "ad-btn ad-btn--small", () => editDish(r));
        b.setAttribute("aria-label", `${D.edit}: ${r.name}`);
        edit.appendChild(b);
        tr.appendChild(edit);
        return tr;
      },
    });

    async function load() {
      const [products, addonRows] = await Promise.all([
        sb.from("products").select("*, product_addons(addon_id, sort_order)").order("sort_order").order("name"),
        sb.from("addons").select("id, name, price_cents, is_available, sort_order").order("sort_order").order("name"),
      ]);
      if (products.error || addonRows.error) { fail(products.error || addonRows.error); return; }
      addons = addonRows.data;
      table.set(products.data);
    }

    function editDish(row) {
      const isNew = !row;
      const r = row || { id: "", name: "", short_description: "", description: "", long_description: [], price_cents: 0, price_label: "",
        photos: [], category: "", tags: [], ingredients: [], is_available: true, is_featured: false, sort_order: 0, product_addons: [] };
      const name = input("text", r.name, { maxLength: 200, required: true });
      const id = input("text", r.id, { maxLength: 64, spellcheck: false, readOnly: !isNew });
      let idTouched = !isNew;
      id.addEventListener("input", () => { idTouched = true; });
      name.addEventListener("input", () => { if (!idTouched) id.value = slugify(name.value); });
      const price = input("text", isNew ? "" : centsToInput(r.price_cents), { inputMode: "decimal", required: true });
      const priceLabel = input("text", r.price_label || "", { maxLength: 40 });
      const category = input("text", r.category, { maxLength: 40 });
      const sortOrder = input("number", r.sort_order, { step: 1 });
      const short = input("textarea", r.short_description, { maxLength: 300, rows: 2 });
      const description = input("textarea", r.description, { maxLength: 3000, rows: 4 });
      const long = input("textarea", (r.long_description || []).join("\n\n"), { rows: 8 });
      const tags = input("text", (r.tags || []).join(", "));
      const ingredients = input("text", (r.ingredients || []).join(", "));
      const available = checkbox(T.form.available, r.is_available);
      const featured = checkbox(T.form.featured, r.is_featured);
      const photos = photoEditor(r.photos || [], {
        folder: () => (ID.test(id.value) ? `dishes/${id.value}` : ""),
        fallbackAlt: () => name.value.trim(),
      });

      // add-ons: this dish's current ones first (in its order), then the rest
      const offered = (r.product_addons || []).slice().sort((a, b) => a.sort_order - b.sort_order).map((l) => l.addon_id);
      const ordered = [...offered.map((aid) => addons.find((a) => a.id === aid)).filter(Boolean),
        ...addons.filter((a) => !offered.includes(a.id))];
      const addonBoxes = ordered.map((a) => {
        const c = checkbox(`${a.name} (+${formatCents(a.price_cents)})${a.is_available ? "" : " – unavailable"}`, offered.includes(a.id));
        c.box.value = a.id;
        return c;
      });
      const addonFieldset = el("fieldset", "ad-fieldset");
      addonFieldset.append(el("legend", "ad-label", T.form.addonsOffered));
      const grid = el("div", "ad-check-grid");
      addonBoxes.forEach((c) => grid.appendChild(c.wrap));
      addonFieldset.appendChild(grid);

      const photoFieldset = el("fieldset", "ad-fieldset");
      photoFieldset.append(el("legend", "ad-label", T.form.photos), photos.element);

      openDialog(isNew ? D.newTitle : fill(D.editTitle, { name: r.name }), (body) => {
        const two = el("div", "ad-grid-2");
        two.append(field(T.form.name, name), field(T.form.id, id, isNew ? T.form.idHelpNew : T.form.idHelpEdit),
          field(T.form.price, price), field(T.form.priceLabel, priceLabel),
          field(T.form.category, category), field(T.form.sortOrder, sortOrder));
        const checks = el("div", "ad-row");
        checks.append(available.wrap, featured.wrap);
        body.append(two, checks, field(T.form.shortDescription, short), field(T.form.description, description),
          field(T.form.longDescription, long), field(T.form.tags, tags), field(T.form.ingredients, ingredients),
          photoFieldset, addonFieldset);
      }, {
        async onSave() {
          const missing = [];
          if (!name.value.trim()) missing.push(T.form.name);
          if (!price.value.trim()) missing.push(T.form.price);
          if (missing.length) return fill(T.form.required, { fields: missing.join(", ") });
          if (!ID.test(id.value)) return T.form.badId;
          const cents = inputToCents(price.value);
          if (cents === null) return T.form.badPrice;
          if (isNew && rowsHave(id.value)) return T.errors.duplicate;
          const dish = {
            id: id.value,
            name: name.value.trim(),
            short_description: short.value.trim(),
            description: description.value.trim(),
            long_description: splitParagraphs(long.value),
            price_cents: cents,
            price_label: priceLabel.value.trim(),
            photos: photos.value(),
            category: category.value.trim(),
            tags: splitList(tags.value),
            ingredients: splitList(ingredients.value),
            is_available: available.box.checked,
            is_featured: featured.box.checked,
            sort_order: Math.round(Number(sortOrder.value) || 0),
          };
          const addonIds = addonBoxes.filter((c) => c.box.checked).map((c) => c.box.value);
          const { error } = await sb.rpc("save_dish", { p_dish: dish, p_addon_ids: addonIds });
          if (error) throw error;
          clearSiteMenuCache();
          toast(fill(D.saved, { name: dish.name }));
          await load();
          return "";
        },
        onDelete: isNew ? null : async () => {
          if (!window.confirm(fill(D.deleteConfirm, { name: r.name }))) return false;
          await changeRows(sb.from("products").delete().eq("id", r.id));
          clearSiteMenuCache();
          toast(fill(D.deleted, { name: r.name }));
          await load();
          return true;
        },
      });
      name.focus();
    }
    let knownIds = new Set();
    const rowsHave = (candidate) => knownIds.has(candidate);
    const originalSet = table.set;
    table.set = (list) => { knownIds = new Set(list.map((r) => r.id)); originalSet(list); };

    return { load };
  }

  // ===== ADD-ONS =====
  function addonsTab(panel) {
    const A = T.addons;
    let usage = new Map(); // addon id -> number of dishes offering it
    const table = menuTable(panel, {
      text: A,
      columns: ["photo", "name", "price", "available", "usedBy", "edit"],
      edit: (row) => editAddon(row),
      row(r) {
        const tr = el("tr");
        tr.appendChild(table.photoCell(r.photo && r.photo.url, r.photo && r.photo.alt));
        const name = el("td");
        name.appendChild(el("strong", null, r.name));
        tr.append(name, table.priceCell(r, "addons"), table.availableCell(r, "addons"),
          el("td", null, fill(A.usedBy, { n: usage.get(r.id) || 0 })));
        const edit = el("td");
        const b = button(T.dishes.edit, "ad-btn ad-btn--small", () => editAddon(r));
        b.setAttribute("aria-label", `${T.dishes.edit}: ${r.name}`);
        edit.appendChild(b);
        tr.appendChild(edit);
        return tr;
      },
    });

    let knownIds = new Set();
    async function load() {
      const [rows, links] = await Promise.all([
        sb.from("addons").select("*").order("sort_order").order("name"),
        sb.from("product_addons").select("addon_id"),
      ]);
      if (rows.error || links.error) { fail(rows.error || links.error); return; }
      usage = new Map();
      links.data.forEach((l) => usage.set(l.addon_id, (usage.get(l.addon_id) || 0) + 1));
      knownIds = new Set(rows.data.map((r) => r.id));
      table.set(rows.data);
    }

    function editAddon(row) {
      const isNew = !row;
      const r = row || { id: "", name: "", description: "", price_cents: 0, photo: null, is_available: true, sort_order: 0 };
      const name = input("text", r.name, { maxLength: 200 });
      const id = input("text", r.id, { maxLength: 64, spellcheck: false, readOnly: !isNew });
      let idTouched = !isNew;
      id.addEventListener("input", () => { idTouched = true; });
      name.addEventListener("input", () => { if (!idTouched) id.value = slugify(name.value); });
      const price = input("text", isNew ? "" : centsToInput(r.price_cents), { inputMode: "decimal" });
      const description = input("textarea", r.description || "", { maxLength: 500, rows: 3 });
      const sortOrder = input("number", r.sort_order, { step: 1 });
      const available = checkbox(T.form.available, r.is_available);
      const photo = photoEditor(r.photo && r.photo.url ? [r.photo] : [], {
        single: true,
        folder: () => (ID.test(id.value) ? `addons/${id.value}` : ""),
        fallbackAlt: () => name.value.trim(),
      });
      const photoFieldset = el("fieldset", "ad-fieldset");
      photoFieldset.append(el("legend", "ad-label", T.form.photo), photo.element);

      openDialog(isNew ? A.newTitle : fill(A.editTitle, { name: r.name }), (body) => {
        const two = el("div", "ad-grid-2");
        two.append(field(T.form.name, name), field(T.form.id, id, isNew ? T.form.idHelpNew : T.form.idHelpEdit),
          field(T.form.price, price), field(T.form.sortOrder, sortOrder));
        body.append(two, available.wrap, field(T.form.description_addon, description), photoFieldset);
      }, {
        async onSave() {
          const missing = [];
          if (!name.value.trim()) missing.push(T.form.name);
          if (!price.value.trim()) missing.push(T.form.price);
          if (missing.length) return fill(T.form.required, { fields: missing.join(", ") });
          if (!ID.test(id.value)) return T.form.badId;
          const cents = inputToCents(price.value);
          if (cents === null) return T.form.badPrice;
          if (isNew && knownIds.has(id.value)) return T.errors.duplicate;
          const p = photo.value()[0] || null;
          const values = {
            name: name.value.trim(),
            description: description.value.trim() || null,
            price_cents: cents,
            photo: p,
            is_available: available.box.checked,
            sort_order: Math.round(Number(sortOrder.value) || 0),
          };
          if (isNew) {
            const { error } = await sb.from("addons").insert({ id: id.value, ...values });
            if (error) throw error;
          } else {
            await changeRows(sb.from("addons").update(values).eq("id", r.id));
          }
          clearSiteMenuCache();
          toast(fill(A.saved, { name: values.name }));
          await load();
          return "";
        },
        onDelete: isNew ? null : async () => {
          if (!window.confirm(fill(A.deleteConfirm, { name: r.name, n: usage.get(r.id) || 0 }))) return false;
          await changeRows(sb.from("addons").delete().eq("id", r.id));
          clearSiteMenuCache();
          toast(fill(A.deleted, { name: r.name }));
          await load();
          return true;
        },
      });
      name.focus();
    }
    return { load };
  }

  // ===== START-UP =====
  function renderChrome() {
    $(".ad-top__brand").textContent = `${T.brand} · ${T.title}`;
    const site = $(".ad-top__site");
    site.textContent = T.siteLink.label;
    site.href = T.siteLink.href;
    const logout = $(".ad-top__logout");
    logout.textContent = T.logout;
    logout.addEventListener("click", async () => {
      await sb.auth.signOut();
      entered = false;
      current = "";
      location.hash = "";
      renderLogin();
    });
    $('[data-view="loading"]').textContent = T.loading;
  }

  async function init() {
    renderChrome();
    if (!api.supabaseUrl || !api.publishableKey || !window.supabase) {
      $('[data-view="loading"]').textContent = "data/apiConfig.js needs supabaseUrl and publishableKey.";
      return;
    }
    sb.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") renderReset();
      if (event === "SIGNED_OUT") { entered = false; current = ""; renderLogin(); }
    });
    const { data } = await sb.auth.getSession();
    // arriving from a "set a new password" e-mail: the recovery event shows the form
    if (/type=recovery/.test(location.hash)) return;
    if (data.session) enter(data.session);
    else renderLogin();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
