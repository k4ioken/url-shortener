"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./Modal.module.css";

type Props = {
  /** Called after the exit animation finishes. Unmount the modal here. */
  onClose: () => void;
  children: React.ReactNode | ((api: { close: () => void }) => React.ReactNode);
  role?: "dialog" | "alertdialog";
  labelledBy?: string;
  describedBy?: string;
  /** When false, Escape and backdrop clicks are ignored (e.g. while a request runs). */
  dismissable?: boolean;
  className?: string;
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({
  onClose,
  children,
  role = "dialog",
  labelledBy,
  describedBy,
  dismissable = true,
  className = "",
}: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const dismissableRef = useRef(dismissable);

  useEffect(() => {
    dismissableRef.current = dismissable;
  }, [dismissable]);

  const close = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, 160);
  }, [onClose]);

  // Focus management: move focus in, keep it inside, restore it on exit.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const target =
      dialog.querySelector<HTMLElement>("[data-autofocus]") ??
      dialog.querySelector<HTMLElement>(FOCUSABLE) ??
      dialog;
    target.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dismissableRef.current) {
        e.stopPropagation();
        close();
        return;
      }
      if (e.key !== "Tab") return;

      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || !dialog.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      previous?.focus?.();
    };
  }, [close]);

  return createPortal(
    <div
      className={`${styles.overlay} ${closing ? styles.closing : ""}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && dismissable) close();
      }}
    >
      <div
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={`card ${styles.modal} ${className}`}
      >
        {typeof children === "function" ? children({ close }) : children}
      </div>
    </div>,
    document.body
  );
}
