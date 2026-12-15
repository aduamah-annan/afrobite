/* ==================================================================
   mockCart.js – Sample starting cart (DEVELOPMENT DATA)
   ------------------------------------------------------------------
   Classic script: exposes window.MOCK_CART. Used by the cart pages only
   while the browser has no saved cart yet (or after ?cart=reset).

   A cart line stores ONLY what the customer chose. Everything else
   (name, price, photo, add-on names and prices) comes from
   data/catalog.js, so it can never go out of date:

     {
       id:               string     // cart line id, unique per line
       productId:        string     // an id from CATALOG.products
       quantity:         number     // 1–20
       selectedAddOnIds: string[]   // ids from that dish's addOnIds ([] = none)
     }

   This is also the shape that is saved in the browser and the shape to
   send to an API later (e.g. POST /api/cart).
   ================================================================== */

window.MOCK_CART = [
  { id: "line-1", productId: "jollof-rice",     quantity: 1, selectedAddOnIds: ["shito", "grilled-chicken", "boiled-egg", "fried-plantain"] },
  { id: "line-2", productId: "banku-tilapia",   quantity: 2, selectedAddOnIds: ["shito"] },
  { id: "line-3", productId: "waakye-special",  quantity: 1, selectedAddOnIds: ["avocado"] },
];
