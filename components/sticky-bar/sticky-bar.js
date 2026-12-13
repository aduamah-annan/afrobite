/* ==================================================================
   sticky-bar.js – A bar that sticks under the nav and takes its place
   ------------------------------------------------------------------
   Classic script (works from file://). Exposes window.StickyBar.
   Used by the menu page (dish search) and the reviews page (filters).

     const sticky = StickyBar.attach(bar, area)
                                   // bar: the sticky element
                                   // area: what it belongs to (the bar is
                                   //       only "stuck" while this is on screen)
     sticky.hold(true / false)     // keep the nav away whatever the scrolling
                                   // does (e.g. while typing in a search box)
     StickyBar.cartMirror()        // a copy of the nav's cart link for the
                                   // bar (badge kept up to date by SiteHeader)

   The page's CSS makes `bar` position: sticky (top: var(--nav-total),
   and top: 0 under .nav-hidden). While it is stuck:
     scrolling down -> the nav slides up and away, the bar moves to the
                       very top (body.nav-hidden, bar.is-solo: show a cart)
     scrolling up   -> the nav comes back, the bar sits under it again
   Above or below `area` the nav always shows. Never hidden while the
   phone menu is open or when a keyboard user tabs into the nav.
   Classes on the bar: .is-stuck (stuck at the top), .is-solo (nav away).
   Nav styles: .nav--autohide / .is-hidden in styles/styles.css.
   ================================================================== */

(function () {
  "use strict";

  const THRESHOLD = 6;   // px of scrolling before it reacts (ignores jitter)
  const END_MARGIN = 80; // near the end of `area` the nav comes back before the bar is let go

  function attach(bar, area) {
    const nav = document.querySelector("[data-site-header]");
    if (!nav || !bar || !area) return { hold() {} };
    nav.classList.add("nav--autohide");
    const toggle = nav.querySelector(".nav__toggle");
    let lastY = window.scrollY;
    let hidden = false;
    let held = false; // hold(true): nav stays away, scroll direction ignored
    let frame = 0;

    function setHidden(next) {
      if (next === hidden) return;
      hidden = next;
      nav.classList.toggle("is-hidden", next);
      document.body.classList.toggle("nav-hidden", next);
      bar.classList.toggle("is-solo", next);
    }

    function check() {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const navHeight = nav.querySelector(".nav__inner")?.offsetHeight || 47;
      const barTop = bar.getBoundingClientRect().top;
      const areaRect = area.getBoundingClientRect();
      // stuck = the bar has reached the nav line (or above it, when the nav
      // is away) and `area` still has room below it
      const stuck = barTop <= navHeight + 1 && areaRect.bottom > navHeight + bar.offsetHeight + END_MARGIN;
      bar.classList.toggle("is-stuck", stuck);

      const menuOpen = toggle && toggle.getAttribute("aria-expanded") === "true";
      if (held) {
        setHidden(true);
      } else if (!stuck || menuOpen) {
        setHidden(false);
      } else if (y - lastY > THRESHOLD) {
        setHidden(true);
      } else if (lastY - y > THRESHOLD) {
        setHidden(false);
      } else {
        return; // small move: keep lastY so slow scrolls still add up
      }
      lastY = y;
    }

    const schedule = () => { if (!frame) frame = requestAnimationFrame(check); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // keyboard users tabbing into the nav always see it
    nav.addEventListener("focusin", () => { held = false; setHidden(false); lastY = window.scrollY; });
    check();

    return {
      hold(on) {
        held = !!on;
        lastY = window.scrollY;
        if (held) setHidden(true);
        else check();
      },
    };
  }

  function cartMirror() {
    const navCart = document.querySelector("[data-site-header] .nav__cart");
    if (!navCart) return null;
    const cart = navCart.cloneNode(true);
    cart.removeAttribute("id");
    cart.dataset.cartMirror = ""; // SiteHeader.setCartCount keeps its badge up to date
    return cart;
  }

  window.StickyBar = { attach, cartMirror };
})();
