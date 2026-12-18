/* ==================================================================
   catalog.js – Product data for A&A Afrobite (DEVELOPMENT DATA)
   ------------------------------------------------------------------
   Classic script: exposes one global, window.CATALOG.

   Sample data for building and testing the site. Real production data
   can replace it as long as it keeps EXACTLY this shape.

   EVERY PAGE READS IT through components/catalog-store (window.Catalog):
     home page    dish cards, photo galleries, add-ons, reviews, top-3 ranking
     menu page    product cards and the "Let us guide you" section
     cart pages   names, prices, photos and add-ons of every cart line
     all pages    footer "Menu" links and the header cart badge
   Load order on a page: data/catalog.js, then catalog-store.js.
   Check your edits with:  node data/validateCatalog.js

   ---------------------------- THE SHAPE ----------------------------

   @typedef {{ url: string, alt: string }} Photo
     url: path from the site root, e.g. "assets/images/jollof-1.jpg".
          A missing or broken file shows the grey placeholder.
     alt: describes the photo for screen readers (never empty).

   @typedef {Object} Product
   @property {string}   id               unique, lowercase-with-dashes. NEVER rename once used:
                                         carts, reviews, links and stats point to it.
   @property {string}   name
   @property {string}   shortDescription one line, for product cards (cut with "…" if long)
   @property {string}   description      full paragraph, for the home page dish card
   @property {string[]} longDescription  paragraphs for the menu "Let us guide you" section ([] if none)
   @property {number}   price            whole CENTS, without add-ons (2999 = $29.99)
   @property {string}   [priceLabel]     small text beside the price, e.g. "per plate"
   @property {Photo[]}  photos           first = main image everywhere; all = home gallery ([] allowed)
   @property {string[]} addOnIds         ids from CATALOG.addOns, in display order ([] = none)
   @property {string}   category         free-text group, e.g. "rice", "soup", "snack"
   @property {string[]} [tags]           for search later, e.g. ["spicy", "chicken"]
   @property {string[]} [ingredients]    for "Know what is in your meal"
   @property {boolean}  isAvailable      false = "Sold out"
   @property {boolean}  isFeatured       highlighted dish (the menu page "Let us guide you" section now lists every dish)
   @property {number}   orderCount       times ordered (SAMPLE numbers); home page shows the top 3
   @property {number}   sortOrder        menu order, lower first; ties keep file order

   @typedef {Object} AddOn               shared: written once, offered by any dish via addOnIds
   @property {string}   id
   @property {string}   name
   @property {string}   [description]    text on the home page add-on card
   @property {number}   price            whole CENTS (0 = free)
   @property {Photo}    [photo]
   @property {boolean}  isAvailable

   @typedef {Object} Review              linked to a dish by productId
   @property {string}   id
   @property {string}   productId        an id from CATALOG.products
   @property {string}   authorName
   @property {string}   [avatarUrl]      "" or missing = grey placeholder
   @property {number}   rating           whole number 1–5 (the average is calculated, never stored)
   @property {string}   text
   @property {string}   date             "YYYY-MM-DD"; the page shows "2 weeks ago" itself

   @typedef {Object} Catalog
   @property {number}    schemaVersion   bump if the shape ever changes
   @property {string}    currency        ONE currency for every price ("USD")
   @property {Product[]} products
   @property {AddOn[]}   addOns
   @property {Review[]}  reviews

   ------------------------------ RULES ------------------------------
   (data/validateCatalog.js checks all of them)
   1. Every id is unique in its list and lowercase-with-dashes.
   2. Prices are whole numbers >= 0 in cents: no decimals, no "$", no strings.
   3. Every addOnIds entry exists in addOns; every review productId exists in products.
   4. rating is a whole number 1–5; date is "YYYY-MM-DD" and not in the future.
   5. Required text is never empty. Optional fields may be left out, but are never null.
   6. Plain text only: pages set text with textContent, so HTML shows as typed.
   7. Keep it JSON-compatible: no functions, no calculated values, no undefined.
      Then it can become products.json, an API response or database rows unchanged.

   ------------------ SWAPPING IN A REAL API LATER ------------------
   The pages will read this through one helper. To go live, that helper
   does fetch("/api/catalog") and gets back this same shape. Then delete
   this file and its <script> tag.
   ================================================================== */

/** @type {Catalog} */
window.CATALOG = {
  schemaVersion: 1,
  currency: "USD",

  // ================================================================
  // PRODUCTS (dishes). Edge cases covered:
  //   attieke-lamb ....... 6 photos, 6 add-ons
  //   banku-tilapia ...... very long description, 8 photos
  //   fufu-light-soup .... many add-ons (row overflows -> scroll buttons), SOLD OUT
  //   jollof-rice ........ typical dish, 7 photos
  //   waakye-special ..... very long name, no photos (placeholder)
  //   kelewele ........... no add-ons, no priceLabel, 1 photo, no reviews
  //   attieke-lamb ....... longest description (guide section cuts it at 15 lines)
  //   reviews ............ short, medium (> 3 lines) and very long (> 10 lines) texts
  // ================================================================
  products: [
    {
      id: "attieke-lamb",
      name: "Attieke with Lamb Meat",
      shortDescription: "Ivorian cassava couscous with spice-grilled lamb and a fresh chilli relish.",
      description: "Light, fluffy attiéké, the slightly tangy fermented cassava couscous of Côte d'Ivoire, served with tender lamb grilled with garlic, onion and West African spices, and finished with a fresh tomato, onion and chilli relish.",
      longDescription: [
        "Light, fluffy attiéké, the Ivorian cassava couscous, alongside lamb grilled until it is tender and full of spice.",
        "Attiéké starts as fresh cassava that is peeled, grated and left to ferment gently for a day or two. It is then pressed supabase/menu-replace.sql, dried and steamed until every grain is separate and soft, with a mild, pleasant tang that makes it the perfect partner for rich, smoky meat.",
        "Our lamb is cut from the shoulder and marinated overnight in garlic, ginger, onion, black pepper and a blend of West African spices. It is grilled over charcoal until the outside is caramelised and the inside stays juicy, then rested and sliced so every piece carries the marinade.",
        "On the side you get a sharp onion, tomato and chilli relish, chopped fresh every morning and dressed with lime and a little oil. It cuts through the richness of the lamb and wakes up the attiéké with every forkful.",
        "This is the dish you find at the maquis of Abidjan late into the evening: simple, generous and made to be shared. Many of our customers add fried plantain or an avocado salad to make it a full feast.",
        "Spice level: medium. Ask for extra hot pepper sauce if you like real heat, or leave the relish on the side for children and anyone who prefers it mild.",
        "Allergens: none of the major allergens are used in the base dish. The kitchen also handles fish, eggs and peanuts, so please tell us about any allergy when you order.",
      ],
      price: 2000,
      priceLabel: "per plate",
      photos: [
        { url: "product_attieke-with-lamb-meat_01.jpg", alt: "Attieke with Lamb Meat, photo 1 of 5" },
        { url: "product_attieke-with-lamb-meat_02.jpg", alt: "Attieke with Lamb Meat, photo 2 of 5" },
        { url: "product_attieke-with-lamb-meat_03.jpg", alt: "Attieke with Lamb Meat, photo 3 of 5" },
        { url: "product_attieke-with-lamb-meat_04.jpg", alt: "Attieke with Lamb Meat, photo 4 of 5" },
        { url: "product_attieke-with-lamb-meat_05.jpg", alt: "Attieke with Lamb Meat, photo 5 of 5" },
      ],
      addOnIds: ["fried-plantain", "grilled-tilapia", "extra-lamb", "hot-pepper-sauce", "avocado-salad", "boiled-egg"],
      category: "couscous",
      tags: ["lamb", "ivorian", "spicy"],
      ingredients: ["cassava", "lamb", "garlic", "onion", "tomato", "chilli"],
      isAvailable: true,
      isFeatured: true,
      orderCount: 295,
      sortOrder: 1,
    },
    {
      id: "banku-tilapia",
      name: "Banku with Tilapia",
      shortDescription: "Soft banku with a whole charcoal-grilled tilapia and fresh pepper sauce.",
      description: "Soft, smooth banku, a lightly fermented corn and cassava dough from Ghana, served with a whole tilapia grilled over charcoal with ginger, garlic and spices, plus a fresh pepper and tomato sauce and sliced onions on the side. The fish is cleaned, scored and marinated overnight so the spices reach the bone, then grilled slowly until the skin is crisp and the flesh is moist, the way it is done at the roadside grills of Accra.",
      longDescription: [
        "Soft, slightly tangy banku meets a whole tilapia grilled over charcoal until the skin crackles.",
        "Banku is made from corn and cassava dough that is fermented for a few days, then cooked and stirred by hand until it is smooth and stretchy. It has a gentle sourness that balances the heat of the pepper sauce.",
        "The tilapia is cleaned, scored and marinated overnight in ginger, garlic, onion and spices, so the flavour reaches all the way to the bone. It is then grilled slowly until the skin is crisp and the flesh is moist and flaky.",
        "A fiery fresh pepper sauce, ground with tomato and onion, ties it all together: tear off a piece of banku, dip it in the pepper, take some fish and repeat. Mind the bones.",
      ],
      price: 1650,
      priceLabel: "per plate",
      photos: [
        { url: "product_banku-with-tilapia_01.jpg", alt: "Banku with Tilapia, photo 1 of 5" },
        { url: "product_banku-with-tilapia_02.jpg", alt: "Banku with Tilapia, photo 2 of 5" },
        { url: "product_banku-with-tilapia_03.jpg", alt: "Banku with Tilapia, photo 3 of 5" },
        { url: "product_banku-with-tilapia_04.jpg", alt: "Banku with Tilapia, photo 4 of 5" },
        { url: "product_banku-with-tilapia_05.jpg", alt: "Banku with Tilapia, photo 5 of 5" },
      ],
      addOnIds: ["shito", "extra-banku", "kelewele-side", "grilled-chicken", "okro-stew", "fresh-pepper"],
      category: "fish",
      tags: ["fish", "ghanaian", "grilled", "spicy"],
      ingredients: ["corn", "cassava", "tilapia", "ginger", "garlic", "pepper", "tomato", "onion"],
      isAvailable: true,
      isFeatured: true,
      orderCount: 380,
      sortOrder: 2,
    },
    {
      id: "fufu-light-soup",
      name: "Fufu with Light Soup",
      shortDescription: "Pounded cassava and plantain in a light, peppery tomato and goat-meat soup.",
      description: "Pillowy fufu, pounded from cassava and plantain until smooth and stretchy, served in a light, peppery tomato soup slow-cooked with goat meat, garden eggs, ginger and onion. A comforting Ghanaian classic.",
      longDescription: [
        "Smooth, stretchy fufu served in a light, peppery tomato soup with tender goat meat.",
        "Our fufu is pounded from cassava and plantain until it is soft and pillowy. The light soup is simmered for hours with goat meat, garden eggs, ginger, onion and fresh pepper, then strained so it stays clear and light.",
        "It is warming, filling and best eaten with your hands: pinch off a piece of fufu, dip it in the soup and swallow, the traditional way.",
        "Add smoked fish for a deeper flavour, or wele for a soft, chewy bite. Currently sold out: check back soon.",
      ],
      price: 1550,
      priceLabel: "per bowl",
      photos: [
        { url: "product_fufu-with-light-soup_01.jpg", alt: "Fufu with Light Soup, photo 1 of 5" },
        { url: "product_fufu-with-light-soup_02.jpg", alt: "Fufu with Light Soup, photo 2 of 5" },
        { url: "product_fufu-with-light-soup_03.jpg", alt: "Fufu with Light Soup, photo 3 of 5" },
        { url: "product_fufu-with-light-soup_04.jpg", alt: "Fufu with Light Soup, photo 4 of 5" },
        { url: "product_fufu-with-light-soup_05.jpg", alt: "Fufu with Light Soup, photo 5 of 5" },
      ],
      addOnIds: ["extra-goat-meat", "smoked-fish", "extra-fufu", "wele", "boiled-egg", "soup-chicken", "fresh-pepper", "shito"],
      category: "soup",
      tags: ["goat", "ghanaian", "soup"],
      ingredients: ["cassava", "plantain", "goat meat", "tomato", "garden egg", "ginger", "onion", "pepper"],
      isAvailable: false,
      isFeatured: true,
      orderCount: 240,
      sortOrder: 3,
    },
    {
      id: "jollof-rice",
      name: "Jollof Rice with Grilled Chicken",
      shortDescription: "Smoky party-style jollof with grilled chicken, fried plantain and coleslaw.",
      description: "Smoky, party-style jollof rice cooked slowly in a rich tomato, pepper and onion stew until every grain is full of flavour, served with charcoal-grilled chicken, fried plantain and a fresh coleslaw on the side.",
      longDescription: [
        "Our jollof is cooked low and slow until every grain soaks up the smoky tomato and pepper base, the way it's done at the best parties.",
        "The base is a slow-cooked stew of fresh tomatoes, red bell pepper, scotch bonnet and onion, fried down until it is deep red and sweet. The rice is steamed in that stew with thyme, bay leaf and curry powder, and we let the bottom catch a little for that famous smoky party flavour.",
        "The chicken is marinated in ginger, garlic and spices, then grilled over charcoal until the skin is crisp and charred at the edges.",
        "Paired with sweet fried plantain and a fresh, crunchy coleslaw, it's the plate that settles every jollof debate.",
        "Spice level: medium-hot. Add shito or beef suya on the side if you want to turn it into a proper celebration.",
      ],
      price: 1499,
      priceLabel: "per plate",
      photos: [
        { url: "product_jollof-rice-with-grilled-chicken_01.jpg", alt: "Jollof Rice with Grilled Chicken, photo 1 of 5" },
        { url: "product_jollof-rice-with-grilled-chicken_02.jpg", alt: "Jollof Rice with Grilled Chicken, photo 2 of 5" },
        { url: "product_jollof-rice-with-grilled-chicken_03.jpg", alt: "Jollof Rice with Grilled Chicken, photo 3 of 5" },
        { url: "product_jollof-rice-with-grilled-chicken_04.jpg", alt: "Jollof Rice with Grilled Chicken, photo 4 of 5" },
        { url: "product_jollof-rice-with-grilled-chicken_05.jpg", alt: "Jollof Rice with Grilled Chicken, photo 5 of 5" },
      ],
      addOnIds: ["fried-plantain", "grilled-chicken", "beef-suya", "coleslaw", "shito", "boiled-egg"],
      category: "rice",
      tags: ["chicken", "rice", "spicy", "party"],
      ingredients: ["rice", "tomato", "pepper", "onion", "chicken", "plantain", "cabbage", "carrot"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 412,
      sortOrder: 4,
    },
    {
      id: "waakye-special",
      name: "Waakye Special with Gari, Spaghetti, Boiled Egg, Wele and Fried Fish",
      shortDescription: "Rice and beans cooked with sorghum leaves, served with all the extras.",
      description: "Waakye is breakfast, lunch and comfort food in one bowl: rice and beans tinted deep red with sorghum leaves, loaded with gari, spaghetti, a boiled egg, wele and fried fish for the full street-side experience.",
      longDescription: [
        "Rice and beans tinted deep red with sorghum leaves: breakfast, lunch and comfort food in one bowl.",
        "Waakye is cooked by boiling black-eyed beans with dried sorghum leaves until they release their colour, then adding the rice so every grain turns a deep reddish brown with an earthy flavour.",
        "Loaded with gari, spaghetti, a boiled egg, wele and fried fish, and finished with a spoon of shito and a little stew, it is the full street-side experience you queue for in the morning.",
        "Add avocado for a cool, creamy contrast to the spicy shito.",
      ],
      price: 1200,
      priceLabel: "per plate",
      photos: [
        { url: "product_waakye-special_01.jpg", alt: "Waakye Special with Gari, Spaghetti, Boiled Egg, Wele and Fried Fish, photo 1 of 5" },
        { url: "product_waakye-special_02.jpg", alt: "Waakye Special with Gari, Spaghetti, Boiled Egg, Wele and Fried Fish, photo 2 of 5" },
        { url: "product_waakye-special_03.jpg", alt: "Waakye Special with Gari, Spaghetti, Boiled Egg, Wele and Fried Fish, photo 3 of 5" },
        { url: "product_waakye-special_04.jpg", alt: "Waakye Special with Gari, Spaghetti, Boiled Egg, Wele and Fried Fish, photo 4 of 5" },
        { url: "product_waakye-special_05.jpg", alt: "Waakye Special with Gari, Spaghetti, Boiled Egg, Wele and Fried Fish, photo 5 of 5" },
      ],
      addOnIds: ["shito", "avocado", "wele", "fried-fish"],
      category: "rice",
      tags: ["beans", "ghanaian", "breakfast"],
      ingredients: ["rice", "beans", "sorghum leaves", "gari", "spaghetti", "egg", "cow skin", "fish"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 150,
      sortOrder: 5,
    },
    {
      id: "kelewele",
      name: "Kelewele",
      shortDescription: "Spicy ginger-and-pepper fried ripe plantain cubes.",
      description: "Ripe plantain cubes tossed in ginger, chilli and spice, then fried until caramelised at the edges. The perfect snack on its own or the side that steals the show.",
      longDescription: [
        "Ripe plantain cubes tossed in ginger, chilli and spice, then fried until caramelised at the edges.",
        "We use plantains that are fully ripe, with black spots on the skin, so they are sweet inside. The spice paste of fresh ginger, chilli, onion and a pinch of salt clings to every cube as it fries.",
        "Eat it hot as a snack on its own, or as the side that steals the show from any main dish.",
      ],
      price: 599,
      photos: [
        { url: "product_kelewele_01.jpg", alt: "Kelewele, photo 1 of 5" },
        { url: "product_kelewele_02.jpg", alt: "Kelewele, photo 2 of 5" },
        { url: "product_kelewele_03.jpg", alt: "Kelewele, photo 3 of 5" },
        { url: "product_kelewele_04.jpg", alt: "Kelewele, photo 4 of 5" },
        { url: "product_kelewele_05.jpg", alt: "Kelewele, photo 5 of 5" },
      ],
      addOnIds: [],
      category: "snack",
      tags: ["vegetarian", "spicy", "snack"],
      ingredients: ["plantain", "ginger", "chilli", "onion"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 90,
      sortOrder: 6,
    },
    // ---- more well-known African dishes (test data for a longer menu) ----
    {
      id: "egusi-soup",
      name: "Egusi Soup with Pounded Yam",
      shortDescription: "Nigerian melon-seed soup with spinach, beef and stockfish, served with pounded yam.",
      description: "A rich Nigerian soup thickened with ground egusi (melon) seeds, cooked in palm oil with spinach, beef, stockfish and crayfish, and served with soft, stretchy pounded yam for scooping.",
      longDescription: [
        "A rich, nutty Nigerian soup made with ground melon seeds, leafy greens and tender beef, served with smooth pounded yam.",
        "Egusi seeds are ground and fried in palm oil until they form soft, golden curds. We add beef stock, stockfish, crayfish and scotch bonnet, then fold in chopped spinach at the end so it stays bright.",
        "Pinch off a piece of pounded yam, shape it with your fingers and use it to scoop up the soup. It is one of the most loved meals in Nigeria, from family Sundays to weddings.",
      ],
      price: 1750,
      priceLabel: "per bowl",
      photos: [
        { url: "product_egusi-soup-with-pounded-yam_01.jpg", alt: "Egusi Soup with Pounded Yam, photo 1 of 5" },
        { url: "product_egusi-soup-with-pounded-yam_02.jpg", alt: "Egusi Soup with Pounded Yam, photo 2 of 5" },
        { url: "product_egusi-soup-with-pounded-yam_03.jpg", alt: "Egusi Soup with Pounded Yam, photo 3 of 5" },
        { url: "product_egusi-soup-with-pounded-yam_04.jpg", alt: "Egusi Soup with Pounded Yam, photo 4 of 5" },
        { url: "product_egusi-soup-with-pounded-yam_05.jpg", alt: "Egusi Soup with Pounded Yam, photo 5 of 5" },
      ],
      addOnIds: ["extra-pounded-yam", "extra-goat-meat", "smoked-fish", "hot-pepper-sauce"],
      category: "soup",
      tags: ["nigerian", "beef", "melon", "greens"],
      ingredients: ["egusi seeds", "spinach", "beef", "stockfish", "palm oil", "crayfish", "scotch bonnet"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 84,
      sortOrder: 7,
    },
    {
      id: "thieboudienne",
      name: "Thieboudienne",
      shortDescription: "Senegal's national dish: fish and broken rice cooked in a rich tomato sauce.",
      description: "Senegal's national dish: a whole fish stuffed with a parsley, garlic and chilli paste, simmered with vegetables in tomato sauce, then the broken rice is cooked in that same flavourful broth.",
      longDescription: [
        "Senegal's national dish of fish, vegetables and broken rice, all cooked in one rich tomato broth.",
        "The fish is stuffed with rof, a paste of parsley, garlic, chilli and onion, then simmered in tomato sauce with cassava, carrot, cabbage, aubergine and okra. The vegetables are lifted out and the broken rice cooks in the broth until it soaks up every bit of flavour.",
        "It is served with the fish and vegetables on top of the rice, and the crispy rice from the bottom of the pot, the xoon, is the prize everyone fights over.",
      ],
      price: 1950,
      priceLabel: "per plate",
      photos: [
        { url: "product_thieboudienne_01.jpg", alt: "Thieboudienne, photo 1 of 5" },
        { url: "product_thieboudienne_02.jpg", alt: "Thieboudienne, photo 2 of 5" },
        { url: "product_thieboudienne_03.jpg", alt: "Thieboudienne, photo 3 of 5" },
        { url: "product_thieboudienne_04.jpg", alt: "Thieboudienne, photo 4 of 5" },
        { url: "product_thieboudienne_05.jpg", alt: "Thieboudienne, photo 5 of 5" },
      ],
      addOnIds: ["hot-pepper-sauce", "avocado-salad", "fried-plantain"],
      category: "fish",
      tags: ["senegalese", "fish", "rice", "tomato"],
      ingredients: ["white fish", "broken rice", "tomato", "cassava", "carrot", "cabbage", "aubergine", "parsley", "garlic"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 78,
      sortOrder: 8,
    },
    {
      id: "chicken-yassa",
      name: "Chicken Yassa",
      shortDescription: "Senegalese chicken in a tangy lemon and caramelised onion sauce, with rice.",
      description: "Chicken marinated in lemon, mustard and garlic, grilled, then simmered in a mountain of slowly caramelised onions until the sauce is sweet, sharp and glossy. Served with white rice.",
      longDescription: [
        "Tender chicken in a sweet and tangy sauce of slow-cooked onions and lemon, a favourite from the Casamance region of Senegal.",
        "We marinate the chicken overnight in lemon juice, mustard, garlic and chilli, grill it until it chars, then let it finish in the onions, which cook down for nearly an hour until they turn golden and jammy.",
        "Green olives and a little chilli finish the sauce. It is served over fluffy white rice that drinks up all the juices.",
      ],
      price: 1550,
      priceLabel: "per plate",
      photos: [
        { url: "product_chicken-yassa_01.jpg", alt: "Chicken Yassa, photo 1 of 5" },
        { url: "product_chicken-yassa_02.jpg", alt: "Chicken Yassa, photo 2 of 5" },
        { url: "product_chicken-yassa_03.jpg", alt: "Chicken Yassa, photo 3 of 5" },
        { url: "product_chicken-yassa_04.jpg", alt: "Chicken Yassa, photo 4 of 5" },
        { url: "product_chicken-yassa_05.jpg", alt: "Chicken Yassa, photo 5 of 5" },
      ],
      addOnIds: ["white-rice", "fried-plantain", "hot-pepper-sauce"],
      category: "stew",
      tags: ["senegalese", "chicken", "lemon", "onion"],
      ingredients: ["chicken", "onion", "lemon", "mustard", "garlic", "olives", "chilli"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 72,
      sortOrder: 9,
    },
    {
      id: "mafe",
      name: "Mafé Peanut Stew with Beef",
      shortDescription: "West African groundnut stew with tender beef, sweet potato and rice.",
      description: "A thick, comforting peanut stew from Mali and Senegal: beef simmered with tomato, groundnut paste, sweet potato and cabbage until the sauce is velvety. Served with white rice.",
      longDescription: [
        "A thick, comforting groundnut stew with tender beef and vegetables, cooked across Mali, Senegal and the Gambia.",
        "Beef is browned and simmered with onion, tomato and chilli, then peanut paste is stirred in and the stew cooks slowly with sweet potato, carrot and cabbage until the sauce is rich and silky.",
        "It is served over white rice. Ask for extra pepper if you like it hot: the peanut sauce takes the heat beautifully.",
      ],
      price: 1600,
      priceLabel: "per bowl",
      photos: [
        { url: "product_mafe-peanut-stew-with-beef_01.jpg", alt: "Mafé Peanut Stew with Beef, photo 1 of 5" },
        { url: "product_mafe-peanut-stew-with-beef_02.jpg", alt: "Mafé Peanut Stew with Beef, photo 2 of 5" },
        { url: "product_mafe-peanut-stew-with-beef_03.jpg", alt: "Mafé Peanut Stew with Beef, photo 3 of 5" },
        { url: "product_mafe-peanut-stew-with-beef_04.jpg", alt: "Mafé Peanut Stew with Beef, photo 4 of 5" },
        { url: "product_mafe-peanut-stew-with-beef_05.jpg", alt: "Mafé Peanut Stew with Beef, photo 5 of 5" },
      ],
      addOnIds: ["white-rice", "boiled-egg", "hot-pepper-sauce"],
      category: "stew",
      tags: ["malian", "senegalese", "beef", "peanut"],
      ingredients: ["beef", "peanut paste", "tomato", "sweet potato", "cabbage", "carrot", "onion"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 66,
      sortOrder: 10,
    },
    {
      id: "doro-wat",
      name: "Doro Wat with Injera",
      shortDescription: "Ethiopian spicy berbere chicken stew with a boiled egg, served on injera.",
      description: "Ethiopia's celebration dish: chicken slow-cooked in a deep red sauce of onions, spiced butter and berbere chilli blend, with hard-boiled eggs, served on soft, tangy injera flatbread.",
      longDescription: [
        "Ethiopia's celebration stew of chicken and eggs in a deep, spicy berbere sauce, served on soft injera.",
        "The base is a large pile of red onions cooked slowly without oil until they almost melt, then niter kibbeh (spiced butter) and berbere, a blend of chilli, fenugreek, cardamom and other spices, are added. The chicken simmers in it until tender.",
        "Injera, a spongy, slightly sour flatbread made from teff flour, is both the plate and the spoon: tear off a piece and use it to pick up the stew.",
      ],
      price: 1850,
      priceLabel: "per plate",
      photos: [
        { url: "product_doro-wat-with-injera_01.jpg", alt: "Doro Wat with Injera, photo 1 of 5" },
        { url: "product_doro-wat-with-injera_02.jpg", alt: "Doro Wat with Injera, photo 2 of 5" },
        { url: "product_doro-wat-with-injera_03.jpg", alt: "Doro Wat with Injera, photo 3 of 5" },
        { url: "product_doro-wat-with-injera_04.jpg", alt: "Doro Wat with Injera, photo 4 of 5" },
        { url: "product_doro-wat-with-injera_05.jpg", alt: "Doro Wat with Injera, photo 5 of 5" },
      ],
      addOnIds: ["extra-injera", "boiled-egg", "avocado-salad"],
      category: "stew",
      tags: ["ethiopian", "chicken", "spicy", "egg"],
      ingredients: ["chicken", "red onion", "berbere", "spiced butter", "egg", "teff flour", "garlic", "ginger"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 70,
      sortOrder: 11,
    },
    {
      id: "beef-suya-plate",
      name: "Beef Suya",
      shortDescription: "Nigerian street-grilled beef skewers in spicy peanut yaji, with onion and tomato.",
      description: "Thin slices of beef coated in yaji, a spicy blend of ground peanut, chilli, ginger and onion, grilled over an open flame and served with sliced onion, tomato and extra spice on the side.",
      longDescription: [
        "Nigeria's favourite street food: thin slices of beef rubbed with spicy peanut yaji and grilled over open flames.",
        "Yaji is made from roasted groundnut, dried chilli, ginger, garlic and bouillon. The beef is threaded onto skewers, coated generously and grilled until smoky at the edges.",
        "It comes wrapped with fresh onion, tomato and cabbage and a little extra yaji for dipping. Perfect as a snack or with a side of jollof.",
      ],
      price: 1300,
      priceLabel: "per portion",
      photos: [
        { url: "product_beef-suya_01.jpg", alt: "Beef Suya, photo 1 of 5" },
        { url: "product_beef-suya_02.jpg", alt: "Beef Suya, photo 2 of 5" },
        { url: "product_beef-suya_03.jpg", alt: "Beef Suya, photo 3 of 5" },
        { url: "product_beef-suya_04.jpg", alt: "Beef Suya, photo 4 of 5" },
        { url: "product_beef-suya_05.jpg", alt: "Beef Suya, photo 5 of 5" },
      ],
      addOnIds: ["jollof-side", "kachumbari", "hot-pepper-sauce"],
      category: "grill",
      tags: ["nigerian", "beef", "spicy", "peanut", "street food"],
      ingredients: ["beef", "peanut", "chilli", "ginger", "onion", "tomato"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 82,
      sortOrder: 12,
    },
    {
      id: "nyama-choma",
      name: "Nyama Choma with Kachumbari",
      shortDescription: "Kenyan charcoal-roasted goat with fresh tomato and onion kachumbari.",
      description: "Kenya's beloved roast meat: goat seasoned simply with salt and lemon, slow-roasted over charcoal and chopped into bite-size pieces, served with kachumbari salad and ugali.",
      longDescription: [
        "Kenya's beloved 'roast meat': goat grilled slowly over charcoal and shared with friends.",
        "The meat is seasoned only with salt, a little lemon and garlic, so the smoky flavour of the charcoal comes through. It roasts slowly until crisp outside and juicy inside, then is chopped into bite-size pieces.",
        "It comes with kachumbari, a fresh salad of tomato, onion, coriander and chilli, and ugali, a firm maize porridge that is perfect for picking up the meat.",
      ],
      price: 1900,
      priceLabel: "per plate",
      photos: [
        { url: "product_nyama-choma-with-kachumbari_01.jpg", alt: "Nyama Choma with Kachumbari, photo 1 of 5" },
        { url: "product_nyama-choma-with-kachumbari_02.jpg", alt: "Nyama Choma with Kachumbari, photo 2 of 5" },
        { url: "product_nyama-choma-with-kachumbari_03.jpg", alt: "Nyama Choma with Kachumbari, photo 3 of 5" },
        { url: "product_nyama-choma-with-kachumbari_04.jpg", alt: "Nyama Choma with Kachumbari, photo 4 of 5" },
        { url: "product_nyama-choma-with-kachumbari_05.jpg", alt: "Nyama Choma with Kachumbari, photo 5 of 5" },
      ],
      addOnIds: ["kachumbari", "extra-goat-meat", "hot-pepper-sauce"],
      category: "grill",
      tags: ["kenyan", "goat", "grilled"],
      ingredients: ["goat", "salt", "lemon", "garlic", "tomato", "onion", "coriander", "maize flour"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 60,
      sortOrder: 13,
    },
    {
      id: "piri-piri-chicken",
      name: "Piri Piri Chicken",
      shortDescription: "Mozambican flame-grilled chicken in a hot, garlicky piri piri chilli marinade.",
      description: "Half a chicken marinated in a fiery sauce of piri piri chillies, garlic, lemon and paprika, flame-grilled until charred and basted again as it comes off the grill.",
      longDescription: [
        "Half a chicken flame-grilled in a hot and garlicky piri piri chilli marinade, a classic from Mozambique.",
        "The small but fiery piri piri chilli is blended with garlic, lemon juice, paprika, oregano and oil. The chicken soaks in it overnight, is grilled over high heat, and is brushed with fresh sauce at the end.",
        "Choose your heat when you order. It goes perfectly with fried plantain or coleslaw to cool things down.",
      ],
      price: 1650,
      priceLabel: "per half chicken",
      photos: [
        { url: "product_piri-piri-chicken_01.jpg", alt: "Piri Piri Chicken, photo 1 of 5" },
        { url: "product_piri-piri-chicken_02.jpg", alt: "Piri Piri Chicken, photo 2 of 5" },
        { url: "product_piri-piri-chicken_03.jpg", alt: "Piri Piri Chicken, photo 3 of 5" },
        { url: "product_piri-piri-chicken_04.jpg", alt: "Piri Piri Chicken, photo 4 of 5" },
        { url: "product_piri-piri-chicken_05.jpg", alt: "Piri Piri Chicken, photo 5 of 5" },
      ],
      addOnIds: ["fried-plantain", "coleslaw", "white-rice", "hot-pepper-sauce"],
      category: "grill",
      tags: ["mozambican", "chicken", "spicy", "grilled"],
      ingredients: ["chicken", "piri piri chilli", "garlic", "lemon", "paprika", "oregano"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 80,
      sortOrder: 14,
    },
    {
      id: "chicken-tagine",
      name: "Chicken Tagine with Couscous",
      shortDescription: "Moroccan chicken slow-cooked with preserved lemon and olives, on couscous.",
      description: "Chicken slow-cooked in a clay tagine with onion, ginger, saffron, preserved lemon and green olives until the sauce is fragrant and golden, served over fluffy couscous.",
      longDescription: [
        "A Moroccan classic: chicken slow-cooked with preserved lemon, olives and warm spices, served over fluffy couscous.",
        "The chicken cooks gently in a tagine pot with onion, garlic, ginger, turmeric, saffron and a little cinnamon. Preserved lemon and green olives go in near the end, giving the sauce a bright, salty tang.",
        "Light, buttery couscous soaks up the golden sauce. Finished with fresh coriander and parsley.",
      ],
      price: 1800,
      priceLabel: "per plate",
      photos: [
        { url: "product_chicken-tagine-with-couscous_01.jpg", alt: "Chicken Tagine with Couscous, photo 1 of 5" },
        { url: "product_chicken-tagine-with-couscous_02.jpg", alt: "Chicken Tagine with Couscous, photo 2 of 5" },
        { url: "product_chicken-tagine-with-couscous_03.jpg", alt: "Chicken Tagine with Couscous, photo 3 of 5" },
        { url: "product_chicken-tagine-with-couscous_04.jpg", alt: "Chicken Tagine with Couscous, photo 4 of 5" },
        { url: "product_chicken-tagine-with-couscous_05.jpg", alt: "Chicken Tagine with Couscous, photo 5 of 5" },
      ],
      addOnIds: ["hot-pepper-sauce", "avocado-salad"],
      category: "couscous",
      tags: ["moroccan", "chicken", "lemon", "olives"],
      ingredients: ["chicken", "couscous", "preserved lemon", "green olives", "onion", "saffron", "ginger", "coriander"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 64,
      sortOrder: 15,
    },
    {
      id: "koshari",
      name: "Koshari",
      shortDescription: "Egypt's street favourite: rice, lentils and pasta with spicy tomato sauce and crispy onions.",
      description: "Egypt's favourite street dish: rice, brown lentils, macaroni and chickpeas layered together, topped with a spiced tomato sauce, a garlic vinegar dressing and lots of crispy fried onions.",
      longDescription: [
        "Egypt's favourite street dish: rice, lentils and pasta topped with spicy tomato sauce and crispy fried onions.",
        "Each part is cooked separately: rice with vermicelli, brown lentils, small macaroni and chickpeas. They are layered in the bowl and topped with a tomato sauce spiced with cumin and chilli.",
        "A sharp garlic and vinegar dressing and a big handful of crispy onions finish it. It is filling, cheap to make and completely vegetarian.",
      ],
      price: 1150,
      priceLabel: "per bowl",
      photos: [
        { url: "product_koshari_01.jpg", alt: "Koshari, photo 1 of 5" },
        { url: "product_koshari_02.jpg", alt: "Koshari, photo 2 of 5" },
        { url: "product_koshari_03.jpg", alt: "Koshari, photo 3 of 5" },
        { url: "product_koshari_04.jpg", alt: "Koshari, photo 4 of 5" },
        { url: "product_koshari_05.jpg", alt: "Koshari, photo 5 of 5" },
      ],
      addOnIds: ["hot-pepper-sauce", "boiled-egg"],
      category: "rice",
      tags: ["egyptian", "vegetarian", "lentils", "street food"],
      ingredients: ["rice", "lentils", "macaroni", "chickpeas", "tomato", "onion", "garlic", "cumin"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 58,
      sortOrder: 16,
    },
    {
      id: "red-red",
      name: "Red Red with Fried Plantain",
      shortDescription: "Ghanaian black-eyed bean stew in red palm oil, with sweet fried plantain.",
      description: "A Ghanaian favourite: black-eyed beans simmered in a tomato and red palm oil stew with onion and chilli, served with sweet fried ripe plantain and a sprinkle of gari.",
      longDescription: [
        "A Ghanaian favourite: black-eyed bean stew in red palm oil, served with sweet fried plantain.",
        "The beans are cooked until soft, then simmered in a stew of onion, tomato, chilli and red palm oil, which gives the dish its name and its deep colour. A little smoked fish adds depth.",
        "It is served with ripe plantain fried until caramelised, and gari sprinkled on top for crunch.",
      ],
      price: 1100,
      priceLabel: "per plate",
      photos: [
        { url: "product_red-red-with-fried-plantain_01.jpg", alt: "Red Red with Fried Plantain, photo 1 of 5" },
        { url: "product_red-red-with-fried-plantain_02.jpg", alt: "Red Red with Fried Plantain, photo 2 of 5" },
        { url: "product_red-red-with-fried-plantain_03.jpg", alt: "Red Red with Fried Plantain, photo 3 of 5" },
        { url: "product_red-red-with-fried-plantain_04.jpg", alt: "Red Red with Fried Plantain, photo 4 of 5" },
        { url: "product_red-red-with-fried-plantain_05.jpg", alt: "Red Red with Fried Plantain, photo 5 of 5" },
      ],
      addOnIds: ["fried-plantain", "avocado", "boiled-egg", "shito"],
      category: "stew",
      tags: ["ghanaian", "beans", "vegetarian", "plantain"],
      ingredients: ["black-eyed beans", "red palm oil", "tomato", "onion", "plantain", "gari"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 76,
      sortOrder: 17,
    },
    {
      id: "kenkey-fish",
      name: "Kenkey with Fried Fish",
      shortDescription: "Ghanaian fermented corn dumplings with crispy fried fish, shito and fresh pepper.",
      description: "Two balls of kenkey, a fermented corn dough steamed in corn husks, served with crispy fried fish, fresh ground pepper with onion and tomato, and a spoon of shito.",
      longDescription: [
        "Ghanaian kenkey, a sour fermented corn dumpling, served with crispy fried fish and fresh pepper.",
        "The corn dough is fermented for a few days, partly cooked, wrapped in dried corn husks and steamed until firm. It has a pleasant sourness that goes perfectly with fried fish.",
        "We serve it with fish fried until crisp, a fresh pepper of chilli, tomato and onion, and our smoky shito on the side.",
      ],
      price: 1350,
      priceLabel: "per plate",
      photos: [
        { url: "product_kenkey-with-fried-fish_01.jpg", alt: "Kenkey with Fried Fish, photo 1 of 5" },
        { url: "product_kenkey-with-fried-fish_02.jpg", alt: "Kenkey with Fried Fish, photo 2 of 5" },
        { url: "product_kenkey-with-fried-fish_03.jpg", alt: "Kenkey with Fried Fish, photo 3 of 5" },
        { url: "product_kenkey-with-fried-fish_04.jpg", alt: "Kenkey with Fried Fish, photo 4 of 5" },
        { url: "product_kenkey-with-fried-fish_05.jpg", alt: "Kenkey with Fried Fish, photo 5 of 5" },
      ],
      addOnIds: ["shito", "fresh-pepper", "avocado", "boiled-egg"],
      category: "fish",
      tags: ["ghanaian", "fish", "corn"],
      ingredients: ["fermented corn", "fish", "chilli", "tomato", "onion", "shito"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 68,
      sortOrder: 18,
    },
    {
      id: "akara",
      name: "Akara",
      shortDescription: "Crispy Nigerian black-eyed bean fritters with pepper and onion.",
      description: "Light, crispy fritters made from peeled black-eyed beans blended with onion and pepper, then deep fried until golden. A favourite breakfast in Nigeria and Ghana, where it is called koose.",
      longDescription: [
        "Light, crispy fritters made from blended black-eyed beans, a favourite breakfast across West Africa.",
        "The beans are soaked and peeled, then blended with onion, scotch bonnet and salt and whipped until fluffy. Spoonfuls are fried until crisp and golden outside and soft inside.",
        "Eat them hot on their own, with pap or with bread. Our shito makes a great dip.",
      ],
      price: 650,
      priceLabel: "6 pieces",
      photos: [
        { url: "product_akara_01.jpg", alt: "Akara, photo 1 of 4" },
        { url: "product_akara_02.jpg", alt: "Akara, photo 2 of 4" },
        { url: "product_akara_03.jpg", alt: "Akara, photo 3 of 4" },
        { url: "product_akara_04.jpg", alt: "Akara, photo 4 of 4" },
      ],
      addOnIds: ["shito", "hot-pepper-sauce"],
      category: "snack",
      tags: ["nigerian", "vegetarian", "beans", "breakfast"],
      ingredients: ["black-eyed beans", "onion", "scotch bonnet", "salt"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 62,
      sortOrder: 19,
    },
    {
      id: "goat-pepper-soup",
      name: "Goat Meat Pepper Soup",
      shortDescription: "Hot, aromatic Nigerian goat soup with uziza and calabash nutmeg.",
      description: "A light but fiery Nigerian broth of goat meat cooked with pepper soup spices, calabash nutmeg, uziza and fresh scent leaves. Warming, aromatic and perfect on a cold day.",
      longDescription: [
        "A light but fiery Nigerian broth with tender goat meat and fragrant pepper soup spices.",
        "Goat meat simmers slowly with onion and a pepper soup spice blend of calabash nutmeg, alligator pepper and uziza seeds, plus plenty of scotch bonnet. Fresh scent leaves go in at the end.",
        "Enjoy it on its own, or with a side of white rice or boiled yam to soak up the broth.",
      ],
      price: 1450,
      priceLabel: "per bowl",
      photos: [
        { url: "product_goat-meat-pepper-soup_01.jpg", alt: "Goat Meat Pepper Soup, photo 1 of 5" },
        { url: "product_goat-meat-pepper-soup_02.jpg", alt: "Goat Meat Pepper Soup, photo 2 of 5" },
        { url: "product_goat-meat-pepper-soup_03.jpg", alt: "Goat Meat Pepper Soup, photo 3 of 5" },
        { url: "product_goat-meat-pepper-soup_04.jpg", alt: "Goat Meat Pepper Soup, photo 4 of 5" },
        { url: "product_goat-meat-pepper-soup_05.jpg", alt: "Goat Meat Pepper Soup, photo 5 of 5" },
      ],
      addOnIds: ["white-rice", "extra-goat-meat", "boiled-egg"],
      category: "soup",
      tags: ["nigerian", "goat", "spicy", "soup"],
      ingredients: ["goat", "calabash nutmeg", "uziza", "scotch bonnet", "scent leaves", "onion"],
      isAvailable: true,
      isFeatured: false,
      orderCount: 56,
      sortOrder: 20,
    },
  ],

  // ================================================================
  // ADD-ONS (shared). One price per add-on, used by every dish that
  // lists its id. Change a price here and it changes everywhere.
  // ================================================================
  addOns: [
    { id: "fried-plantain",   name: "Fried plantain",   description: "Sweet ripe plantain, fried golden and caramelised at the edges.", price: 250, photo: { url: "add-on_fried-plantain_01.jpg", alt: "Fried plantain" }, isAvailable: true },
    { id: "kelewele-side",    name: "Kelewele",         description: "Ripe plantain cubes fried with ginger and chilli.",               price: 300, photo: { url: "add-on_kelewele_01.jpg", alt: "Kelewele" }, isAvailable: true },
    { id: "grilled-tilapia",  name: "Grilled tilapia",  description: "Half a tilapia, grilled whole with garlic, ginger and lemon.",     price: 650, photo: { url: "add-on_grilled-tilapia_01.jpg", alt: "Grilled tilapia" }, isAvailable: true },
    { id: "extra-lamb",       name: "Extra lamb",       description: "Another generous portion of our spice-grilled lamb.",             price: 600, photo: { url: "add-on_extra-lamb_01.jpg", alt: "Extra lamb" }, isAvailable: true },
    { id: "hot-pepper-sauce", name: "Hot pepper sauce", description: "Fiery fresh chilli sauce for anyone who likes it hot.",           price: 100, photo: { url: "add-on_hot-pepper-sauce_01.jpg", alt: "Hot pepper sauce" }, isAvailable: true },
    { id: "avocado-salad",    name: "Avocado salad",    description: "Ripe avocado, tomato and red onion with a squeeze of lime.",      price: 350, photo: { url: "assets/images/placeholder-dish.svg", alt: "Avocado salad" }, isAvailable: true },
    { id: "avocado",          name: "Avocado",          description: "Half a ripe avocado, sliced.",                                    price: 200, photo: { url: "add-on_avocado_01.jpg", alt: "Sliced avocado" }, isAvailable: true },
    { id: "boiled-egg",       name: "Boiled egg",       description: "A soft-centred boiled egg.",                                      price: 100, photo: { url: "add-on_boiled-egg_01.jpg", alt: "Boiled egg" }, isAvailable: true },
    { id: "shito",            name: "Shito",            description: "Ghana's dark, smoky pepper sauce made with dried fish and prawns.", price: 150, photo: { url: "add-on_shito_01.jpg", alt: "Shito pepper sauce" }, isAvailable: true },
    { id: "extra-banku",      name: "Extra banku",      description: "One more ball of soft, freshly made banku.",                      price: 250, photo: { url: "add-on_extra-banku_01.jpg", alt: "A ball of banku" }, isAvailable: true },
    { id: "grilled-chicken",  name: "Grilled chicken",  description: "A spiced, charcoal-grilled chicken thigh.",                       price: 450, photo: { url: "add-on_grilled-chicken_01.jpg", alt: "Grilled chicken thigh" }, isAvailable: true },
    { id: "okro-stew",        name: "Okro stew",        description: "Thick, silky okro stew with tomato and smoked fish.",             price: 400, photo: { url: "add-on_okro-stew_01.jpg", alt: "Okro stew" }, isAvailable: true },
    { id: "fresh-pepper",     name: "Fresh pepper",     description: "Extra ground fresh chilli, tomato and onion.",                    price: 100, photo: { url: "add-on_fresh-pepper_01.jpg", alt: "Fresh ground pepper" }, isAvailable: true },
    { id: "extra-goat-meat",  name: "Extra goat meat",  description: "More tender goat meat simmered in the soup.",                      price: 550, photo: { url: "add-on_extra-goat-meat_01.jpg", alt: "Goat meat" }, isAvailable: true },
    { id: "smoked-fish",      name: "Smoked fish",      description: "Smoked mackerel added to the soup for a deeper flavour.",         price: 400, photo: { url: "add-on_smoked-fish_01.jpg", alt: "Smoked fish" }, isAvailable: true },
    { id: "extra-fufu",       name: "Extra fufu",       description: "One more ball of freshly pounded fufu.",                          price: 300, photo: { url: "add-on_extra-fufu_01.jpg", alt: "A ball of fufu" }, isAvailable: true },
    { id: "wele",             name: "Wele (cow skin)",  description: "Soft, chewy cow skin cooked in the soup.",                        price: 250, photo: { url: "add-on_wele-cow-skin_01.jpg", alt: "Wele" }, isAvailable: true },
    { id: "soup-chicken",     name: "Chicken",          description: "A piece of chicken cooked in the light soup.",                    price: 400, photo: { url: "add-on_chicken_01.jpg", alt: "Chicken in light soup" }, isAvailable: true },
    { id: "beef-suya",        name: "Beef suya",        description: "Thin slices of beef grilled with peanut and chilli spice.",       price: 500, photo: { url: "add-on_beef-suya_01.jpg", alt: "Beef suya" }, isAvailable: true },
    { id: "coleslaw",         name: "Coleslaw",         description: "Crunchy cabbage and carrot in a light, creamy dressing.",         price: 200, photo: { url: "add-on_coleslaw_01.jpg", alt: "Coleslaw" }, isAvailable: true },
    { id: "fried-fish",       name: "Fried fish",       description: "A crispy fried fish fillet.",                                     price: 450, photo: { url: "add-on_fried-fish_01.jpg", alt: "Fried fish" }, isAvailable: false },
    { id: "extra-pounded-yam", name: "Extra pounded yam", description: "Another ball of smooth, stretchy pounded yam.", price: 300, photo: { url: "add-on_extra-pounded-yam_01.jpg", alt: "Extra pounded yam" }, isAvailable: true },
    { id: "extra-injera", name: "Extra injera", description: "One more soft, tangy injera flatbread.", price: 250, photo: { url: "add-on_extra-injera_01.jpg", alt: "Extra injera" }, isAvailable: true },
    { id: "kachumbari", name: "Kachumbari", description: "Fresh tomato, onion, coriander and chilli salad.", price: 250, photo: { url: "add-on_kachumbari_01.jpg", alt: "Kachumbari" }, isAvailable: true },
    { id: "white-rice", name: "White rice", description: "A portion of fluffy steamed white rice.", price: 250, photo: { url: "assets/images/placeholder-dish.svg", alt: "White rice" }, isAvailable: true },
    { id: "jollof-side", name: "Jollof rice", description: "A side portion of our smoky party jollof.", price: 350, photo: { url: "assets/images/placeholder-dish.svg", alt: "Jollof rice" }, isAvailable: true },
  ],

  // ================================================================
  // REVIEWS. Linked to a dish by productId. Dates are real dates
  // ("YYYY-MM-DD"); the page turns them into "2 weeks ago".
  // ================================================================
  reviews: [
    { id: "rev-attieke-01", productId: "attieke-lamb", authorName: "Ama K.",    avatarUrl: "", rating: 5, date: "2026-11-27", text: "The attiéké was light and fluffy, and the lamb was so tender it fell apart. The chilli relish gives it the perfect kick. Tastes just like home." },
    { id: "rev-attieke-02", productId: "attieke-lamb", authorName: "Daniel O.", avatarUrl: "", rating: 4, date: "2026-11-10", text: "Generous portion and full of flavour. Delivery was quick and the food arrived still warm. I would add a little more of the onion relish next time." },
    { id: "rev-attieke-03", productId: "attieke-lamb", authorName: "Kofi A.",   avatarUrl: "", rating: 5, date: "2026-11-19", text: "Best attiéké I have had outside Abidjan. The lamb was perfectly seasoned and the portion was more than enough." },
    { id: "rev-attieke-04", productId: "attieke-lamb", authorName: "Grace M.",  avatarUrl: "", rating: 4, date: "2026-11-06", text: "Lovely flavours and well packaged. I added the fried plantain and it was a great combination." },
    { id: "rev-attieke-05", productId: "attieke-lamb", authorName: "Yaw B.",    avatarUrl: "", rating: 5, date: "2026-10-12", text: "Ordered for the whole family and everyone loved it. The pepper sauce is properly hot, in a good way." },
    { id: "rev-attieke-06", productId: "attieke-lamb", authorName: "Efua T.",   avatarUrl: "", rating: 3, date: "2026-10-03", text: "Fresh, tasty and arrived on time. The lamb could have been a little more tender, but I will order again." },
    { id: "rev-attieke-07", productId: "attieke-lamb", authorName: "Marie-Claire D.", avatarUrl: "", rating: 5, date: "2026-12-09", text: "I ordered this for a family lunch and honestly did not expect it to travel so well. The attiéké was still fluffy when it arrived, not dry or clumpy at all, and the grains were separate the way they should be. The lamb was the star: tender, smoky, properly seasoned all the way through, and there was plenty of it. The relish was fresh and sharp and cut through the richness perfectly. My mother, who is from Abidjan and very hard to impress, said it was the closest she has tasted to the maquis back home. The only small thing is that I would have liked a little more relish, because we finished it before the attiéké. We also added fried plantain and an avocado salad, and both were great. Delivery was on time, the packaging was neat and nothing leaked. We will definitely be ordering this again for the next family gathering." },
    { id: "rev-attieke-08", productId: "attieke-lamb", authorName: "Samuel E.", avatarUrl: "", rating: 4, date: "2026-12-02", text: "Really enjoyed this. The lamb had a lovely smoky char and the attiéké was light and slightly tangy. I asked for the relish on the side so my kids could eat it too, and the kitchen remembered. It took a little longer than expected to arrive, but it was worth the wait and still warm." },

    { id: "rev-banku-01", productId: "banku-tilapia", authorName: "Kwame D.",  avatarUrl: "", rating: 5, date: "2026-12-04", text: "The tilapia was perfectly grilled and the banku was smooth with just the right sourness. Exactly like the roadside spots in Accra." },
    { id: "rev-banku-02", productId: "banku-tilapia", authorName: "Abena S.",  avatarUrl: "", rating: 5, date: "2026-11-20", text: "Generous fish, crispy skin and the fresh pepper had real heat. I ordered it twice in one week." },
    { id: "rev-banku-03", productId: "banku-tilapia", authorName: "Michael T.", avatarUrl: "", rating: 4, date: "2026-11-08", text: "Very tasty and well packed. The banku was slightly cool when it arrived, but the fish made up for it." },
    { id: "rev-banku-04", productId: "banku-tilapia", authorName: "Akosua F.", avatarUrl: "", rating: 5, date: "2026-11-02", text: "I added shito and kelewele and it was a feast. Great value for the portion size." },
    { id: "rev-banku-05", productId: "banku-tilapia", authorName: "Nana Y.", avatarUrl: "", rating: 5, date: "2026-12-08", text: "I have been looking for proper banku and tilapia since I moved here and this is it. The fish was whole, nicely scored and grilled until the skin was crisp, and the flesh came away from the bones easily. The banku was smooth with the right amount of sourness, and the pepper sauce was fresh and very hot. I added shito and an extra ball of banku because one was not enough for me. Packaging kept everything warm and the pepper did not spill. Ten out of ten, I will be a regular customer from now on." },
    { id: "rev-banku-06", productId: "banku-tilapia", authorName: "Esi P.", avatarUrl: "", rating: 4, date: "2026-11-29", text: "Tasty fish and generous portion. The pepper was a bit too hot for me, so next time I will ask for it on the side, but the banku itself was perfect and the tilapia was very fresh." },

    { id: "rev-fufu-01", productId: "fufu-light-soup", authorName: "Yaa O.",    avatarUrl: "", rating: 5, date: "2026-12-06", text: "The soup was light but full of flavour, and the goat meat was so tender. The fufu was smooth with no lumps." },
    { id: "rev-fufu-02", productId: "fufu-light-soup", authorName: "Joseph K.", avatarUrl: "", rating: 5, date: "2026-11-26", text: "Tastes like my grandmother's. The pepper level is just right and the portion is big." },
    { id: "rev-fufu-03", productId: "fufu-light-soup", authorName: "Linda M.",  avatarUrl: "", rating: 4, date: "2026-11-18", text: "Lovely and comforting. The soup arrived hot and the fufu was soft. I would add more garden eggs." },
    { id: "rev-fufu-04", productId: "fufu-light-soup", authorName: "Kwabena O.", avatarUrl: "", rating: 5, date: "2026-12-01", text: "This is proper Sunday light soup. The goat meat was tender and there was a lot of it, the soup was clear, light and peppery, and the fufu was smooth and stretchy with no lumps at all. I usually only get fufu this good when I visit my aunt in Kumasi. It arrived hot, the soup was packed separately so the fufu did not go soggy, and the portion was big enough for two meals. Please bring it back soon, I keep checking if it is available again." },

    { id: "rev-jollof-01", productId: "jollof-rice", authorName: "Efe O.",    avatarUrl: "", rating: 5, date: "2026-12-07", text: "Proper smoky party jollof, the kind you only get at weddings. The chicken was juicy with a lovely char." },
    { id: "rev-jollof-02", productId: "jollof-rice", authorName: "Kojo M.",   avatarUrl: "", rating: 5, date: "2026-11-27", text: "Every grain was full of flavour and not soggy at all. The plantain was perfectly sweet." },
    { id: "rev-jollof-03", productId: "jollof-rice", authorName: "Chioma N.", avatarUrl: "", rating: 4, date: "2026-11-17", text: "Really good jollof with a nice kick. I would have liked a little more chicken for the price." },
    { id: "rev-jollof-04", productId: "jollof-rice", authorName: "Afia D.",   avatarUrl: "", rating: 5, date: "2026-11-05", text: "Added beef suya and it was the best combo. Arrived hot and well packed." },
    { id: "rev-jollof-05", productId: "jollof-rice", authorName: "Tunde A.", avatarUrl: "", rating: 5, date: "2026-12-10", text: "As a Nigerian I came here ready to complain, but I have to admit this jollof is excellent. It has that smoky bottom-of-the-pot party flavour, the rice is soft but every grain is separate, and the pepper level is just right. The chicken was juicy with a proper char, the plantain was sweet and caramelised, and the coleslaw was fresh. I added beef suya on the side and it took the whole meal to another level. My Ghanaian colleagues and I have agreed to call it a draw." },
    { id: "rev-jollof-06", productId: "jollof-rice", authorName: "Adwoa K.", avatarUrl: "", rating: 4, date: "2026-11-30", text: "Lovely smoky jollof and the chicken was well seasoned. I took one star off only because the plantain was a little soft by the time it arrived, but the flavour was great and I will order again." },

    { id: "rev-waakye-01", productId: "waakye-special", authorName: "Selorm K.", avatarUrl: "", rating: 4, date: "2026-10-20", text: "A proper street-style waakye with all the extras. Worth every cent." },
    { id: "rev-waakye-02", productId: "waakye-special", authorName: "Kofi B.", avatarUrl: "", rating: 5, date: "2026-12-05", text: "This is exactly the waakye I queue for back home. The rice and beans had that deep colour and earthy taste from the sorghum leaves, and it came with everything: gari, spaghetti, egg, wele, fried fish and plenty of shito. The shito was smoky and hot without being too oily. I added avocado and it was perfect with the spice. Big portion for the price, I could not finish it in one go." },
    { id: "rev-waakye-03", productId: "waakye-special", authorName: "Abla M.", avatarUrl: "", rating: 4, date: "2026-11-24", text: "Very filling and tasty. The wele was soft and well cooked. I would like a little more stew, but otherwise great value." },

    { id: "rev-egusi-soup-01", productId: "egusi-soup", authorName: "Chinedu E.", avatarUrl: "", rating: 5, date: "2026-12-03", text: "Thick, nutty and full of meat. The pounded yam was smooth with no lumps. Proper home cooking." },
    { id: "rev-egusi-soup-02", productId: "egusi-soup", authorName: "Funmi A.", avatarUrl: "", rating: 4, date: "2026-11-21", text: "Very tasty egusi. I would have liked a bit more pepper, but the portion was generous." },
    { id: "rev-thieboudienne-01", productId: "thieboudienne", authorName: "Aminata S.", avatarUrl: "", rating: 5, date: "2026-12-01", text: "The rice soaked up all the tomato and fish flavour, and there was even some crispy rice. Just like in Dakar." },
    { id: "rev-chicken-yassa-01", productId: "chicken-yassa", authorName: "Moussa D.", avatarUrl: "", rating: 5, date: "2026-11-28", text: "The onions were sweet and tangy and the chicken was perfectly charred. One of my favourites now." },
    { id: "rev-chicken-yassa-02", productId: "chicken-yassa", authorName: "Claire B.", avatarUrl: "", rating: 4, date: "2026-11-12", text: "Lovely lemony sauce. A little sour for my partner, but I loved it." },
    { id: "rev-mafe-01", productId: "mafe", authorName: "Ibrahim K.", avatarUrl: "", rating: 5, date: "2026-11-30", text: "Rich peanut sauce and very tender beef. Very filling." },
    { id: "rev-doro-wat-01", productId: "doro-wat", authorName: "Selam T.", avatarUrl: "", rating: 5, date: "2026-12-06", text: "The berbere sauce is deep and spicy and the injera was fresh and sour. Reminded me of holidays in Addis." },
    { id: "rev-doro-wat-02", productId: "doro-wat", authorName: "Mark R.", avatarUrl: "", rating: 4, date: "2026-11-15", text: "First time trying Ethiopian food and I loved it. Quite spicy, so be ready." },
    { id: "rev-beef-suya-plate-01", productId: "beef-suya-plate", authorName: "Emeka O.", avatarUrl: "", rating: 5, date: "2026-12-08", text: "The yaji is spot on. Smoky, spicy and the beef was tender. I ordered twice in one week." },
    { id: "rev-nyama-choma-01", productId: "nyama-choma", authorName: "Wanjiru M.", avatarUrl: "", rating: 4, date: "2026-11-25", text: "Good smoky goat and fresh kachumbari. The ugali could have been firmer." },
    { id: "rev-piri-piri-chicken-01", productId: "piri-piri-chicken", authorName: "Tiago M.", avatarUrl: "", rating: 5, date: "2026-12-04", text: "Hot, garlicky and charred in all the right places. I asked for extra hot and they delivered." },
    { id: "rev-piri-piri-chicken-02", productId: "piri-piri-chicken", authorName: "Naledi P.", avatarUrl: "", rating: 4, date: "2026-11-19", text: "Juicy chicken with a great kick. The coleslaw was a perfect side." },
    { id: "rev-chicken-tagine-01", productId: "chicken-tagine", authorName: "Youssef A.", avatarUrl: "", rating: 5, date: "2026-11-27", text: "The preserved lemon and olives make it. The couscous was light and buttery." },
    { id: "rev-koshari-01", productId: "koshari", authorName: "Mariam H.", avatarUrl: "", rating: 4, date: "2026-11-22", text: "Tastes like the koshari shops in Cairo. I wanted even more crispy onions." },
    { id: "rev-red-red-01", productId: "red-red", authorName: "Kwesi N.", avatarUrl: "", rating: 5, date: "2026-12-02", text: "Soft beans, lovely palm oil flavour and sweet plantain. Simple and perfect." },
    { id: "rev-kenkey-fish-01", productId: "kenkey-fish", authorName: "Ato E.", avatarUrl: "", rating: 5, date: "2026-11-29", text: "The kenkey was nicely sour and the fish was very crispy. The fresh pepper was hot hot." },
    { id: "rev-akara-01", productId: "akara", authorName: "Bisi O.", avatarUrl: "", rating: 4, date: "2026-11-18", text: "Crispy outside, fluffy inside. Great with the shito." },
  ],
};
