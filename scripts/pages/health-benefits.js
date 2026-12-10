/* ==================================================================
   health-benefits.js – Health Benefits page
   ------------------------------------------------------------------
   Classic script (works from file://). Renders the page from
   window.HEALTH_BENEFITS_CONTENT (data/healthBenefitsContent.js) into the
   [data-mount] elements of health-benefits.html. Everything is set with
   textContent, so CMS content can never inject HTML.
   To use a CMS/database, change only loadContent().
   ================================================================== */

(function () {
  "use strict";

  const PLACEHOLDER = "assets/images/placeholder-dish.svg";

  // Dev-only test switches: ?content=edge (no articles, no disclaimer,
  // missing hero image, long title) to check the edge cases.
  async function loadContent() {
    const content = window.HEALTH_BENEFITS_CONTENT;
    if (new URLSearchParams(location.search).get("content") === "edge") {
      return { ...content, heroImage: { url: "missing.jpg", alt: content.heroImage.alt }, articles: [], disclaimer: "" };
    }
    return content;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  const mount = (name) => document.querySelector(`[data-mount="${name}"]`);
  const articleId = (article) => `benefit-${article.id}`;

  function renderWatermark(target, text) {
    target.textContent = text || "";
    if (!text) return;
    // Fit the word to the content column with whatever font actually
    // loaded: CSS gives a close first guess; this makes it exact.
    const container = document.querySelector(".hb-top .hb-container");
    function fit() {
      const cs = getComputedStyle(container);
      const contentW = container.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const share = parseFloat(getComputedStyle(target).getPropertyValue("--hb-wm-fill")) || 0.96;
      const tuck = parseFloat(getComputedStyle(target).getPropertyValue("--hb-wm-tuck")) || 0.3;
      target.style.fontSize = "100px";
      const perPx = target.getBoundingClientRect().width / 100;
      if (!perPx) return;
      const size = (contentW * share) / perPx;
      target.style.fontSize = `${size}px`;
      // where the capitals start inside the 1-line box, and how tall they are
      const ws = getComputedStyle(target);
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.font = `${ws.fontWeight} ${size}px ${ws.fontFamily}`;
      const m = ctx.measureText(target.textContent);
      const ascent = m.fontBoundingBoxAscent, descent = m.fontBoundingBoxDescent;
      if (!ascent || !m.actualBoundingBoxAscent) return; // old browser: keep the CSS guess
      const capTop = (size - (ascent + descent)) / 2 + ascent - m.actualBoundingBoxAscent;
      target.style.top = `${-(capTop + m.actualBoundingBoxAscent * tuck)}px`;
    }
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(container);
  }

  function renderIntro(target, content) {
    const [first, ...rest] = content.headlineLines || [];
    const h1 = el("h1", "hb-headline");
    h1.id = "hb-title";
    h1.appendChild(el("span", "hb-headline__line", first));
    // further lines continue the same heading, each on its own line
    rest.forEach((line) => h1.appendChild(el("span", "hb-headline__line hb-headline__line--sub", line)));

    const nodes = [h1, el("p", "hb-intro__text", content.intro)];

    const firstArticle = (content.articles || [])[0];
    if (firstArticle && content.learnMoreLabel) {
      const link = el("a", "hb-learn-more", content.learnMoreLabel);
      link.href = `#${articleId(firstArticle)}`;
      link.addEventListener("click", (event) => {
        const target = document.getElementById(articleId(firstArticle));
        if (!target) return;
        event.preventDefault();
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        history.replaceState(null, "", link.hash);
        // move keyboard focus with the scroll, without a second jump
        target.focus({ preventScroll: true });
      });
      nodes.push(link);
    }
    target.replaceChildren(...nodes);
  }

  function renderHero(target, image) {
    const img = el("img", "hb-hero__img");
    img.alt = (image && image.alt) || "";
    img.width = 1200;
    img.height = 642;
    img.decoding = "async";
    img.addEventListener("error", () => {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "true";
      img.src = PLACEHOLDER;
    });
    img.src = (image && image.url) || PLACEHOLDER;
    target.replaceChildren(img);
  }

  function renderArticles(target, articles, disclaimer) {
    const nodes = (articles || []).map((article) => {
      const node = el("article", "hb-article");
      node.id = articleId(article);
      node.tabIndex = -1; // focus target for "Learn more"
      const title = el("h2", "hb-article__title", article.title);
      title.id = `${node.id}-title`;
      node.setAttribute("aria-labelledby", title.id);
      node.appendChild(title);
      (article.paragraphs || []).forEach((para) => {
        const p = el("p", "hb-article__text");
        if (para.label) p.append(el("strong", "hb-article__label", para.label), document.createTextNode(" "));
        p.appendChild(document.createTextNode(para.text));
        node.appendChild(p);
      });
      return node;
    });
    if (disclaimer) nodes.push(el("p", "hb-disclaimer", disclaimer));
    target.replaceChildren(...nodes);
    target.hidden = nodes.length === 0;
  }

  async function init() {
    const content = await loadContent();
    if (!content) return;
    renderWatermark(mount("watermark"), content.watermark);
    renderIntro(mount("intro"), content);
    renderHero(mount("hero"), content.heroImage);
    renderArticles(mount("articles"), content.articles, content.disclaimer);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
