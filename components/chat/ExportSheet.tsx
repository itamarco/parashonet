"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button, LoadingDots } from "@/components/ui";
import type { Busy } from "./useExport";
import styles from "./chat.module.css";

export type ExportSheetProps = {
  /** False when NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set: Word only. */
  googleEnabled: boolean;
  busy: Busy;
  error: string | null;
  onGoogle: () => void;
  onWord: () => void;
  onClose: () => void;
};

/**
 * Export sheet: a bottom sheet on phones, a centred card on desktop. Rendered into
 * document.body with a viewport-fixed overlay, so it opens where the user is even
 * when the page (desktop story) is taller than the screen.
 */
export function ExportSheet({ googleEnabled, busy, error, onGoogle, onWord, onClose }: ExportSheetProps) {
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Focus without scrolling: the sheet is fixed to the viewport already.
    first.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const working = busy !== null;

  return createPortal(
    <div
      className={styles.overlay}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="export-title" aria-busy={working}>
        <div className={styles.handle} aria-hidden="true" />
        <h2 id="export-title" className={styles.sheetTitle}>
          שומרים את הסיפור!
        </h2>
        {googleEnabled && (
          <p className={styles.sheetText}>
            ייפתח חלון אישור של Google — רק כדי ליצור את המסמך בדרייב שלכם. אין צורך להירשם לאתר, ולא נשמור את החשבון.
          </p>
        )}
        {error && (
          <p className={styles.sheetError} role="alert">
            {error}
          </p>
        )}
        {googleEnabled && (
          <Button ref={first} variant="accent" size="lg" className={styles.sheetButton} onClick={onGoogle} disabled={working}>
            {busy === "google" ? (
              <>
                <LoadingDots label="יוצר את המסמך ב-Google Docs…" /> שומר ב-Google Docs…
              </>
            ) : (
              "המשך עם Google"
            )}
          </Button>
        )}
        <Button
          ref={googleEnabled ? undefined : first}
          variant={googleEnabled ? "white" : "accent"}
          size="lg"
          className={styles.sheetButton}
          onClick={onWord}
          disabled={working}
        >
          {busy === "word" ? (
            <>
              <LoadingDots label="מכין קובץ Word…" /> מכין קובץ Word…
            </>
          ) : googleEnabled ? (
            "הורדה כקובץ Word במקום"
          ) : (
            "הורדה כקובץ Word"
          )}
        </Button>
        <button type="button" className={styles.cancel} onClick={onClose} disabled={working}>
          ביטול
        </button>
      </div>
    </div>,
    document.body,
  );
}
