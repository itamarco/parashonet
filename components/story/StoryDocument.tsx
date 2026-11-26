import type { ReactNode, Ref } from "react";
import type { Story } from "@/lib/llm/schemas";

const INK = "#2B2160";
/** Icon background per position, so the three games look different. */
const ACTIVITY_BG = ["#8FD3FF", "#FFB3A8", "#BDEBB8"];

/** Composed for a shallow banner; the sky and flock stay within the central crop. */
export function WideScene() {
  return (
    <svg width="100%" height="120" viewBox="0 0 1000 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1000" height="120" fill="var(--sky-soft)" />
      <g stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="750" cy="35" r="21" fill="var(--accent)" />
        <path d="M242 40c-8-11 6-22 16-15 3-17 29-17 33 0 15-4 23 15 8 18h-51q-5 0-6-3z" fill="#FFFFFF" />
        <path d="M396 27c-6-9 5-17 12-12 4-13 23-12 26 1 12-3 17 12 5 14h-37q-4 0-6-3z" fill="#FFFFFF" />

        <path d="M-10 95Q110 58 250 79T490 83T750 77T1010 87V130H-10Z" fill="#7ED37A" />
        <path d="M-10 117Q160 90 320 106T610 103T1010 102V130H-10Z" fill="#5CBF5A" />

        <g fill="#FFFFFF">
          <path d="M342 98v8m15-8v8" fill="none" />
          <ellipse cx="350" cy="88" rx="21" ry="13" />
          <circle cx="331" cy="83" r="7" />

          <path d="M494 107v7m14-7v7" fill="none" />
          <ellipse cx="501" cy="98" rx="18" ry="12" />
          <circle cx="518" cy="93" r="6.5" />

          <path d="M638 97v8m15-8v8" fill="none" />
          <ellipse cx="646" cy="87" rx="20" ry="13" />
          <circle cx="664" cy="82" r="7" />
        </g>
      </g>
    </svg>
  );
}

function GameIcon() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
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
                <span className="story-doc__activity-icon" style={{ background: ACTIVITY_BG[i % ACTIVITY_BG.length] }}>
                  <GameIcon />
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
