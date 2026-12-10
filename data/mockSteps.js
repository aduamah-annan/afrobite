/* ==================================================================
   mockSteps.js – "How to order" steps for the timeline on menu.html
   ------------------------------------------------------------------
   Exposes one global: window.MOCK_STEPS, an array of:
     {
       id: string,
       number?: number,     // display number; falls back to position (1, 2, 3...)
       title: string,
       description: string,
       imageUrl?: string,   // later: a screenshot of the button to press
       imageAlt?: string,
     }
   Numbers are zero-padded on screen ("01", "02"...).
   To use a database, return this same shape from loadMenuData() in
   menu-page.js (see the comment there).
   ================================================================== */

window.MOCK_STEPS = [
  {
    id: "browse",
    number: 1,
    title: "Browse the menu",
    description: "Scroll through today's dishes and tap the one you're craving. Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Screenshot of the menu with a dish card highlighted",
  },
  {
    id: "add-ons",
    number: 2,
    title: "Pick your add-ons",
    description: "Tap the + next to extras like shito or kelewele to add them to your plate. Sed do eiusmod tempor incididunt ut labore.",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Screenshot of the add-ons row with one add-on selected",
  },
  {
    id: "add-to-cart",
    number: 3,
    title: "Add to cart",
    description: "Press Buy now and your dish, with its add-ons, goes straight into your cart. Ut enim ad minim veniam, quis nostrud.",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Screenshot of the Buy now button",
  },
  {
    id: "checkout",
    number: 4,
    title: "Checkout",
    description: "Open the cart, confirm your address and pay. We'll bring it right to your doorstep. Duis aute irure dolor in reprehenderit.",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Screenshot of the checkout screen",
  },
];
