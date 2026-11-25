import type { Activity } from "@/lib/llm/schemas";
import styles from "./story.module.css";

const BG: Record<Activity["kind"], string> = { talk: "#8FD3FF", draw: "#FFB3A8", game: "#BDEBB8" };

function ActivityIcon({ kind }: { kind: Activity["kind"] }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "#2B2160",
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "talk") {
    return (
      <svg {...common}>
        <path d="M4 5h16v11H9l-5 4z" />
      </svg>
    );
  }
  if (kind === "draw") {
    return (
      <svg {...common}>
        <path d="M4 20l1-5L16 4l4 4L9 19z" />
        <path d="M13 7l4 4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="9" cy="9" r="1.2" fill="#2B2160" />
      <circle cx="15" cy="15" r="1.2" fill="#2B2160" />
      <circle cx="15" cy="9" r="1.2" fill="#2B2160" />
      <circle cx="9" cy="15" r="1.2" fill="#2B2160" />
    </svg>
  );
}

/** "בואו נשחק!" box with the three activities. */
export function ActivityList({ activities }: { activities: Activity[] }) {
  return (
    <section className={styles.activities} aria-labelledby="activities-title">
      <h3 id="activities-title" className={styles.activitiesTitle}>
        בואו נשחק!
      </h3>
      {activities.map((a, i) => (
        <div key={i} className={styles.activity} data-testid="activity">
          <span className={styles.activityIcon} style={{ background: BG[a.kind] }}>
            <ActivityIcon kind={a.kind} />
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
