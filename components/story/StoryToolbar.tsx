import { Button, Tag } from "@/components/ui";

export type StoryToolbarProps = {
  topicLabel: string;
  ageLabel: string;
  /** "גרסה n מתוך m" */
  counter: string;
  canGoBack: boolean;
  /** True when an older version is on screen. */
  canGoForward: boolean;
  copied: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onCopy: () => void;
  onExport: () => void;
};

const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** Desktop toolbar above the story: tags, version counter, history, copy and export. */
export function StoryToolbar({
  topicLabel,
  ageLabel,
  counter,
  canGoBack,
  canGoForward,
  copied,
  onPrevious,
  onNext,
  onCopy,
  onExport,
}: StoryToolbarProps) {
  return (
    <div className="story-toolbar" role="toolbar" aria-label="פעולות על הסיפור">
      <div className="story-toolbar__tags">
        <Tag color="var(--yellow-soft)" className="story-toolbar__tag" style={{ fontWeight: 600 }}>
          {topicLabel}
        </Tag>
        <Tag color="var(--mint)" className="story-toolbar__tag">
          גיל {ageLabel}
        </Tag>
        <Tag color="var(--lilac-soft)" className="story-toolbar__tag" aria-live="polite" data-testid="version-counter">
          {counter}
        </Tag>
      </div>
      <div className="story-toolbar__actions">
        {canGoForward && (
          <Button className="story-toolbar__button" onClick={onNext}>
            לגרסה הבאה
            <svg {...iconProps}>
              <path d="M15 14l5-5-5-5" />
              <path d="M20 9H9a5 5 0 0 0 0 10h2" />
            </svg>
          </Button>
        )}
        <Button className="story-toolbar__button" onClick={onPrevious} disabled={!canGoBack}>
          <svg {...iconProps}>
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h11a5 5 0 0 1 0 10h-2" />
          </svg>
          לגרסה הקודמת
        </Button>
        <Button className="story-toolbar__button" onClick={onCopy} aria-live="polite">
          <svg {...iconProps}>
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V5a2 2 0 0 1 2-2h8" />
          </svg>
          {copied ? "הועתק!" : "העתקה"}
        </Button>
        <Button variant="accent" className="story-toolbar__button story-toolbar__export" onClick={onExport}>
          <svg {...iconProps} width={20} height={20}>
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
            <path d="M9 13h6M9 17h6" />
          </svg>
          ייצוא ל-Google Docs
        </Button>
      </div>
    </div>
  );
}
