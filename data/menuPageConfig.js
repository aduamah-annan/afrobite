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

    // Paging: only the `pageSize` most popular dishes show at first; each
    // "View more" click shows `pageSize` more. Hidden when nothing is left.
    pageSize: 4,
    viewMoreLabel: "View more",
    viewMoreAriaLabel: "View {count} more dishes",   // read by screen readers
    viewMoreStatus: "Showing {shown} of {total} dishes",

    // Search + category chips above the list (renderGuide in menu-page.js).
    // Searches each dish's name, category, tags, ingredients and description;
    // only the matching dishes are shown, best match first, then by popularity.
    search: {
      label: "Search dishes",
      placeholder: "To find dishes quickly, search here",
      placeholderShort: "Search dishes", // phones: the long one doesn't fit at 16px (smaller text makes iPhones zoom in)
      submitLabel: "Search",
      chipsLabel: "Filter by type",
      allLabel: "All",
      // chip text per catalog category; a category not listed here is capitalised
      categoryLabels: { rice: "Rice", soup: "Soup", fish: "Fish", couscous: "Couscous", snack: "Snacks" },
      // "{count} {noun}" + " for “{query}”" + " in {category}"
      results: "{count} {noun}",
      forQuery: " for “{query}”",
      inCategory: " in {category}",
      nounOne: "dish",
      nounMany: "dishes",
      clearLabel: "Clear search",
      emptyTitle: "No dishes match your search",
      emptyText: "Try another word, like a meat, a spice or a country. Or try one of our most popular dishes:",
      suggestionCount: 3,
    },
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
