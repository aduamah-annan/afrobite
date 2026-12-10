/* ==================================================================
   customizePageConfig.js – Text and routes for customize-meal.html
   ------------------------------------------------------------------
   Classic script: exposes window.CUSTOMIZE_PAGE_CONFIG.
   All visible wording lives here so it can be edited (or moved to a
   CMS) without touching the components.

   Button labels change with the screen size: `desktop` is used on
   tablets and desktops (768px and up), `mobile` below 768px. The
   instructions name the buttons with these SAME labels, so they always
   match what's on screen.
   ================================================================== */

window.CUSTOMIZE_PAGE_CONFIG = {
  title: "Customize your meal",
  subtitle: "Build your plate your way: pick a base, add your sides, choose your sauce and finish it with your favourite extras.",

  buttons: {
    checkout: { desktop: "Proceed to Checkout", mobile: "Checkout" },
    menu:     { desktop: "Return to Menu",      mobile: "Menu" },
  },

  // One array per line. Strings are plain text; { button: "checkout" }
  // inserts that button's current label; { strong: "OR" } is bold text.
  instructions: [
    ["Click or tap on the ", { button: "checkout" }, " button to place your order"],
    [{ strong: "OR" }],
    ["Click or tap on the ", { button: "menu" }, " button if you wish to add more dishes to your cart"],
  ],

  subtotalLabel: "subtotal:",
  unitPriceLabel: "Unit Price:",
  qtyLabel: "Qty",
  addLabel: "Add",
  removeLabel: "Remove",
  deleteLabel: "Delete",

  // Pop-up after a dish is deleted. {name} = the dish.
  undo: {
    message: "{name} was removed from your cart",
    button: "Undo",
    durationMs: 6000, // stays longer while hovered or focused
  },

  meteors: true, // decorative falling meteors behind the heading and cards (as on the menu page)

  empty: {
    message: "Your cart is empty",
    button: "Back to Menu",
  },

  routes: {
    menu: "menu.html",
    checkout: "checkout.html",
  },

  quantity: { min: 1, max: 20 },
};
