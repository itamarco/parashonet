"use client";

import { useEffect, useRef } from "react";
import { StoryCard } from "@/components/story/StoryCard";
import { AppHeader } from "@/components/ui";
import { AGE_LABEL, canChangeAge, chipsFor, placeholderFor, topicTag, viewedVersion } from "@/lib/flow";
import type { Topic } from "@/lib/topics";
import { AgeSelect } from "./AgeSelect";
import { ChatThread } from "./ChatThread";
import { Composer } from "./Composer";
import { ExportSheet } from "./ExportSheet";
import { HeaderActions } from "./HeaderActions";
import type { ChatFlow } from "./useChatFlow";
import { useExport } from "./useExport";
import styles from "./chat.module.css";

function Decor() {
  return (
    <svg className={styles.decor} viewBox="0 0 390 700" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d="M40 70l5 11 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2z" fill="#FFE08A" />
      <path d="M345 210l4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1z" fill="#FFD0C9" />
      <circle cx="360" cy="60" r="6" fill="#C9B8FF" />
      <circle cx="25" cy="330" r="8" fill="#BDEBB8" />
      <path d="M300 420c0-14 22-14 22 0 10 0 10 14 0 14h-30c-10 0-10-14 8-14z" fill="#FFFFFF" />
      <path d="M30 520c0-14 22-14 22 0 10 0 10 14 0 14H22c-10 0-10-14 8-14z" fill="#FFFFFF" />
      <path d="M60 640l4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1z" fill="#FFE08A" />
    </svg>
  );
}

/** Phone layout: one scrolling chat with the story card inline. */
export function MobileView({ flow, weekly }: { flow: ChatFlow; weekly: Topic | null }) {
  const { state } = flow;
  const threadRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLElement>(null);
  const viewed = viewedVersion(state);
  const exporter = useExport(flow);

  // Jump to the story when it first appears; otherwise follow the newest message.
  const prevStep = useRef(state.step);
  useEffect(() => {
    const thread = threadRef.current;
    if (!thread) return;
    const arrived = state.step === "story" && prevStep.current !== "story";
    prevStep.current = state.step;
    if (arrived && storyRef.current) {
      thread.scrollTop = storyRef.current.offsetTop - 8;
      return;
    }
    thread.scrollTop = thread.scrollHeight;
  }, [state.step, state.loading, state.revisions.length, state.error]);

  // "+" starts over at the top.
  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = 0;
  }, [state.run]);

  const toStory = () => {
    if (threadRef.current && storyRef.current) threadRef.current.scrollTop = storyRef.current.offsetTop - 8;
    storyRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className={styles.app}>
      <Decor />
      <AppHeader actions={<HeaderActions flow={flow} />} />

      <ChatThread
        flow={flow}
        ref={threadRef}
        onJumpToStory={toStory}
        story={
          viewed && (
            <StoryCard
              ref={storyRef}
              story={viewed.story}
              topicLabel={topicTag(state)}
              ageLabel={AGE_LABEL[state.age]}
              version={viewed.version}
              copied={state.copied}
              onExport={flow.openSheet}
              onCopy={flow.copy}
              savedUrl={exporter.savedUrl}
            />
          )
        }
      />

      <Composer
        key={state.run}
        chips={chipsFor(state, weekly)}
        placeholder={placeholderFor(state)}
        disabled={state.loading || state.step === "writing"}
        onSend={flow.send}
        leading={<AgeSelect age={state.age} disabled={!canChangeAge(state)} onChange={flow.setAge} />}
      />

      {state.sheetOpen && (
        <ExportSheet
          googleEnabled={exporter.googleEnabled}
          busy={exporter.busy}
          error={exporter.error}
          onGoogle={exporter.exportGoogle}
          onWord={exporter.exportWord}
          onClose={exporter.close}
        />
      )}
    </div>
  );
}
