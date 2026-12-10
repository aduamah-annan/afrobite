/* ==================================================================
   pickupContactConfig.js – Text and form settings for pickup-contact.html
   (and the order-confirmed.html placeholder)
   ------------------------------------------------------------------
   Classic script: exposes window.PICKUP_CONTACT_CONFIG.
   **Double asterisks** mark bold words; the page turns them into
   <strong> safely (text only, never HTML).
   The order total is NOT here: it comes from the shared cart (CartStore).
   ================================================================== */

window.PICKUP_CONTACT_CONFIG = {
  orderTotalLabel: "Order total:",

  title: "How can we contact you for Pickup",
  group1Label: "Enter your **name** and **location**",
  group2Label: "Enter your **email** and **phone number**",
  emailHelp: "We will email you a receipt and send order updates to your mobile phone via SMS or iMessage",
  phoneHelp: "Phone number you enter can't be changed after you place your order, so please make sure it's correct.",
  pickupNote: "Location for pickup will be sent to you via email after **you confirm your order**",
  buttonLabel: "confirm your order",
  buttonBusyLabel: "Confirming…",
  paymentNote: "**NOTE:** Payment will only be made during pickup",

  // Form fields, in visual (and Tab) order. `help` names a text above.
  fields: [
    { name: "firstName", group: 1, label: "First name",   placeholder: "first name",  autocomplete: "given-name" },
    { name: "lastName",  group: 1, label: "Last name",    placeholder: "last name",   autocomplete: "family-name" },
    { name: "country",   group: 1, label: "Country",      placeholder: "country",     autocomplete: "country-name" },
    { name: "stateTown", group: 1, label: "State / town", placeholder: "state, town", autocomplete: "address-level2" },
    { name: "email", group: 2, label: "Email", placeholder: "email", autocomplete: "email", type: "email", help: "emailHelp" },
    { name: "phone", group: 2, label: "Phone number", placeholder: "phone number", autocomplete: "tel", type: "tel", inputmode: "tel", help: "phoneHelp" },
  ],

  errors: {
    required: {
      firstName: "Please enter your first name.",
      lastName: "Please enter your last name.",
      country: "Please enter your country.",
      stateTown: "Please enter your state or town.",
      email: "Please enter your email address.",
      phone: "Please enter your phone number.",
    },
    email: "Please enter a valid email address, for example name@example.com.",
    phone: "Please enter a valid phone number with 7 to 15 digits (spaces, dashes, brackets and a leading + are fine).",
  },

  empty: {
    message: "Your cart is empty",
    button: "Back to Menu",
  },

  routes: {
    menu: "menu.html",
    confirmed: "order-confirmed.html", // placeholder until real order placement exists
  },

  // order-confirmed.html (placeholder). {name} = first name, {email}, {total}
  confirmed: {
    title: "Order confirmed",
    message: "Thank you, {name}! Your order of {total} is confirmed. We'll email the pickup location to {email}.",
    paymentNote: "**NOTE:** Payment will only be made during pickup",
    missing: "There's no recent order to show.",
    button: "Back to Menu",
  },
};
