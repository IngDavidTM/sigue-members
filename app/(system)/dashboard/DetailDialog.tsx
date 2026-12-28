"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

import styles from "./members.module.css";

/**
 * Accessible native modal dialog backed by <dialog>.showModal().
 * Supports Escape dismissal, backdrop click light-dismiss, and automatic
 * focus restoration to the triggering element when closed.
 */
export function DetailDialog({
  open,
  onClose,
  eyebrow,
  title,
  closeLabel,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string | null;
  title: string;
  closeLabel: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    onClose();
    openerRef.current?.focus();
    openerRef.current = null;
  }

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={handleClose}
      onClick={(event) => {
        if (event.target === ref.current) {
          ref.current.close();
        }
      }}
    >
      <div className={styles.dialogHeader}>
        <div>
          {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
          <h2 id={titleId} className={styles.dialogTitle}>{title}</h2>
        </div>
        <button
          type="button"
          className={styles.dialogClose}
          aria-label={closeLabel}
          onClick={() => ref.current?.close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.dialogBody}>{children}</div>
      {actions ? <div className={styles.dialogActions}>{actions}</div> : null}
    </dialog>
  );
}
