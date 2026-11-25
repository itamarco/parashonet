import type { ReactNode, Ref } from "react";
import type { Activity, Story } from "@/lib/llm/schemas";

const INK = "#2B2160";
const ACTIVITY_BG: Record<Activity["kind"], string> = { talk: "#8FD3FF", draw: "#FFB3A8", game: "#BDEBB8" };

/** Wide version of the story scene (desktop). From the mockup. */
export function WideScene() {
  return (
    <svg width="100%" height="200" viewBox="0 0 900 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="760" cy="62" r="34" fill="var(--accent)" stroke={INK} strokeWidth="3" />
      <path d="M120 70c0-18 30-18 30 0 13 0 13 18 0 18h-38c-13 0-13-18 8-18z" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
      <path d="M420 48c0-15 26-15 26 0 12 0 12 15 0 15h-33c-12 0-12-15 7-15z" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
      <path d="M-20 200c80-80 220-80 320-36s220 30 300-20 200-30 320 10v46z" fill="#7ED37A" stroke={INK} strokeWidth="3" />
      <path d="M300 200c60-50 180-56 260-24s140 16 360-10v34z" fill="#5CBF5A" stroke={INK} strokeWidth="3" />
      <g stroke={INK} strokeWidth="2.5">
        <ellipse cx="200" cy="150" rx="22" ry="15" fill="#FFFFFF" />
        <circle cx="182" cy="144" r="8" fill="#FFFFFF" />
        <path d="M192 164v8M208 164v8" />
        <ellipse cx="470" cy="172" rx="19" ry="13" fill="#FFFFFF" />
        <circle cx="486" cy="166" r="7" fill="#FFFFFF" />
        <ellipse cx="640" cy="160" rx="20" ry="14" fill="#FFFFFF" />
        <circle cx="657" cy="154" r="7.5" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

function ActivityIcon({ kind }: { kind: Activity["kind"] }) {
  const p = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: INK,
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "talk")
    return (
      <svg {...p}>
        <path d="M4 5h16v11H9l-5 4z" />
      </svg>
    );
  if (kind === "draw")
    return (
      <svg {...p}>
        <path d="M4 20l1-5L16 4l4 4L9 19z" />
        <path d="M13 7l4 4" />
      </svg>
    );
  return (
    <svg {...p}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="9" cy="9" r="1.2" fill={INK} />
      <circle cx="15" cy="15" r="1.2" fill={INK} />
      <circle cx="15" cy="9" r="1.2" fill={INK} />
      <circle cx="9" cy="15" r="1.2" fill={INK} />
    </svg>
  );
}

/** The story as a wide document (desktop): scene, centred title, paragraphs, activity grid. */
export function StoryDocument({ story, ref }: { story: Story; ref?: Ref<HTMLElement> }) {
  return (
    <article className="story-doc" ref={ref} tabIndex={-1} aria-labelledby="story-doc-title" data-testid="story-document">
      <div className="story-doc__scene">
        <WideScene />
      </div>
      <div className="story-doc__body">
        <h2 id="story-doc-title" className="story-doc__title">
          {story.title}
        </h2>
        <div className="story-doc__text">
          {story.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <section className="story-doc__activities" aria-labelledby="story-doc-activities">
          <h3 id="story-doc-activities" className="story-doc__activities-title">
            בואו נשחק!
          </h3>
          <div className="story-doc__grid">
            {story.activities.map((a, i) => (
              <div key={i} className="story-doc__activity" data-testid="activity">
                <span className="story-doc__activity-icon" style={{ background: ACTIVITY_BG[a.kind] }}>
                  <ActivityIcon kind={a.kind} />
                </span>
                <span className="story-doc__activity-name">{a.title}</span>
                <span className="story-doc__activity-text">{a.text}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
}

/** Placeholder before the first story: scene and a short hint (or loading text). */
export function StoryPlaceholder({ children }: { children: ReactNode }) {
  return (
    <div className="story-doc story-doc--empty" data-testid="story-placeholder">
      <div className="story-doc__scene">
        <WideScene />
      </div>
      <div className="story-doc__body">{children}</div>
    </div>
  );
}
