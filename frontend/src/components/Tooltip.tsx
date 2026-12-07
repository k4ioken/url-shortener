"use client";

import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./Tooltip.module.css";

type Props = {
  content: React.ReactNode;
  children: React.ReactElement<{ "aria-describedby"?: string }>;
  /** Preferred side; flips automatically when there is no room. */
  side?: "top" | "bottom";
  /** Make the wrapper fill its container (needed for truncated text). */
  block?: boolean;
  /** Hover delay in ms before showing. Keyboard focus shows immediately. */
  delay?: number;
};

const GAP = 8;
const MARGIN = 8;

export default function Tooltip({ content, children, side = "top", block = false, delay = 350 }: Props) {
  const id = useId();
  const wrapRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; placement: "top" | "bottom" } | null>(null);

  const show = useCallback((wait: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), wait);
  }, []);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setOpen(false);
    setPos(null);
  }, []);

  // Measure after render, then position next to the trigger (clamped to the viewport).
  useEffect(() => {
    if (!open || !wrapRef.current || !tipRef.current) return;
    const t = wrapRef.current.getBoundingClientRect();
    const tip = tipRef.current.getBoundingClientRect();
    const fitsTop = t.top - tip.height - GAP >= MARGIN;
    const fitsBottom = t.bottom + tip.height + GAP <= window.innerHeight - MARGIN;
    const placement = side === "top" ? (fitsTop || !fitsBottom ? "top" : "bottom") : (fitsBottom || !fitsTop ? "bottom" : "top");
    const top = placement === "top" ? t.top - tip.height - GAP : t.bottom + GAP;
    const centered = t.left + t.width / 2 - tip.width / 2;
    const left = Math.min(Math.max(MARGIN, centered), window.innerWidth - tip.width - MARGIN);
    setPos({ top, left, placement });
  }, [open, side, content]);

  // Dismiss on Escape or scroll so it never lingers detached from its trigger.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", hide, true);
    };
  }, [open, hide]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const trigger = isValidElement(children)
    ? cloneElement(children, { "aria-describedby": open ? id : undefined })
    : children;

  return (
    <span
      ref={wrapRef}
      className={block ? styles.block : styles.inline}
      onMouseEnter={() => show(delay)}
      onMouseLeave={hide}
      onFocus={() => show(0)}
      onBlur={hide}
      onPointerDown={hide}
    >
      {trigger}
      {open &&
        createPortal(
          <div
            ref={tipRef}
            id={id}
            role="tooltip"
            className={`${styles.tip} ${pos ? styles.visible : ""} ${pos?.placement === "bottom" ? styles.below : ""}`}
            style={{ top: pos?.top ?? 0, left: pos?.left ?? 0 }}
          >
            {content}
          </div>,
          document.body
        )}
    </span>
  );
}
