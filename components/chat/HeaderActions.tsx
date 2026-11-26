"use client";

import { Button } from "@/components/ui";
import type { ChatFlow } from "./useChatFlow";
import { FeedbackButton } from "./FeedbackButton";
import styles from "./feedback.module.css";

/** "New story" button. `wide` shows the text label (desktop). The age dropdown lives in the composer. */
export function HeaderActions({ flow, wide = false }: { flow: ChatFlow; wide?: boolean }) {
  return (
    <div className={styles.actions}>
      <FeedbackButton />
      <Button variant="coral" icon={!wide} onClick={flow.reset} aria-label="סיפור חדש">
        <svg width={wide ? 18 : 20} height={wide ? 18 : 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        {wide && <span>סיפור חדש</span>}
      </Button>
    </div>
  );
}
