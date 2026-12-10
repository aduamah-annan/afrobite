/* ==================================================================
   video-card.js – Reusable 16:9 video card
   ------------------------------------------------------------------
   Vanilla JavaScript, classic script. Exposes window.VideoCard.

   Usage:
     VideoCard.create({
       videoSrc,         // optional: without it, a grey placeholder card shows
       posterSrc,        // optional: image shown before the video plays
       placeholderText,  // text in the placeholder card
       title,            // optional: accessible name for the video
     });

   - No videoSrc:  light-grey 16:9 card with centred grey text.
   - With videoSrc: a <video> with controls, poster and playsinline,
     filling the same card (object-fit: cover). If the file fails to
     load, the card falls back to the placeholder.
   ================================================================== */

(function () {
  "use strict";

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function placeholder(text) {
    const box = el("div", "video-card__placeholder");
    box.appendChild(el("p", "video-card__placeholder-text", text));
    return box;
  }

  /**
   * @param {{ videoSrc?: string, posterSrc?: string, placeholderText?: string, title?: string }} props
   * @returns {HTMLElement}
   */
  function createVideoCard(props = {}) {
    const card = el("figure", "video-card");
    const text = props.placeholderText || "Video coming soon";

    if (!props.videoSrc) {
      card.classList.add("video-card--empty");
      card.appendChild(placeholder(text));
      return card;
    }

    const video = el("video", "video-card__video");
    video.controls = true;
    video.playsInline = true;           // no forced fullscreen on iPhone
    video.setAttribute("playsinline", "");
    video.preload = "metadata";
    if (props.posterSrc) video.poster = props.posterSrc;
    if (props.title) video.setAttribute("aria-label", props.title);
    video.src = props.videoSrc;
    video.addEventListener("error", () => {
      card.classList.add("video-card--empty");
      card.replaceChildren(placeholder(text));
    });
    video.appendChild(el("p", null, text)); // shown only by browsers without <video>
    card.appendChild(video);
    return card;
  }

  window.VideoCard = { create: createVideoCard };
})();
