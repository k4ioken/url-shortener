"use client";

import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";

const EVENT = "themechange";

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

// The inline script in layout.tsx sets data-theme before first paint; this just reads it.
const getSnapshot = (): Theme =>
  document.documentElement.dataset.theme === "light" ? "light" : "dark";

const getServerSnapshot = (): Theme => "dark";

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setTheme = (next: Theme, origin?: { x: number; y: number }) => {
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("theme", next);
      } catch {
        /* storage unavailable: theme just won't persist */
      }
      window.dispatchEvent(new Event(EVENT));
    };

    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      apply();
    } else if (typeof document.startViewTransition === "function") {
      // Circular reveal: the new theme expands outward from the toggle button
      const x = origin?.x ?? window.innerWidth / 2;
      const y = origin?.y ?? 0;
      const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

      // The reveal edge is a soft gradient (not a hard clip), so the new theme fades in as it spreads
      const FEATHER = 120;
      root.style.setProperty("--reveal-x", `${x}px`);
      root.style.setProperty("--reveal-y", `${y}px`);
      root.style.setProperty("--reveal-feather", `${FEATHER}px`);

      const transition = document.startViewTransition(apply);
      transition.ready
        .then(() => {
          // Fast start, gentle landing. fill: "forwards" holds the final (fully revealed) state
          // until the transition ends; without it the mask resets for a frame and the old theme blinks back.
          root.animate(
            { "--reveal-r": ["0px", `${radius + FEATHER}px`] },
            {
              duration: 520,
              easing: "cubic-bezier(.2, .7, .2, 1)",
              fill: "forwards",
              pseudoElement: "::view-transition-new(root)",
            }
          );
        })
        .catch(() => {
          /* transition was skipped (e.g. tab hidden): theme is already applied */
        });
      transition.finished
        .catch(() => {})
        .finally(() => {
          root.style.removeProperty("--reveal-x");
          root.style.removeProperty("--reveal-y");
          root.style.removeProperty("--reveal-feather");
        });
    } else {
      // Fallback: briefly transition colors on every element
      root.classList.add("theme-fade");
      apply();
      setTimeout(() => root.classList.remove("theme-fade"), 400);
    }
  };

  return {
    theme,
    setTheme,
    // Pass the click event so the reveal starts from the button
    toggle: (e?: React.MouseEvent<HTMLElement>) => {
      const rect = e?.currentTarget.getBoundingClientRect();
      setTheme(
        theme === "dark" ? "light" : "dark",
        rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined
      );
    },
  };
}
