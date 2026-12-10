/* ==================================================================
   mockCart.js – Sample cart for the "Customize your meal" page
   ------------------------------------------------------------------
   Classic script: exposes window.MOCK_CART.

   CartItem shape:
     {
       id:        string    // cart line id (unique per line)
       productId: string    // the product this line is for (see mockProducts.js)
       name:      string
       imageUrl?: string    // missing/broken -> local grey placeholder
       imageAlt?: string
       unitPrice: number    // price of ONE dish, without add-ons
       currency:  string    // ISO 4217, e.g. "USD"
       quantity:  number    // 1–20
       addOns: { id: string; name: string; price?: number; selected: boolean }[]
     }

   SWAPPING IN A REAL API / DATABASE LATER
   ---------------------------------------
   Nothing reads MOCK_CART directly except loadCart() in
   customize-meal.js. Replace the body of that one function with a
   fetch, e.g.

     async function loadCart() {
       const res = await fetch("/api/cart", { credentials: "include" });
       if (!res.ok) throw new Error(`Cart request failed: ${res.status}`);
       return res.json();          // -> CartItem[] in the shape above
     }

   and (optionally) send changes back from the store's subscribe()
   callback, e.g. PATCH /api/cart/:id with { quantity, addOns }.
   The cart store, cards and page markup don't change.
   ================================================================== */

window.MOCK_CART = [
  {
    id: "line-1",
    productId: "jollof-rice",
    name: "Jollof Rice with Grilled Chicken",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Smoky jollof rice with grilled chicken and fried plantain",
    unitPrice: 18.5,
    currency: "USD",
    quantity: 1,
    addOns: [
      { id: "hot-sauce",     name: "Hot sauce",     price: 1.0, selected: true },
      { id: "kelewele",      name: "Kelewele",      price: 3.5, selected: false },
      { id: "extra-chicken", name: "Extra chicken", price: 4.0, selected: true },
      { id: "coleslaw",      name: "Coleslaw",      price: 2.0, selected: false },
      { id: "fried-plantain", name: "Fried plantain", price: 2.5, selected: false },
      { id: "boiled-egg",    name: "Boiled egg",    price: 1.5, selected: true },
      { id: "shito",         name: "Shito",         price: 1.5, selected: false },
      { id: "extra-jollof",  name: "Extra jollof",  price: 3.0, selected: false },
    ],
  },
  {
    id: "line-2",
    productId: "banku-tilapia",
    name: "Banku & Grilled Tilapia",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Banku with a whole grilled tilapia and pepper sauce",
    unitPrice: 24.0,
    currency: "USD",
    quantity: 2,
    addOns: [
      { id: "shito",       name: "Shito",       price: 1.5, selected: true },
      { id: "extra-banku", name: "Extra banku", price: 2.5, selected: false },
    ],
  },
  {
    id: "line-3",
    productId: "waakye-special",
    name: "Waakye Special with Gari, Spaghetti, Boiled Egg and Fried Fish",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Waakye with gari, spaghetti, boiled egg and fried fish",
    unitPrice: 15.75,
    currency: "USD",
    quantity: 1,
    addOns: [
      { id: "wele",       name: "Wele",       price: 2.0,  selected: false },
      { id: "avocado",    name: "Avocado",    price: 2.25, selected: true },
      { id: "fried-fish", name: "Fried fish", price: 4.5,  selected: false },
    ],
  },
];
