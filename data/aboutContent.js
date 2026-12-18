/* ==================================================================
   aboutContent.js – Content for about.html
   ------------------------------------------------------------------
   Classic script: exposes window.ABOUT_CONTENT.
   Plain text only: about.js sets everything with textContent.
   All names, numbers and quotes below are PLACEHOLDERS: replace them
   with the restaurant's real story before going live.

   @typedef {{ url?: string, alt: string }} AboutImage
   @typedef {{
     eyebrow: string, title: string, intro: string, image: AboutImage
   }} AboutHero
   @typedef {{ heading: string, paragraphs: string[], image: AboutImage }} AboutStory
   @typedef {{ id: string, title: string, text: string }} AboutValue
   @typedef {{ id: string, value: string, label: string, fromCatalog?: "dishCount" }} AboutStat
     fromCatalog: "dishCount" = the value is the number of dishes in
     data/catalog.js (value is only the fallback if the catalog isn't loaded)
   @typedef {{ id: string, name: string, role: string, image: AboutImage }} AboutMember
   @typedef {{
     hero: AboutHero,
     story: AboutStory,
     values: { heading: string, items: AboutValue[] },
     stats: AboutStat[],
     team: { heading: string, intro?: string, members: AboutMember[] },
     quote?: { text: string, by: string },
     cta: { heading: string, text: string, button: { label: string, href: string } }
   }} AboutContent

   SWAPPING IN A CMS / DATABASE LATER
   ----------------------------------
   Only loadContent() in about.js reads this object. Replace its body
   with a fetch that returns the same shape, e.g.

     async function loadContent() {
       const res = await fetch("/api/pages/about");
       if (!res.ok) throw new Error(`Content request failed: ${res.status}`);
       return res.json();   // -> AboutContent
     }

   Any section whose data is missing or empty is simply left out.
   ================================================================== */

/** @type {AboutContent} */
window.ABOUT_CONTENT = {
  hero: {
    eyebrow: "About us",
    title: "Home-style West African cooking, made with care.",
    intro:
      "A&A Afrobite brings the dishes we grew up with to your table: slow-cooked stews, smoky jollof and " +
      "fresh sides, prepared every day from simple, honest ingredients.",
    image: { url: "", alt: "The A&A Afrobite kitchen team plating jollof rice" },
  },

  story: {
    heading: "Our story",
    paragraphs: [
      "A&A Afrobite started in a family kitchen, with recipes passed down from our mothers and grandmothers in " +
        "Ghana. Far from home, we missed the food we grew up on: waakye on a Saturday morning, light soup with " +
        "fufu on a Sunday, kelewele bought hot from the roadside.",
      "So we started cooking it for friends, then for friends of friends. Today our menu brings together dishes " +
        "from across the continent, from Ghanaian banku and tilapia to Senegalese thieboudienne and Ethiopian " +
        "doro wat, cooked the way they are at home and delivered to your door.",
    ],
    image: { url: "", alt: "A family recipe book open next to a pot of light soup" },
  },

  values: {
    heading: "What we stand for",
    items: [
      {
        id: "fresh",
        title: "Fresh every day",
        text: "We cook every order fresh, with real tomatoes, peppers, ginger and plantain, and no shortcuts.",
      },
      {
        id: "recipes",
        title: "Family recipes",
        text: "Our stews and soups follow the recipes we learned at home, slow-cooked the way they should be.",
      },
      {
        id: "community",
        title: "Rooted in community",
        text: "Food brings people together. We cook for families, students and anyone missing a taste of home.",
      },
    ],
  },

  stats: [
    { id: "years",     value: "10+",   label: "Years of cooking" },
    { id: "dishes",    value: "6",     label: "Dishes on the menu", fromCatalog: "dishCount" }, // counted from data/catalog.js
    { id: "customers", value: "5,000+", label: "Happy customers" },
  ],

  team: {
    heading: "The people behind the food",
    intro: "A small team of cooks who love sharing the food we grew up with.",
    members: [
      { id: "m1", name: "Ama Mensah",    role: "Co-founder & Head Chef", image: { url: "", alt: "Portrait of Ama Mensah" } },
      { id: "m2", name: "Adjoa Asante",  role: "Co-founder & Operations", image: { url: "", alt: "Portrait of Adjoa Asante" } },
      { id: "m3", name: "Kofi Boateng",  role: "Sous Chef",               image: { url: "", alt: "Portrait of Kofi Boateng" } },
    ],
  },

  quote: {
    text: "Every plate we serve should taste like it came from a family kitchen.",
    by: "Ama Mensah, Head Chef",
  },

  cta: {
    heading: "Hungry yet?",
    text: "Browse the menu and build your plate your way.",
    button: { label: "See the menu", href: "menu.html" },
  },
};
