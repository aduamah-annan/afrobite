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
        "Attiéké starts as fresh cassava that is peeled, grated and left to ferment gently for a day or two. It is then pressed, dried and steamed until every grain is separate and soft, with a mild, pleasant tang that makes it the perfect partner for rich, smoky meat.",
        "Our lamb is cut from the shoulder and marinated overnight in garlic, ginger, onion, black pepper and a blend of West African spices. It is grilled over charcoal until the outside is caramelised and the inside stays juicy, then rested and sliced so every piece carries the marinade.",
        "On the side you get a sharp onion, tomato and chilli relish, chopped fresh every morning and dressed with lime and a little oil. It cuts through the richness of the lamb and wakes up the attiéké with every forkful.",
        "This is the dish you find at the maquis of Abidjan late into the evening: simple, generous and made to be shared. Many of our customers add fried plantain or an avocado salad to make it a full feast.",
        "Spice level: medium. Ask for extra hot pepper sauce if you like real heat, or leave the relish on the side for children and anyone who prefers it mild.",
        "Allergens: none of the major allergens are used in the base dish. The kitchen also handles fish, eggs and peanuts, so please tell us about any allergy when you order.",
      ],
      price: 1850,
      priceLabel: "per plate",
      photos: [
        { url: "assets/images/placeholder-dish.svg", alt: "Attieke with lamb meat, photo 1 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Attieke with lamb meat, photo 2 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Attieke with lamb meat, photo 3 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Attieke with lamb meat, photo 4 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Attieke with lamb meat, photo 5 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Attieke with lamb meat, photo 6 of 6" },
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
        { url: "assets/images/placeholder-dish.svg", alt: "Banku with tilapia, photo 1 of 8" },
        { url: "assets/images/placeholder-dish.svg", alt: "Banku with tilapia, photo 2 of 8" },
        { url: "assets/images/placeholder-dish.svg", alt: "Banku with tilapia, photo 3 of 8" },
        { url: "assets/images/placeholder-dish.svg", alt: "Banku with tilapia, photo 4 of 8" },
        { url: "assets/images/placeholder-dish.svg", alt: "Banku with tilapia, photo 5 of 8" },
        { url: "assets/images/placeholder-dish.svg", alt: "Banku with tilapia, photo 6 of 8" },
        { url: "assets/images/placeholder-dish.svg", alt: "Banku with tilapia, photo 7 of 8" },
        { url: "assets/images/placeholder-dish.svg", alt: "Banku with tilapia, photo 8 of 8" },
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
        { url: "assets/images/placeholder-dish.svg", alt: "Fufu with light soup, photo 1 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Fufu with light soup, photo 2 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Fufu with light soup, photo 3 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Fufu with light soup, photo 4 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Fufu with light soup, photo 5 of 6" },
        { url: "assets/images/placeholder-dish.svg", alt: "Fufu with light soup, photo 6 of 6" },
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
        { url: "assets/images/placeholder-dish.svg", alt: "Jollof rice with grilled chicken, photo 1 of 7" },
        { url: "assets/images/placeholder-dish.svg", alt: "Jollof rice with grilled chicken, photo 2 of 7" },
        { url: "assets/images/placeholder-dish.svg", alt: "Jollof rice with grilled chicken, photo 3 of 7" },
        { url: "assets/images/placeholder-dish.svg", alt: "Jollof rice with grilled chicken, photo 4 of 7" },
        { url: "assets/images/placeholder-dish.svg", alt: "Jollof rice with grilled chicken, photo 5 of 7" },
        { url: "assets/images/placeholder-dish.svg", alt: "Jollof rice with grilled chicken, photo 6 of 7" },
        { url: "assets/images/placeholder-dish.svg", alt: "Jollof rice with grilled chicken, photo 7 of 7" },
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
      photos: [],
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
        { url: "assets/images/placeholder-dish.svg", alt: "Golden cubes of spiced fried plantain" },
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
  ],

  // ================================================================
  // ADD-ONS (shared). One price per add-on, used by every dish that
  // lists its id. Change a price here and it changes everywhere.
  // ================================================================
  addOns: [
    { id: "fried-plantain",   name: "Fried plantain",   description: "Sweet ripe plantain, fried golden and caramelised at the edges.", price: 250, photo: { url: "assets/images/placeholder-dish.svg", alt: "Fried plantain" }, isAvailable: true },
    { id: "kelewele-side",    name: "Kelewele",         description: "Ripe plantain cubes fried with ginger and chilli.",               price: 300, photo: { url: "assets/images/placeholder-dish.svg", alt: "Kelewele" }, isAvailable: true },
    { id: "grilled-tilapia",  name: "Grilled tilapia",  description: "Half a tilapia, grilled whole with garlic, ginger and lemon.",     price: 650, photo: { url: "assets/images/placeholder-dish.svg", alt: "Grilled tilapia" }, isAvailable: true },
    { id: "extra-lamb",       name: "Extra lamb",       description: "Another generous portion of our spice-grilled lamb.",             price: 600, photo: { url: "assets/images/placeholder-dish.svg", alt: "Extra lamb" }, isAvailable: true },
    { id: "hot-pepper-sauce", name: "Hot pepper sauce", description: "Fiery fresh chilli sauce for anyone who likes it hot.",           price: 100, photo: { url: "assets/images/placeholder-dish.svg", alt: "Hot pepper sauce" }, isAvailable: true },
    { id: "avocado-salad",    name: "Avocado salad",    description: "Ripe avocado, tomato and red onion with a squeeze of lime.",      price: 350, photo: { url: "assets/images/placeholder-dish.svg", alt: "Avocado salad" }, isAvailable: true },
    { id: "avocado",          name: "Avocado",          description: "Half a ripe avocado, sliced.",                                    price: 200, photo: { url: "assets/images/placeholder-dish.svg", alt: "Sliced avocado" }, isAvailable: true },
    { id: "boiled-egg",       name: "Boiled egg",       description: "A soft-centred boiled egg.",                                      price: 100, photo: { url: "assets/images/placeholder-dish.svg", alt: "Boiled egg" }, isAvailable: true },
    { id: "shito",            name: "Shito",            description: "Ghana's dark, smoky pepper sauce made with dried fish and prawns.", price: 150, photo: { url: "assets/images/placeholder-dish.svg", alt: "Shito pepper sauce" }, isAvailable: true },
    { id: "extra-banku",      name: "Extra banku",      description: "One more ball of soft, freshly made banku.",                      price: 250, photo: { url: "assets/images/placeholder-dish.svg", alt: "A ball of banku" }, isAvailable: true },
    { id: "grilled-chicken",  name: "Grilled chicken",  description: "A spiced, charcoal-grilled chicken thigh.",                       price: 450, photo: { url: "assets/images/placeholder-dish.svg", alt: "Grilled chicken thigh" }, isAvailable: true },
    { id: "okro-stew",        name: "Okro stew",        description: "Thick, silky okro stew with tomato and smoked fish.",             price: 400, photo: { url: "assets/images/placeholder-dish.svg", alt: "Okro stew" }, isAvailable: true },
    { id: "fresh-pepper",     name: "Fresh pepper",     description: "Extra ground fresh chilli, tomato and onion.",                    price: 100, photo: { url: "assets/images/placeholder-dish.svg", alt: "Fresh ground pepper" }, isAvailable: true },
    { id: "extra-goat-meat",  name: "Extra goat meat",  description: "More tender goat meat simmered in the soup.",                      price: 550, photo: { url: "assets/images/placeholder-dish.svg", alt: "Goat meat" }, isAvailable: true },
    { id: "smoked-fish",      name: "Smoked fish",      description: "Smoked mackerel added to the soup for a deeper flavour.",         price: 400, photo: { url: "assets/images/placeholder-dish.svg", alt: "Smoked fish" }, isAvailable: true },
    { id: "extra-fufu",       name: "Extra fufu",       description: "One more ball of freshly pounded fufu.",                          price: 300, photo: { url: "assets/images/placeholder-dish.svg", alt: "A ball of fufu" }, isAvailable: true },
    { id: "wele",             name: "Wele (cow skin)",  description: "Soft, chewy cow skin cooked in the soup.",                        price: 250, photo: { url: "assets/images/placeholder-dish.svg", alt: "Wele" }, isAvailable: true },
    { id: "soup-chicken",     name: "Chicken",          description: "A piece of chicken cooked in the light soup.",                    price: 400, photo: { url: "assets/images/placeholder-dish.svg", alt: "Chicken in light soup" }, isAvailable: true },
    { id: "beef-suya",        name: "Beef suya",        description: "Thin slices of beef grilled with peanut and chilli spice.",       price: 500, photo: { url: "assets/images/placeholder-dish.svg", alt: "Beef suya" }, isAvailable: true },
    { id: "coleslaw",         name: "Coleslaw",         description: "Crunchy cabbage and carrot in a light, creamy dressing.",         price: 200, photo: { url: "assets/images/placeholder-dish.svg", alt: "Coleslaw" }, isAvailable: true },
    { id: "fried-fish",       name: "Fried fish",       description: "A crispy fried fish fillet.",                                     price: 450, isAvailable: false },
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
  ],
};
