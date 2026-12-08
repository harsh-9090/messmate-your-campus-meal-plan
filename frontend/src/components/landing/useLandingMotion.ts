import { useEffect, useRef } from "react";

/** Observe the route once. Content is fully visible before hydration and without observers. */
export function useLandingMotion() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = ref.current;
    if (!page) return;
    page.dataset.motionReady = "";
    if (!("IntersectionObserver" in window)) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const edge = page.querySelector(".mk-nav-edge");
    const marquee = page.querySelector(".mk-marquee");
    let marqueeVisible = false;
    const syncMarquee = () => {
      marquee?.toggleAttribute("data-idle", !marqueeVisible || document.hidden);
    };

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === edge) {
          page.toggleAttribute(
            "data-scrolled",
            !entry.isIntersecting && entry.boundingClientRect.top < 0,
          );
        } else if (entry.target === marquee) {
          marqueeVisible = entry.isIntersecting;
          syncMarquee();
        } else if (entry.isIntersecting) {
          if (!reduced.matches) entry.target.setAttribute("data-entered", "");
          observer.unobserve(entry.target);
        }
      }
    });
    if (edge) observer.observe(edge);
    if (marquee) observer.observe(marquee);
    page
      .querySelectorAll(".mk-section-heading, .mk-bento > div, .mk-gallery figure")
      .forEach((el) => observer.observe(el));

    const finishEntrance = (event: AnimationEvent) => {
      if (event.animationName === "mk-arrive" && event.target instanceof HTMLElement) {
        event.target.removeAttribute("data-entered");
      }
    };
    page.addEventListener("animationend", finishEntrance);
    page.addEventListener("animationcancel", finishEntrance);
    document.addEventListener("visibilitychange", syncMarquee);
    return () => {
      observer.disconnect();
      page.removeEventListener("animationend", finishEntrance);
      page.removeEventListener("animationcancel", finishEntrance);
      document.removeEventListener("visibilitychange", syncMarquee);
    };
  }, []);
  return ref;
}
