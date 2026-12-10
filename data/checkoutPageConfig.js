/* ==================================================================
   checkoutPageConfig.js – Text, labels and settings for checkout.html
   ------------------------------------------------------------------
   Classic script: exposes window.CHECKOUT_PAGE_CONFIG.
   The cart itself is NOT here: checkout.html uses the same cart as the
   "Customize your meal" page (saved in the browser by CartStore, starting
   from data/mockCart.js). Every number on the page is calculated from it.
   ================================================================== */

window.CHECKOUT_PAGE_CONFIG = {
  title: "Checkout", // shown as "Checkout (N)", N = number of dishes

  // Top band: "Want to add something else? Click on [Here] to return to the menu."
  band: {
    before: "Want to add something else? Click on",
    button: "Here",
    after: "to return to the",
    strong: "menu.",
  },

  columns: {
    remove: "Remove",
    product: "Product",
    price: "Price",
    qty: "Adjust Qty",
    subtotal: "Sub Total",
  },
  removeLabel: "Remove",           // aria-label: "Remove [dish]"
  mobileQtyLabel: "Qty",
  mobileSubtotalLabel: "Sub Total:",

  summary: {
    title: "Order summary",
    items: "Items",
    subtotal: "Sub Total",
    shipping: "Shipping",
    total: "Total",
    button: "Checkout",
  },
  mobileTotalLabel: "Total:",

  // Shipping cost in the cart's currency (0 shows as "$0.00").
  // Later: calculate it on the server from the delivery address.
  shipping: 0,

  empty: {
    message: "Your cart is empty",
    button: "Back to Menu",
  },

  routes: {
    menu: "menu.html",
    placeOrder: "pickup-contact.html", // next step: contact details for pickup
  },

  quantity: { min: 1, max: 20 },
};
