/* ==================================================================
   menuPageConfig.js – Fixed text and media for menu.html
   ------------------------------------------------------------------
   Exposes one global: window.MENU_PAGE_CONFIG. Read by menu-page.js.
   Products come from data/catalog.js (via window.Catalog) and steps from
   data/mockSteps.js; this file only holds section copy and settings.
   ================================================================== */

window.MENU_PAGE_CONFIG = {
  // STEP 1: "What are you Craving for Today!!"
  // The heading renders as: before + " " + emphasis + " " + after,
  // with `emphasis` shown bigger and bolder.
  craving: {
    before: "What are you",
    emphasis: "Craving",
    after: "for Today!!",
    carouselLabel: "Today's dishes",
  },

  // STEP 2: "Not sure about what to get today? Let us guide you."
  // Lists the dishes (paged, see pageSize); each row has id "guide-<productId>" (home page "Learn more" jumps there).
  guide: {
    title: "Not sure about what to get today?",
    subtitle: "Let us guide you.",
    orderLabel: "Order now",
    learnMoreLabel: "Learn more",   // link under each dish's text; opens the dish details pop-up (handleLearnMore() in menu-page.js)
    readReviewsLabel: "Read reviews", // pop-up: link at the right of the Order now bar, scrolls to the reviews
    meteors: true,                  // decorative falling meteors behind the panel
    // Every dish by name: a card beside the dishes on wide screens (1280px+),
    // a "See the full menu" link + full-screen list below that.
    fullMenu: {
      title: "Full menu",
      count: "{count} dishes",
      openLabel: "See the full menu",
      closeLabel: "Close the full menu",
      soldOut: "Sold out",
      // group headings per catalog category; a category not listed here is capitalised
      categoryLabels: { rice: "Rice", soup: "Soup", stew: "Stews", grill: "Grill", fish: "Fish", couscous: "Couscous", snack: "Snacks" },
    },

    // Paging: only the `pageSize` most popular dishes show at first; each
    // "View more" click shows `pageSize` more (hidden when nothing is left).
    // A dish picked from the full menu is added at the end.
    pageSize: 4,
    viewMoreLabel: "View more",
    viewLessLabel: "View less",                     // back to the first pageSize dishes; shows only when more are showing
    viewMoreAriaLabel: "View {count} more dishes",   // read by screen readers
    viewMoreStatus: "Showing {shown} of {total} dishes",

    // Search + category chips above the list (renderGuide in menu-page.js).
    // Searches each dish's name, category, tags, ingredients and description;
    // only the matching dishes are shown, best match first, then by popularity.
  },

  // STEP 3: "How to order a meal" video
  howToOrder: {
    label: "How to order a meal",
    video: {
      videoSrc: "",                                   // e.g. "assets/videos/how-to-order.mp4"
      posterSrc: "assets/images/placeholder-dish.svg", // shown before play (only with a videoSrc)
      placeholderText: "Video of how to order a food successfully",
      title: "How to order a meal on A&A Afrobite",  // accessible name for the video
    },
  },

  // STEP 4: step-by-step timeline (steps come from data/mockSteps.js)
  steps: {
    label: "Steps",
  },
};
