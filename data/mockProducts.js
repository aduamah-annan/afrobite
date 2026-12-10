/* ==================================================================
   mockProducts.js – Sample data for the ProductCard component
   ------------------------------------------------------------------
   Exposes one global: window.MOCK_PRODUCTS (an array of Product
   objects; the shape is documented in components/product-card/product-card.js).

   Each entry is chosen to exercise an edge case:
     1. Jollof Rice ......... typical card, 2 short add-ons that fit (no scroll buttons), USD
     2. Waakye .............. very long name (2-line clamp), GHS
     3. Banku & Tilapia ..... very long description (1-line ellipsis)
     4. Kelewele ............ zero add-ons (row hidden), no price label
     5. Fufu & Light Soup ... six add-ons incl. a long name (row overflows ->
                              scroll buttons appear), NGN
     6. Attiéké & Lamb ...... missing image (placeholder), sold out, XOF

   ---------------- SWAPPING IN A REAL API / DATABASE ----------------
   The demo page reads products through ONE function, loadProducts()
   in product-card-demo.html. To go live, replace its body with a fetch:

     async function loadProducts() {
       const res = await fetch("/api/products");          // your endpoint
       if (!res.ok) throw new Error(`HTTP ${res.status}`);
       return res.json();                                 // Product[]
     }

   As long as the API returns objects with the same fields as below
   (id, name, description, price, currency, priceLabel?, imageUrl?,
   imageAlt?, addOns?, isAvailable?), the card needs no changes.
   Map column names in loadProducts() if your database uses different
   ones (e.g. image_url -> imageUrl, price_cents / 100 -> price).
   Then delete this file and its <script> tag.
   ------------------------------------------------------------------

   Menu page extras (used by the "Let us guide you" section on menu.html):
     longDescription  string[]  2 persuasive paragraphs ("why you'll love it")
     isFeatured       boolean   true = shown in the guide section (3 of 6 here)
   The menu page loads products through loadMenuData() in menu-page.js;
   swap that function's body for a fetch, exactly as described above.

   Images: every imageUrl points at the local grey placeholder so the
   pages work offline. Replace with real photos, e.g. "assets/images/jollof.jpg".
   A missing or broken imageUrl also falls back to that placeholder.
   ================================================================== */

window.MOCK_PRODUCTS = [
  {
    id: "jollof-rice",
    name: "Jollof Rice",
    description: "Smoky party-style jollof with fried plantain and grilled chicken.",
    price: 29.99,
    currency: "USD",
    priceLabel: ":price",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "A plate of red jollof rice with grilled chicken and plantain",
    addOns: [
      { id: "hot-sauce", name: "Hot sauce", price: 1.5 },
      { id: "kelewele", name: "Kelewele", price: 3 },
    ],
    isAvailable: true,
    isFeatured: true,
    longDescription: [
      "Our jollof is cooked low and slow over firewood until every grain soaks up the smoky tomato and pepper base, the way it's done at the best Ghanaian parties. Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
      "Paired with sweet fried plantain and juicy grilled chicken, it's the plate that settles every jollof debate. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
    ],
  },
  {
    id: "waakye-special",
    name: "Waakye Special with Gari, Spaghetti, Boiled Egg, Wele and Fried Fish",
    description: "Rice and beans cooked with sorghum leaves, served with all the extras.",
    price: 85,
    currency: "GHS",
    priceLabel: "per plate",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Waakye served with spaghetti, egg and fried fish",
    addOns: [
      { id: "shito", name: "Shito", price: 5 },
      { id: "avocado", name: "Avocado", price: 8 },
    ],
    isAvailable: true,
    isFeatured: false,
    longDescription: [
      "Waakye is breakfast, lunch and comfort food in one bowl: rice and beans tinted deep red with sorghum leaves. Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
      "Load it up with gari, spaghetti, egg, wele and fried fish for the full street-side experience. Ut enim ad minim veniam, quis nostrud exercitation.",
    ],
  },
  {
    id: "banku-tilapia",
    name: "Banku & Grilled Tilapia",
    description:
      "Fermented corn and cassava dough served with a whole charcoal-grilled tilapia, fresh pepper sauce ground in an asanka, sliced onions and tomatoes, finished with a squeeze of lime.",
    price: 24.5,
    currency: "USD",
    priceLabel: ":price",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Banku with a whole grilled tilapia and pepper sauce",
    addOns: [
      { id: "extra-pepper", name: "Extra pepper", price: 1 },
      { id: "extra-banku", name: "Extra banku", price: 2.5 },
    ],
    isAvailable: true,
    isFeatured: true,
    longDescription: [
      "Soft, slightly tangy banku meets a whole tilapia grilled over charcoal until the skin crackles. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.",
      "A fiery fresh pepper sauce ties it all together; tear, dip and repeat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore.",
    ],
  },
  {
    id: "kelewele",
    name: "Kelewele",
    description: "Spicy ginger-and-pepper fried ripe plantain cubes.",
    price: 6.75,
    currency: "USD",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "Golden cubes of spiced fried plantain",
    addOns: [],
    isAvailable: true,
    isFeatured: false,
    longDescription: [
      "Ripe plantain cubes tossed in ginger, chilli and spice, then fried until caramelised at the edges. Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
      "The perfect snack on its own or the side that steals the show. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia.",
    ],
  },
  {
    id: "fufu-light-soup",
    name: "Fufu & Light Soup",
    description: "Pounded cassava and plantain in a light tomato and goat-meat soup.",
    price: 4500,
    currency: "NGN",
    priceLabel: ":price",
    imageUrl: "assets/images/placeholder-dish.svg",
    imageAlt: "A bowl of fufu in light soup with goat meat",
    addOns: [
      { id: "goat-meat", name: "Goat meat", price: 1200 },
      { id: "extra-spicy-shito", name: "Extra spicy shito sauce", price: 500 },
      { id: "wele", name: "Wele", price: 600 },
      { id: "snail", name: "Snail", price: 1500 },
      { id: "extra-fufu", name: "Extra fufu", price: 800 },
      { id: "hot-pepper", name: "Hot pepper", price: 200 },
    ],
    isAvailable: true,
    isFeatured: true,
    longDescription: [
      "Smooth, stretchy fufu pounded from cassava and plantain, served in a light, peppery tomato soup with tender goat meat. Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
      "It's warming, filling and best eaten with your hands, just like home. Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit.",
    ],
  },
  {
    id: "attieke-lamb",
    name: "Attiéké & Braised Lamb",
    description: "Ivorian cassava couscous with slow-braised lamb and onion relish.",
    price: 6500,
    currency: "XOF",
    priceLabel: ":price",
    // imageUrl intentionally missing -> shows the placeholder
    imageAlt: "Attiéké with braised lamb",
    addOns: [
      { id: "alloco", name: "Alloco", price: 1000 },
      { id: "chili-oil", name: "Chili oil", price: 300 },
    ],
    isAvailable: false,
    isFeatured: false,
    longDescription: [
      "Light, fluffy attiéké, the Ivorian cassava couscous, alongside lamb braised until it falls off the bone. Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
      "A sharp onion and tomato relish cuts through the richness for a perfectly balanced plate. Quis autem vel eum iure reprehenderit qui in ea voluptate.",
    ],
  },
];
