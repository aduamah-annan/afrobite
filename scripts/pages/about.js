/* ==================================================================
   about.js – About page
   ------------------------------------------------------------------
   Classic script (works from file://). Renders the page from
   window.ABOUT_CONTENT (data/aboutContent.js) into the [data-mount]
   elements of about.html, using textContent only.
   A section with no data is removed. To use a CMS, change only
   loadContent().
   ================================================================== */

(function () {
  "use strict";

  const PLACEHOLDER = "assets/images/placeholder-dish.svg";

  async function loadContent() {
    return window.ABOUT_CONTENT;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  const mount = (name) => document.querySelector(`[data-mount="${name}"]`);

  // Image with the grey placeholder as fallback (missing or broken url)
  function image(data, className) {
    const img = el("img", className);
    img.alt = (data && data.alt) || "";
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "true";
      img.src = PLACEHOLDER;
    });
    img.src = (data && data.url) || PLACEHOLDER;
    return img;
  }

  // Remove a section when it has nothing to show
  function drop(name) {
    const target = mount(name);
    const section = target && target.closest("section");
    if (section) section.remove();
  }

  function renderHero(hero) {
    if (!hero) return drop("hero");
    const text = el("div", "ab-hero__text");
    if (hero.eyebrow) text.appendChild(el("p", "ab-eyebrow", hero.eyebrow));
    const h1 = el("h1", "ab-hero__title", hero.title);
    h1.id = "about-title";
    text.append(h1, el("p", "ab-hero__intro", hero.intro));
    const media = el("div", "ab-hero__media");
    media.appendChild(image(hero.image, "ab-img"));
    mount("hero").replaceChildren(text, media);
  }

  function renderStory(story) {
    if (!story || !(story.paragraphs || []).length) return drop("story");
    const media = el("div", "ab-story__media");
    media.appendChild(image(story.image, "ab-img"));
    const text = el("div", "ab-story__text");
    const h2 = el("h2", "ab-heading", story.heading);
    h2.id = "about-story";
    text.appendChild(h2);
    story.paragraphs.forEach((p) => text.appendChild(el("p", "ab-body", p)));
    mount("story").replaceChildren(media, text);
  }

  function renderValues(values) {
    const items = (values && values.items) || [];
    if (!items.length) return drop("values");
    const h2 = el("h2", "ab-heading ab-heading--center", values.heading);
    h2.id = "about-values";
    const list = el("ul", "ab-values__list");
    items.forEach((item, i) => {
      const li = el("li", "ab-value");
      li.appendChild(el("span", "ab-value__num", String(i + 1).padStart(2, "0")));
      li.appendChild(el("h3", "ab-value__title", item.title));
      li.appendChild(el("p", "ab-body", item.text));
      list.appendChild(li);
    });
    mount("values").replaceChildren(h2, list);
  }

  // "Dishes on the menu" is counted from the menu, so it always matches it.
  // While the menu is still loading: a grey placeholder (components/skeleton),
  // and renderStats runs again once it is in. No dishes: the fallback value.
  function statValue(stat) {
    if (stat.fromCatalog !== "dishCount" || !window.Catalog) return stat.value;
    if (!window.Catalog.isReady()) return null;
    const count = window.Catalog.products().length;
    return count ? String(count) : stat.value;
  }

  function renderStats(stats) {
    if (!(stats || []).length) return drop("stats");
    const list = el("dl", "ab-stats__list");
    stats.forEach((stat) => {
      const item = el("div", "ab-stat");
      const value = statValue(stat);
      const dd = el("dd", "ab-stat__value", value);
      if (value == null) {
        dd.setAttribute("aria-busy", "true");
        const bone = el("span", "skel skel-stat");
        bone.setAttribute("aria-hidden", "true");
        dd.appendChild(bone);
      }
      // label first in the DOM so screen readers read "Years of cooking: 10+"
      item.append(el("dt", "ab-stat__label", stat.label), dd);
      list.appendChild(item);
    });
    mount("stats").replaceChildren(list);
  }

  function renderTeam(team) {
    const members = (team && team.members) || [];
    if (!members.length) return drop("team");
    const head = el("div", "ab-team__head");
    const h2 = el("h2", "ab-heading ab-heading--center", team.heading);
    h2.id = "about-team";
    head.appendChild(h2);
    if (team.intro) head.appendChild(el("p", "ab-body ab-body--center", team.intro));
    const list = el("ul", "ab-team__list");
    members.forEach((m) => {
      const li = el("li", "ab-member");
      const photo = el("div", "ab-member__photo");
      photo.appendChild(image(m.image, "ab-img"));
      li.append(photo, el("h3", "ab-member__name", m.name), el("p", "ab-member__role", m.role));
      list.appendChild(li);
    });
    mount("team").replaceChildren(head, list);
  }

  function renderQuote(quote) {
    if (!quote || !quote.text) return drop("quote");
    const figure = el("figure", "ab-quote__figure");
    const block = el("blockquote", "ab-quote__text");
    block.appendChild(el("p", null, `“${quote.text}”`));
    figure.appendChild(block);
    if (quote.by) figure.appendChild(el("figcaption", "ab-quote__by", quote.by));
    mount("quote").replaceChildren(figure);
  }

  function renderCta(cta) {
    if (!cta) return drop("cta");
    const h2 = el("h2", "ab-cta__heading", cta.heading);
    h2.id = "about-cta";
    const nodes = [h2];
    if (cta.text) nodes.push(el("p", "ab-cta__text", cta.text));
    if (cta.button) {
      const a = el("a", "ab-btn", cta.button.label);
      a.href = cta.button.href;
      nodes.push(a);
    }
    mount("cta").replaceChildren(...nodes);
  }

  async function init() {
    const content = await loadContent();
    if (!content) return;
    renderHero(content.hero);
    renderStory(content.story);
    renderValues(content.values);
    renderStats(content.stats);
    renderTeam(content.team);
    renderQuote(content.quote);
    renderCta(content.cta);
    // the dish count comes from the menu (database): fill it in when it's here
    if (!window.Catalog.isReady()) window.Catalog.onReady(() => renderStats(content.stats));
  }

  // The page's text doesn't need the menu: draw it straight away
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
