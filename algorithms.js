/* ==================================================================
   algorithms.js – Ranking logic for A&A Afrobite
   ------------------------------------------------------------------
   Pure logic only: no DOM access. script.js reads the page, passes
   plain data in here, and applies the result.

   Loaded as a classic script (not a module, so it works from file://)
   with `defer`, BEFORE script.js. Exposes one global: window.DishRanking.
   ================================================================== */

(function () {
  "use strict";

  // ===== ORDER DATA =====
  // Number of orders per dish, keyed by the dish's data-dish-id in index.html.
  // SAMPLE NUMBERS for now: replace with real totals from the backend later
  // (same shape: { "dish-id": count }). Nothing else needs to change.
  // A dish that is missing here counts as 0 orders.
  const ORDER_STATS = {
    "jollof-rice": 412,
    "banku-tilapia": 380,
    "attieke-lamb": 295,
    "fufu-light-soup": 240,
  };

  // Ranks dishes, most ordered first. Returns a NEW array (input untouched).
  // dishes: [{ id, rating, reviewCount, index }]
  // Ties are broken by: higher average rating, then more reviews,
  // then original page order (so the result is always stable).
  function rankDishes(dishes, stats = ORDER_STATS) {
    const orders = (dish) => Number(stats[dish.id]) || 0;
    return [...dishes].sort((a, b) =>
      orders(b) - orders(a) ||
      (b.rating || 0) - (a.rating || 0) ||
      (b.reviewCount || 0) - (a.reviewCount || 0) ||
      a.index - b.index
    );
  }

  // Splits the ranked list into the top `limit` dishes and the rest.
  function getTopDishes(dishes, stats = ORDER_STATS, limit = 3) {
    const ranked = rankDishes(dishes, stats);
    return { top: ranked.slice(0, limit), rest: ranked.slice(limit) };
  }

  window.DishRanking = { ORDER_STATS, rankDishes, getTopDishes };
})();
