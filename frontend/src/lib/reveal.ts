/**
 * Scroll-triggered entrance for the landing page. Put `ref={reveal}` and `data-reveal` on a container:
 * once it scrolls into view it gains `data-revealed`, and globals.css fades its children up one after
 * another. A child that is itself a `data-reveal` container waits for its own turn, so a grid of cards
 * staggers card by card instead of rising as one block.
 */
let observer: IntersectionObserver | undefined;

function getObserver() {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-revealed", "");
        observer?.unobserve(entry.target);
      }
    },
    // Start a little before the element's top clears the bottom edge, so it is moving as it arrives.
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  return observer;
}

export function reveal(el: HTMLElement | null) {
  if (!el || el.hasAttribute("data-revealed")) return;
  if (typeof IntersectionObserver === "undefined") {
    el.setAttribute("data-revealed", "");
    return;
  }
  const io = getObserver();
  io.observe(el);
  return () => io.unobserve(el);
}
