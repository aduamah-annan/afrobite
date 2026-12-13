/* ==================================================================
   reviewsPageConfig.js – Fixed text and settings for reviews.html
   ------------------------------------------------------------------
   Exposes one global: window.REVIEWS_PAGE_CONFIG. Read by
   scripts/pages/reviews.js. The dish and its reviews come from
   data/catalog.js (via window.Catalog); this file only holds copy.

   The page is opened as  reviews.html?product=<productId>
   (the "View more" card at the end of every review row links here).

   Templates: {name}, {count}, {average}, {stars}, {shown}, {total}
   are filled in by reviews.js.
   ================================================================== */

window.REVIEWS_PAGE_CONFIG = {
  documentTitle: "Reviews of {name} – A&A Afrobite",
  backLabel: "Back to menu",
  backHref: "menu.html",

  // dish header
  eyebrow: "Customer reviews",
  orderLabel: "Order now",
  soldOutLabel: "Sold out",
  learnMoreLabel: "See the dish on the menu",
  learnMoreHref: "menu.html#guide-{id}",

  // rating summary
  outOf: "out of 5",
  basedOn: "Based on {count} {noun}",
  nounOne: "review",
  nounMany: "reviews",
  ratingAria: "Rated {average} out of 5",
  starRowLabel: "{stars} star",
  starRowAria: "{stars} stars: {count} {noun}",

  // filters + sort
  filterLabel: "Filter by rating",
  allLabel: "All",
  starChip: "{stars} ★",
  starChipAria: "{stars} stars, {count} {noun}",
  sortLabel: "Sort by",
  sortOptions: [
    { value: "newest", label: "Newest" },
    { value: "highest", label: "Highest rated" },
    { value: "lowest", label: "Lowest rated" },
  ],
  resultsAll: "Showing {shown} of {total} {noun}",
  resultsFiltered: "Showing {shown} of {total} {stars}-star {noun}",

  // each review
  reviewedOn: "Reviewed on {date}",
  readMoreLabel: "Read more",   // phones: long reviews stop after a few lines
  readLessLabel: "Read less",

  // list paging
  pageSize: 10,
  showMoreLabel: "Show more reviews",

  // empty / error states
  noReviewsTitle: "No reviews yet",
  noReviewsText: "Be the first to tell us what you think after your next order.",
  noMatchText: "No {stars}-star reviews yet.",
  notFoundTitle: "We couldn't find that dish",
  notFoundText: "The link may be out of date. Pick a dish from the menu to see its reviews.",
  notFoundLink: "Go to the menu",
};
