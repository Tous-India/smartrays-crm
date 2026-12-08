import { useCallback, useRef } from "react";
import { useWindowDimensions } from "react-native";

/**
 * Picture-by-picture screens (2026-12-08): the next step is often below the
 * edge of the phone — certainly at large font — and a person who does not
 * know the page scrolls is stuck. So the page moves to it by itself.
 *
 * Give `scrollRef` to <Screen scrollRef>. Then either:
 * - `reveal` as the onLayout of a step that appears after a choice: scrolls
 *   just far enough to show all of it; or
 * - `place(name)` as the onLayout of a step that is always there, and
 *   `goTo(name)` after the choice before it: scrolls it to the top.
 * Layout `y` is from the top of the page's content; `reserve` is the space
 * the screen keeps above it (header, safe area).
 */
export default function useRevealNext({ reserve = 120 } = {}) {
  const scrollRef = useRef(null);
  const places = useRef({});
  const { height } = useWindowDimensions();

  const reveal = useCallback(
    (event) => {
      const { y, height: stepHeight } = event.nativeEvent.layout;
      const target = y + stepHeight + 24 - (height - reserve);
      if (target > 0) {
        scrollRef.current?.scrollTo?.({ y: target, animated: true });
      }
    },
    [height, reserve]
  );

  const place = useCallback(
    (name) => (event) => {
      places.current[name] = event.nativeEvent.layout.y;
    },
    []
  );

  const goTo = useCallback((name) => {
    const y = places.current[name];
    if (typeof y === "number") {
      scrollRef.current?.scrollTo?.({ y: Math.max(0, y - 8), animated: true });
    }
  }, []);

  return { scrollRef, reveal, place, goTo };
}
