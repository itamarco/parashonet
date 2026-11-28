import type { Activity } from "@/lib/llm/schemas";
import styles from "./story.module.css";

/** Icon background per position, so the three games look different. */
const BG = ["#8FD3FF", "#FFB3A8", "#BDEBB8"];

function GameIcon() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#2B2160"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="9" cy="9" r="1.2" fill="#2B2160" />
      <circle cx="15" cy="15" r="1.2" fill="#2B2160" />
      <circle cx="15" cy="9" r="1.2" fill="#2B2160" />
      <circle cx="9" cy="15" r="1.2" fill="#2B2160" />
    </svg>
  );
}

/** "בואו נשחק!" box with the three games. */
export function ActivityList({ activities }: { activities: Activity[] }) {
  return (
    <section className={styles.activities} aria-labelledby="activities-title">
      <h3 id="activities-title" className={styles.activitiesTitle}>
        בואו נשחק!
      </h3>
      {activities.map((a, i) => (
        <div key={i} className={styles.activity} data-testid="activity">
          <span className={styles.activityIcon} style={{ background: BG[i % BG.length] }}>
            <GameIcon />
          </span>
          <div className={styles.activityText}>
            <span className={styles.activityName}>{a.title}</span>
            <span>{a.text}</span>
          </div>
        </div>
      ))}
    </section>
  );
}
