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

  // ===== RANKING =====
  // Order counts come from each dish's orderCount in data/catalog.js
  // (passed in by script.js). A missing count counts as 0.

  // Ranks dishes, best first. Returns a NEW array (input untouched).
  // dishes: [{ id, orderCount, isAvailable, rating, reviewCount, index }]
  // Order: dishes you can buy before sold-out ones, then most ordered,
  // then higher average rating, then more reviews, then original order
  // (so the result is always stable).
  function rankDishes(dishes) {
    const orders = (dish) => Number(dish.orderCount) || 0;
    const available = (dish) => (dish.isAvailable === false ? 0 : 1);
    return [...dishes].sort((a, b) =>
      available(b) - available(a) ||
      orders(b) - orders(a) ||
      (b.rating || 0) - (a.rating || 0) ||
      (b.reviewCount || 0) - (a.reviewCount || 0) ||
      a.index - b.index
    );
  }

  // Splits the ranked list into the top `limit` dishes and the rest.
  function getTopDishes(dishes, limit = 3) {
    const ranked = rankDishes(dishes);
    return { top: ranked.slice(0, limit), rest: ranked.slice(limit) };
  }

  window.DishRanking = { rankDishes, getTopDishes };
})();
