import type { Ref } from "react";
import { Button, Card, Tag } from "@/components/ui";
import type { Story } from "@/lib/llm/schemas";
import { ActivityList } from "./ActivityList";
import { SavedBanner } from "./SavedBanner";
import { StoryScene } from "./StoryScene";
import styles from "./story.module.css";

export type StoryCardProps = {
  story: Story;
  topicLabel: string;
  ageLabel: string;
  version: number;
  copied: boolean;
  onExport: () => void;
  onCopy: () => void;
  /** Google Doc link after an export of this version. */
  savedUrl?: string | null;
  ref?: Ref<HTMLElement>;
};

/** The story card: scene, tags, title, paragraphs, activities, export and copy. */
export function StoryCard({ story, topicLabel, ageLabel, version, copied, onExport, onCopy, savedUrl, ref }: StoryCardProps) {
  return (
    <Card as="article" ref={ref} tabIndex={-1} className={styles.card} aria-labelledby="story-title" data-testid="story-card">
      <div className={styles.scene}>
        <StoryScene />
      </div>
      <div className={styles.body}>
        <div className={styles.tags}>
          <Tag color="var(--yellow-soft)" style={{ fontWeight: 600 }}>
            {topicLabel}
          </Tag>
          <Tag color="var(--mint)">גיל {ageLabel}</Tag>
          <Tag color="var(--lilac-soft)">גרסה {version}</Tag>
        </div>
        <h2 id="story-title" className={styles.title}>
          {story.title}
        </h2>
        <div className={styles.paragraphs}>
          {story.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>
      <ActivityList activities={story.activities} />
      {savedUrl && <SavedBanner url={savedUrl} className={styles.saved} />}
      <div className={styles.actions}>
        <Button variant="accent" size="lg" className={styles.exportButton} onClick={onExport}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
            <path d="M9 13h6M9 17h6" />
          </svg>
          ייצוא ל-Google Docs
        </Button>
        <Button size="lg" className={styles.copyButton} onClick={onCopy} aria-live="polite">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V5a2 2 0 0 1 2-2h8" />
          </svg>
          {copied ? "הועתק!" : "העתקה"}
        </Button>
      </div>
    </Card>
  );
}
