/* ==================================================================
   siteConfig.js – Header (navigation bar) content
   ------------------------------------------------------------------
   Exposes one global: window.SITE_CONFIG. Read by
   components/site-header/site-header.js, which renders the nav bar
   into <header data-site-header data-active="...">.

   data-active on the <header> must match one of links[].id; that
   link is marked as the current page (aria-current="page").
   ================================================================== */

window.SITE_CONFIG = {
  header: {
    brand: {
      name: "A&A Afrobite",       // plain text; "&" is escaped automatically
      href: "index.html",
      icon: "star",               // "star" | "square"
    },
    links: [
      { id: "menu",    label: "Menu",           href: "menu.html" },
      { id: "health",  label: "Health benefit", href: "health-benefits.html" },
      { id: "about",   label: "About",          href: "about.html" },
      { id: "contact", label: "Contact",        href: "#footer" },
    ],
    search: {
      placeholder: "Search here...",
      label: "Search",
    },
    // Shown in the bar on phones only (desktop shows the full links).
    mobileLink: { label: "Shop", href: "menu.html" },
    cart: {
      href: "customize-meal.html", // the cart page ("Customize your meal")
      count: 0,                    // shown until a saved cart exists (see storageKey)
      storageKey: "aa-afrobite-cart", // where the cart is saved in the browser (localStorage)
    },
  },
};
