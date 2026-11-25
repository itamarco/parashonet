"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button, Chip, cx } from "@/components/ui";
import type { Chip as ChipData } from "@/lib/flow";
import styles from "./chat.module.css";

const CHIP_BG = ["#FFE08A", "#8FD3FF", "#FFB3A8", "#BDEBB8"];

export type ComposerProps = {
  chips: ChipData[];
  placeholder: string;
  disabled: boolean;
  onSend: (text: string) => void;
  /** Shown on its own row above the text field (the age dropdown). */
  leading?: ReactNode;
  className?: string;
};

/** Quick-reply chips above a text field with a send button (and an optional control row above them). */
export function Composer({ chips, placeholder, disabled, onSend, leading, className }: ComposerProps) {
  const [draft, setDraft] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || disabled) return;
    onSend(text);
    setDraft("");
  }

  return (
    <div className={cx(styles.composer, className)}>
      {chips.length > 0 && (
        <div className={styles.chips} role="group" aria-label="הצעות">
          {chips.map((c, i) => (
            <Chip
              key={c.label}
              color={CHIP_BG[i % CHIP_BG.length]}
              data-testid={c.id ? `chip-${c.id}` : undefined}
              onClick={() => onSend(c.value)}
            >
              {c.label}
            </Chip>
          ))}
        </div>
      )}
      {leading && <div className={styles.leading}>{leading}</div>}
      <form className={styles.form} onSubmit={submit}>
        <label htmlFor="composer" className="visually-hidden">
          הודעה
        </label>
        <input
          id="composer"
          className={styles.input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          maxLength={500}
        />
        <Button type="submit" variant="coral" icon className={styles.send} aria-label="שליחה" disabled={disabled}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5" />
            <path d="M11 6l-6 6 6 6" />
          </svg>
        </Button>
      </form>
    </div>
  );
}
