/* ==================================================================
   meteor-shower.js – Decorative falling meteors that break apart
   ------------------------------------------------------------------
   Vanilla JavaScript, classic script. Exposes window.MeteorShower.

   Usage:
     MeteorShower.attach(sectionEl);

   Every few seconds (random), a volley of 1–3 irregular rocks enters, each from the top-right of
   the part of `sectionEl` that's currently on screen (so it shows at
   the top, the middle or the end of the section), streaks diagonally
   down-left, shatters with a small flash at a random on-screen point,
   and its pieces scatter on across the section. Content placed above
   the sky layer (z-index) hides them; a semi-transparent panel lets
   them show through faintly.

   - Purely decorative: aria-hidden, pointer-events: none.
   - Runs only while the section is on screen and the tab is visible.
   - Off entirely for prefers-reduced-motion.
   - Black/grey only; look is set in meteor-shower.css (--meteor- tokens).
   ================================================================== */

(function () {
  "use strict";

  const SETTINGS = {
    firstDelayMs:   [900, 1800],   // after the section scrolls into view
    gapMs:          [7000, 16000], // random wait between volleys
    perVolley:      [1, 1, 1, 2, 2, 3], // meteors per volley, picked at random (max 3)
    volleyStaggerMs: [150, 700],   // delay between meteors of the same volley
    headPx:         [16, 24],      // main rock size (x0.8 on phones)
    pieceHeadPx:    [5, 10],       // fragment size
    angleDeg:       [20, 34],      // below horizontal, heading down-left
    speedPxPerS:    [560, 820],
    breakAt:        [0.3, 0.8],    // where along the on-screen part of the path it shatters
    headerClearance: 70,           // px hidden under the sticky site header
    minVisiblePx:   220,           // skip a launch if less of the section is on screen
    fragments:      [4, 7],
    fragmentSpreadDeg: 18,         // max deviation from the meteor's direction
    fragmentSpeed:  [0.85, 1.05],  // x the meteor's speed: pieces carry straight on, no pause
    edgeMargin:     60,            // px outside the section where meteors start/end
  };

  const rand = ([min, max]) => min + Math.random() * (max - min);
  const randInt = ([min, max]) => Math.floor(rand([min, max + 1]));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function el(className) {
    const node = document.createElement("span");
    node.className = className;
    return node;
  }

  // A random lumpy outline (clip-path polygon), so every rock has its own
  // irregular edge.
  function rockShape() {
    const n = randInt([7, 10]);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = ((i + rand([-0.3, 0.3])) / n) * Math.PI * 2;
      const r = 50 * rand([0.5, 1]);
      pts.push(`${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`);
    }
    return `polygon(${pts.join(", ")})`;
  }

  // One streak: a container rotated to its direction of travel, with a
  // tumbling irregular rock at the front and a tapering tail behind it.
  function streak(className, tailPx, headPx) {
    const node = el(`meteor ${className}`);
    node.style.setProperty("--meteor-tail", `${tailPx}px`);
    node.style.setProperty("--meteor-head", `${headPx}px`);
    const head = el("meteor__head");
    const rock = el("meteor__rock");
    rock.style.clipPath = rockShape();
    rock.style.animationDuration = `${rand([0.7, 1.8]).toFixed(2)}s`;
    if (Math.random() < 0.5) rock.style.animationDirection = "reverse";
    head.appendChild(rock);
    node.append(el("meteor__tail"), head);
    return node;
  }

  const place = (x, y, deg) => `translate(${x}px, ${y}px) rotate(${deg}deg)`;

  /**
   * @param {HTMLElement} host       positioned section the meteors fly across
   * @param {object} [options]
   * @param {number|function} [options.headerClearance]  px at the top of the
   *   window hidden by sticky bars (default 70, the site nav). A function is
   *   called at each launch, for bars that move.
   * @returns {{ stop: () => void }}
   */
  function attach(host, options = {}) {
    const sky = el("meteor-sky");
    sky.setAttribute("aria-hidden", "true");
    host.prepend(sky);

    let timer = 0;
    let onScreen = false;
    let stopped = false;

    // The part of the section currently on screen, in sky coordinates,
    // minus a strip at the top for the sticky site header.
    function visibleBand(H) {
      const top = sky.getBoundingClientRect().top;
      const c = options.headerClearance;
      const clearance = typeof c === "function" ? c() : (c ?? SETTINGS.headerClearance);
      const vTop = Math.max(0, clearance - top);
      const vBottom = Math.min(H, window.innerHeight - top);
      return { vTop, vBottom, height: vBottom - vTop };
    }

    // One volley: 1–3 meteors, slightly staggered, each on its own path.
    function launch() {
      const count = SETTINGS.perVolley[Math.floor(Math.random() * SETTINGS.perVolley.length)];
      for (let i = 0; i < count; i++) {
        if (i === 0) launchOne();
        else setTimeout(() => { if (!stopped) launchOne(); }, i * rand(SETTINGS.volleyStaggerMs));
      }
    }

    function launchOne() {
      const W = sky.clientWidth;
      const H = sky.clientHeight;
      if (!W || !H) return;
      const m = SETTINGS.edgeMargin;

      // launch from the top-right of whatever part of the section is on
      // screen, so a meteor is visible at the top, the middle or the end
      const band = visibleBand(H);
      if (band.height < SETTINGS.minVisiblePx) return;
      const angle = rand(SETTINGS.angleDeg);
      const rad = (angle * Math.PI) / 180;
      const dx = -Math.cos(rad);
      const dy = Math.sin(rad);
      const fromTop = Math.random() < 0.4;  // sometimes in from the top edge, mostly from the right
      const x0 = fromTop ? W * rand([0.55, 0.95]) : W + m;
      const y0 = fromTop ? band.vTop - m / 2 : band.vTop + band.height * rand([0, 0.3]);
      const length = Math.min((x0 + m) / -dx, (H + m - y0) / dy); // until it leaves the section
      const deg = 180 - angle; // rotation so the streak points down-left

      // shatter at a random point that's on screen and inside the section;
      // the pieces then carry on across, behind the frosted panel
      const spots = [];
      for (let t = 0.05; t <= 0.97; t += 0.01) {
        const x = x0 + dx * length * t;
        const y = y0 + dy * length * t;
        if (x > 40 && x < W - 40 && y > band.vTop + 30 && y < band.vBottom - 60 && y < H - 30) spots.push(t);
      }
      const n = spots.length;
      const tBreak = n ? spots[Math.floor(n * rand(SETTINGS.breakAt))] : 1;
      const bx = x0 + dx * length * tBreak;
      const by = y0 + dy * length * tBreak;

      const speed = rand(SETTINGS.speedPxPerS);
      const flightMs = ((length * tBreak) / speed) * 1000;

      const k = W < 600 ? 0.8 : 1; // a little smaller on phones
      const meteor = streak("meteor--main", rand([120, 200]) * k, rand(SETTINGS.headPx) * k);
      sky.appendChild(meteor);
      // Constant speed (no easing) right through the break: the rock keeps
      // going a little past the break point while it fades out, and the
      // pieces carry on from there at about the same speed. Nothing ever
      // stops, even if the browser runs a frame or two late.
      const fadeMs = tBreak < 1 ? 140 : 0;
      const totalMs = flightMs + fadeMs;
      const past = (speed * fadeMs) / 1000;
      const frames = [
        { transform: place(x0, y0, deg), opacity: 0.2 },
        { transform: place(x0 + dx * 60, y0 + dy * 60, deg), opacity: 1, offset: Math.min(0.5, (60 / speed) * 1000 / totalMs) },
        { transform: place(bx, by, deg), opacity: 1, offset: flightMs / totalMs },
      ];
      if (fadeMs) frames.push({ transform: place(bx + dx * past, by + dy * past, deg), opacity: 0 });
      const flight = meteor.animate(frames, { duration: totalMs, easing: "linear", fill: "forwards" });
      if (tBreak < 1) {
        const breakTime = performance.now() + flightMs;
        setTimeout(() => {
          if (!stopped) breakApart(bx, by, angle, speed, W, H, k, Math.max(0, performance.now() - breakTime));
        }, flightMs);
      }
      flight.onfinish = () => meteor.remove();
    }

    // distance from (x, y) along angle `a` until it leaves the section
    function distanceToExit(x, y, a, W, H) {
      const r = (a * Math.PI) / 180;
      const m = SETTINGS.edgeMargin;
      return Math.max(0, Math.min((x + m) / Math.cos(r), (H + m - y) / Math.sin(r)));
    }

    // lateMs: how late this runs; the pieces start that far along their
    // path, as if they had left the break point exactly on time
    function breakApart(x, y, angle, speed, W, H, k, lateMs = 0) {
      // small flash where it shatters
      const flash = el("meteor-flash");
      // `translate` (not `transform`) so the growing `scale` below stays centred on the break point
      flash.style.translate = `${x}px ${y}px`;
      sky.appendChild(flash);
      flash.animate(
        [{ opacity: 0.9, scale: 0.3 }, { opacity: 0, scale: 1.6 }],
        { duration: 450, easing: "ease-out" }
      ).onfinish = () => flash.remove();

      const count = randInt(SETTINGS.fragments);
      for (let i = 0; i < count; i++) {
        const a = angle + (Math.random() * 2 - 1) * SETTINGS.fragmentSpreadDeg;
        const r = (a * Math.PI) / 180;
        // pieces keep going across the section (behind the panel), a bit
        // slower than the meteor, fading out near the end
        const travel = distanceToExit(x, y, a, W, H);
        const ex = x - Math.cos(r) * travel;
        const ey = y + Math.sin(r) * travel;
        const life = (travel / (speed * rand(SETTINGS.fragmentSpeed))) * 1000;
        const piece = streak("meteor--piece", rand([18, 50]) * k, rand(SETTINGS.pieceHeadPx) * k);
        sky.appendChild(piece);
        // steady glide from the break point at (about) the meteor's own
        // speed, fading out over the last stretch
        const glide = piece.animate(
          [{ transform: place(x, y, 180 - a), opacity: 1 },
           { transform: place(x - Math.cos(r) * travel * 0.8, y + Math.sin(r) * travel * 0.8, 180 - a), opacity: 0.8, offset: 0.8 },
           { transform: place(ex, ey, 180 - a), opacity: 0 }],
          { duration: life, easing: "linear", fill: "forwards" }
        );
        glide.currentTime = Math.min(lateMs, life);
        glide.onfinish = () => piece.remove();
      }
    }

    function schedule(range) {
      clearTimeout(timer);
      if (stopped || !onScreen || document.hidden || reducedMotion.matches) return;
      timer = setTimeout(() => {
        launch();
        schedule(SETTINGS.gapMs);
      }, rand(range));
    }

    const io = "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => {
          const wasOnScreen = onScreen;
          onScreen = entry.isIntersecting;
          if (onScreen && !wasOnScreen) schedule(SETTINGS.firstDelayMs);
          if (!onScreen) clearTimeout(timer);
        })
      : null;
    if (io) io.observe(host);
    else { onScreen = true; schedule(SETTINGS.firstDelayMs); }

    const onVisibility = () => (document.hidden ? clearTimeout(timer) : schedule(SETTINGS.firstDelayMs));
    document.addEventListener("visibilitychange", onVisibility);
    reducedMotion.addEventListener("change", () => schedule(SETTINGS.firstDelayMs));

    return {
      launch, // handy for testing: MeteorShower instance .launch()
      stop() {
        stopped = true;
        clearTimeout(timer);
        if (io) io.disconnect();
        document.removeEventListener("visibilitychange", onVisibility);
        sky.remove();
      },
    };
  }

  window.MeteorShower = { attach };
})();
