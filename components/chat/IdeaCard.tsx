import type { Idea } from "@/lib/llm/schemas";
import { cx } from "@/components/ui";
import styles from "./chat.module.css";

const CARD_BG = ["#FFE3DE", "#E3DAFF", "#DDF5D9"];
const INK = "#2B2160";

export function IdeaIcon({ icon }: { icon: Idea["icon"] }) {
  const p = { width: 34, height: 34, viewBox: "0 0 36 36", "aria-hidden": true };
  switch (icon) {
    case "gift":
      return (
        <svg {...p}>
          <rect x="6" y="15" width="24" height="16" rx="3" fill="#FF7A6B" stroke={INK} strokeWidth="2.2" />
          <rect x="4" y="10" width="28" height="7" rx="2.5" fill="#FFC93C" stroke={INK} strokeWidth="2.2" />
          <path d="M18 10v21" stroke={INK} strokeWidth="2.2" />
          <path d="M18 10c-3-6-9-5-7-1 1 2 7 1 7 1zM18 10c3-6 9-5 7-1-1 2-7 1-7 1z" fill="#FFFFFF" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case "moon":
      return (
        <svg {...p}>
          <path d="M23 5a12 12 0 1 0 8 19A10 10 0 0 1 23 5z" fill="#FFC93C" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M28 7l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="#5BC0F8" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case "tent":
      return (
        <svg {...p}>
          <path d="M4 30L18 7l14 23z" fill="#7ED37A" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M14 30l4-8 4 8z" fill={INK} />
          <path d="M2 30h32" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="29" cy="9" r="3.5" fill="#FFC93C" stroke={INK} strokeWidth="1.8" />
        </svg>
      );
    case "heart":
      return (
        <svg {...p}>
          <path d="M18 31S5 23 5 13.5A6.5 6.5 0 0 1 18 10a6.5 6.5 0 0 1 13 3.5C31 23 18 31 18 31z" fill="#FF7A6B" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case "candle":
      return (
        <svg {...p}>
          <rect x="13" y="14" width="10" height="17" rx="2" fill="#C9B8FF" stroke={INK} strokeWidth="2.2" />
          <path d="M18 4c3 4 3 6 0 8-3-2-3-4 0-8z" fill="#FFC93C" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9 31h18" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "star":
    default:
      return (
        <svg {...p}>
          <path d="M18 4l4.2 8.6 9.3 1.3-6.8 6.5 1.7 9.3L18 25.3l-8.4 4.4 1.7-9.3-6.8-6.5 9.3-1.3z" fill="#FFC93C" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
  }
}

export type IdeaCardProps = {
  idea: Idea;
  index: number;
  chosen: boolean;
  faded: boolean;
  disabled: boolean;
  onPick: () => void;
};

export function IdeaCard({ idea, index, chosen, faded, disabled, onPick }: IdeaCardProps) {
  return (
    <button
      type="button"
      className={cx(styles.idea, "pop", faded && styles.ideaFaded)}
      style={{ background: CARD_BG[index % CARD_BG.length] }}
      disabled={disabled}
      aria-pressed={chosen}
      onClick={onPick}
    >
      <span className={styles.ideaIcon}>
        <IdeaIcon icon={idea.icon} />
      </span>
      <span className={styles.ideaText}>
        <span className={styles.ideaTitle}>{idea.title}</span>
        <span className={styles.ideaDesc}>{idea.description}</span>
      </span>
      {chosen && (
        <span className={styles.check} aria-label="נבחר">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5 9-10" />
          </svg>
        </span>
      )}
    </button>
  );
}
