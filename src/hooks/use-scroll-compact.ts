"use client";

import { useEffect, useState } from "react";

/** Pixels of travel before the bar reacts, so tiny jitters don't flicker it. */
const THRESHOLD = 8;
/** Near the top of the page the bar is always full size. */
const TOP_ZONE = 24;

/**
 * Instagram/YouTube-style tab bar behaviour: compact while scrolling down
 * (more room for content), full size again on any scroll up or at the top.
 *
 * Reads scroll once per animation frame with a passive listener, so it never
 * blocks scrolling.
 */
export function useScrollCompact(): boolean {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - lastY;

      if (y <= TOP_ZONE) {
        setCompact(false);
      } else if (delta > THRESHOLD) {
        setCompact(true);
      } else if (delta < -THRESHOLD) {
        setCompact(false);
      } else {
        return; // within threshold: keep accumulating from the same anchor
      }
      lastY = y;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return compact;
}
