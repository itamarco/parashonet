"use client";

import type { Age } from "@/lib/cache";
import { AGE_LABEL, AGE_ORDER } from "@/lib/flow";
import styles from "./chat.module.css";

/** Native dropdown for the children's age, shown in the composer. */
export function AgeSelect({ age, disabled, onChange }: { age: Age; disabled: boolean; onChange: (age: Age) => void }) {
  return (
    <div className={styles.ageField}>
      <label htmlFor="age-select" className="visually-hidden">
        גיל הילדים
      </label>
      <select
        id="age-select"
        className={styles.ageSelect}
        value={age}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as Age)}
      >
        {AGE_ORDER.map((a) => (
          <option key={a} value={a}>
            גיל {AGE_LABEL[a]}
          </option>
        ))}
      </select>
      <svg className={styles.ageChevron} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}
