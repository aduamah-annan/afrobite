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
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere erat a ante venenatis dapibus, " +
    "posuere velit aliquet. Cras mattis consectetur purus sit amet fermentum. Donec ullamcorper nulla non metus " +
    "auctor fringilla, vestibulum id ligula porta felis euismod semper.",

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
            "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vivamus sagittis lacus vel augue laoreet rutrum " +
            "faucibus dolor auctor. Maecenas faucibus mollis interdum. Nullam quis risus eget urna mollis ornare vel eu leo. " +
            "Aenean lacinia bibendum nulla sed consectetur. Curabitur blandit tempus porttitor, donec sed odio dui. " +
            "Etiam porta sem malesuada magna mollis euismod. Sed posuere consectetur est at lobortis. Morbi leo risus, " +
            "porta ac consectetur ac, vestibulum at eros. Praesent commodo cursus magna, vel scelerisque nisl consectetur.",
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
            "Donec id elit non mi porta gravida at eget metus. Fusce dapibus, tellus ac cursus commodo, tortor mauris " +
            "condimentum nibh, ut fermentum massa justo sit amet risus. Etiam porta sem malesuada magna mollis euismod. " +
            "Cum sociis natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus.",
        },
        {
          label: "Garden egg:",
          text:
            "Nulla vitae elit libero, a pharetra augue. Integer posuere erat a ante venenatis dapibus posuere velit " +
            "aliquet. Vestibulum id ligula porta felis euismod semper. Maecenas sed diam eget risus varius blandit sit " +
            "amet non magna, cras justo odio dapibus ac facilisis in egestas eget quam.",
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
            "Cras justo odio, dapibus ac facilisis in, egestas eget quam. Morbi leo risus, porta ac consectetur ac, " +
            "vestibulum at eros. Duis mollis, est non commodo luctus, nisi erat porttitor ligula, eget lacinia odio sem " +
            "nec elit. Vivamus sagittis lacus vel augue laoreet rutrum faucibus dolor auctor. Integer posuere erat a ante " +
            "venenatis dapibus posuere velit aliquet. Aenean eu leo quam, pellentesque ornare sem lacinia quam venenatis " +
            "vestibulum. Nullam id dolor id nibh ultricies vehicula ut id elit.",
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
            "Maecenas faucibus mollis interdum. Sed posuere consectetur est at lobortis. Donec sed odio dui. Curabitur " +
            "blandit tempus porttitor. Fusce dapibus, tellus ac cursus commodo, tortor mauris condimentum nibh, ut " +
            "fermentum massa justo sit amet risus. Donec ullamcorper nulla non metus auctor fringilla. Vestibulum id " +
            "ligula porta felis euismod semper. Etiam porta sem malesuada magna mollis euismod, nullam quis risus eget urna.",
        },
      ],
    },
  ],

  disclaimer: "This information is for general education only and is not medical advice.",
};
