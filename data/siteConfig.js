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
    // Search (components/site-search): the nav's search box on desktop,
    // a full-screen search from the search icon on phones.
    search: {
      placeholder: "Search here...",
      overlayPlaceholder: "Search dishes",        // phones' full-screen search
      label: "Search dishes",
      openLabel: "Search dishes",                 // the phones' search icon
      closeLabel: "Close search",
      // suggestions
      popularTitle: "Popular searches",
      popular: ["Jollof", "Waakye", "Spicy", "Soup", "Fish", "Vegetarian"],
      dishesTitle: "Popular dishes",              // empty box: the most popular dishes
      matchesTitle: "Dishes",
      termsTitle: "Search for",
      searchFor: "Search for “{query}”",
      noMatch: "No dishes match “{query}”. Try a popular search:",
      maxDishes: 5,
      maxTerms: 4,
      // where a search / a dish goes ({query} and {id} are filled in)
      resultsHref: "menu.html?q={query}",
      dishHref: "menu.html#guide-{id}",
    },
    cart: {
      href: "customize-meal.html", // the cart page ("Customize your meal")
      count: 0,                    // shown until a saved cart exists (see storageKey)
      storageKey: "aa-afrobite-cart", // where the cart is saved in the browser (localStorage)
    },
  },
};
