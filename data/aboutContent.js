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
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere erat a ante venenatis dapibus, " +
        "posuere velit aliquet. Cras mattis consectetur purus sit amet fermentum. Donec ullamcorper nulla non " +
        "metus auctor fringilla.",
      "Vestibulum id ligula porta felis euismod semper. Maecenas faucibus mollis interdum. Nullam quis risus " +
        "eget urna mollis ornare vel eu leo. Aenean lacinia bibendum nulla sed consectetur, curabitur blandit " +
        "tempus porttitor.",
    ],
    image: { url: "", alt: "A family recipe book open next to a pot of light soup" },
  },

  values: {
    heading: "What we stand for",
    items: [
      {
        id: "fresh",
        title: "Fresh every day",
        text: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec sed odio dui, etiam porta sem malesuada.",
      },
      {
        id: "recipes",
        title: "Family recipes",
        text: "Cras justo odio, dapibus ac facilisis in, egestas eget quam. Morbi leo risus, porta ac consectetur ac.",
      },
      {
        id: "community",
        title: "Rooted in community",
        text: "Nulla vitae elit libero, a pharetra augue. Integer posuere erat a ante venenatis dapibus posuere velit.",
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
    intro: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Aenean eu leo quam pellentesque ornare.",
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
