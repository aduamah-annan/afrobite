/* ==================================================================
   healthBenefitsContent.js – Content for health-benefits.html
   ------------------------------------------------------------------
   Classic script: exposes window.HEALTH_BENEFITS_CONTENT.
   Plain text only: health-benefits.js sets everything with textContent.

   @typedef {{ label?: string, text: string }} HealthParagraph
   @typedef {{
     id: string,
     title: string,
     paragraphs: HealthParagraph[],   // label renders in bold, e.g. "Tomato:"
     imageUrl?: string                // not displayed yet; reserved for later
   }} HealthArticle
   @typedef {{
     watermark: string,               // big faint word(s) behind the top of the page
     headlineLines: string[],         // first = the <h1>, the rest continue it
     intro: string,
     learnMoreLabel: string,
     heroImage: { url?: string, alt: string },
     articles: HealthArticle[],
     disclaimer?: string
   }} HealthBenefitsContent

   SWAPPING IN A CMS / DATABASE LATER
   ----------------------------------
   Only loadContent() in health-benefits.js reads this object. Replace its
   body with a fetch that returns the same shape, e.g.

     async function loadContent() {
       const res = await fetch("/api/pages/health-benefits");
       if (!res.ok) throw new Error(`Content request failed: ${res.status}`);
       return res.json();   // -> HealthBenefitsContent
     }

   The page and its styles don't change.
   ================================================================== */

/** @type {HealthBenefitsContent} */
window.HEALTH_BENEFITS_CONTENT = {
  watermark: "HEALTH BENEFITS",

  headlineLines: [
    "The Power of Every Ingredient.",
    "Supporting Optimal Health and Vitality",
  ],

  intro:
    "West African cooking is built on whole, fresh ingredients: tomatoes, peppers, okra, ginger, leafy greens, " +
    "beans and plantain. Beyond the flavour, many of these foods bring fibre, vitamins and minerals that support " +
    "a healthy, balanced diet. Here is what some of them do for you.",

  learnMoreLabel: "Learn more",

  heroImage: {
    url: "", // empty: the grey placeholder shows
    alt: "Fresh West African ingredients: tomatoes, okra, ginger and ripe plantain",
  },

  articles: [
    {
      id: "cardiovascular-health",
      title: "Improving your Cardiovascular Health",
      paragraphs: [
        {
          label: "Tomato:",
          text:
            "Tomatoes are the base of jollof, stews and light soup. They are rich in lycopene, an antioxidant that " +
            "studies link to lower LDL cholesterol and healthier blood vessels. They also provide potassium, which " +
            "helps balance blood pressure. Lycopene is absorbed better when tomatoes are cooked with a little oil, " +
            "which is exactly how they go into a West African stew.",
        },
      ],
    },
    {
      id: "healthy-digestion",
      title: "Supporting Healthy Digestion",
      paragraphs: [
        {
          label: "Okra:",
          text:
            "The silky texture of okro stew comes from okra's soluble fibre. This fibre slows digestion, helps keep " +
            "you full and feeds the good bacteria in your gut. Okra is also low in calories and a good source of " +
            "vitamin C, vitamin K and folate.",
        },
        {
          label: "Garden egg:",
          text:
            "Garden eggs, the small African eggplants used in stews and eaten fresh with pepper, are high in fibre and " +
            "water and very low in calories. The fibre supports regular digestion, and their skin contains " +
            "antioxidants that help protect the body's cells.",
        },
      ],
    },
    {
      id: "immune-system",
      title: "Strengthening your Immune System",
      paragraphs: [
        {
          label: "Ginger:",
          text:
            "Ginger gives kelewele, soups and stews their warmth. Its main active compound, gingerol, has " +
            "anti-inflammatory and antioxidant effects, and ginger has long been used to calm nausea and an upset " +
            "stomach. Paired with the vitamin C in fresh peppers and tomatoes, it makes for meals that support your " +
            "body's natural defences.",
        },
      ],
    },
    {
      id: "daily-energy",
      title: "Fuelling your Daily Energy",
      paragraphs: [
        {
          label: "Plantain:",
          text:
            "Plantain is a filling source of complex carbohydrates that release energy steadily. It is rich in " +
            "potassium, which supports healthy muscles and nerves, and provides vitamins A, C and B6 along with fibre. " +
            "Whether fried as kelewele or served alongside red red, it keeps you going through the day.",
        },
      ],
    },
  ],

  disclaimer: "This information is for general education only and is not medical advice.",
};
