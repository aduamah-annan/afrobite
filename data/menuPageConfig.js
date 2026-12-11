/* ==================================================================
   menuPageConfig.js – Fixed text and media for menu.html
   ------------------------------------------------------------------
   Exposes one global: window.MENU_PAGE_CONFIG. Read by menu-page.js.
   Products come from data/catalog.js (via window.Catalog) and steps from
   data/mockSteps.js; this file only holds section copy and settings.
   ================================================================== */

window.MENU_PAGE_CONFIG = {
  // STEP 1: "What are you craving for Today!!"
  // The heading renders as: before + " " + emphasis + " " + after,
  // with `emphasis` shown bigger and bolder.
  craving: {
    before: "What are you",
    emphasis: "craving",
    after: "for Today!!",
    carouselLabel: "Today's dishes",
  },

  // STEP 2: "Not sure what to get today? Let us guide you."
  // Lists every dish; each row has id "guide-<productId>" (home page "Learn more" jumps there).
  guide: {
    title: "Not sure what to get today?",
    subtitle: "Let us guide you.",
    orderLabel: "Order now",
    learnMoreLabel: "Learn more",   // opens the dish details pop-up (handleLearnMore() in menu-page.js)
    meteors: true,                  // decorative falling meteors behind the panel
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
