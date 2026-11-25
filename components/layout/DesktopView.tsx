"use client";

import { useEffect, useRef } from "react";
import { AgeSelect } from "@/components/chat/AgeSelect";
import { ChatThread } from "@/components/chat/ChatThread";
import { Composer } from "@/components/chat/Composer";
import { ExportSheet } from "@/components/chat/ExportSheet";
import { HeaderActions } from "@/components/chat/HeaderActions";
import type { ChatFlow } from "@/components/chat/useChatFlow";
import { useExport } from "@/components/chat/useExport";
import { Mascot } from "@/components/Mascot";
import { SavedBanner } from "@/components/story/SavedBanner";
import { StoryDocument, StoryPlaceholder } from "@/components/story/StoryDocument";
import { StoryToolbar } from "@/components/story/StoryToolbar";
import { LoadingDots } from "@/components/ui";
import { AGE_LABEL, canChangeAge, chipsFor, loadingTextFor, placeholderFor, topicTag, versionCounter, viewedVersion } from "@/lib/flow";
import type { Topic } from "@/lib/topics";

function Decor() {
  return (
    <svg className="desk__decor" viewBox="0 0 1440 1400" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d="M70 200l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#FFE08A" />
      <path d="M1380 340l5 11 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2z" fill="#FFD0C9" />
      <circle cx="1350" cy="160" r="9" fill="#C9B8FF" />
      <circle cx="50" cy="720" r="11" fill="#BDEBB8" />
      <path d="M1300 860c0-20 32-20 32 0 14 0 14 20 0 20h-44c-14 0-14-20 12-20z" fill="#FFFFFF" />
      <path d="M90 1000c0-20 32-20 32 0 14 0 14 20 0 20H78c-14 0-14-20 12-20z" fill="#FFFFFF" />
      <path d="M1390 1080l5 11 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2z" fill="#FFE08A" />
    </svg>
  );
}

/**
 * Desktop split view: chat panel on the right (up to 440px), story document on the
 * left with a toolbar and version history. Wraps to one column (chat first) when narrow.
 */
export function DesktopView({ flow, weekly }: { flow: ChatFlow; weekly: Topic | null }) {
  const { state } = flow;
  const threadRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLElement>(null);
  const viewed = viewedVersion(state);
  const latest = state.versions.length - 1;
  const exporter = useExport(flow);

  // Keep the newest message in view inside the chat panel.
  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [state.step, state.loading, state.revisions.length, state.error]);

  const toStory = () => {
    flow.showVersion(latest);
    docRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    docRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="desk">
      <Decor />
      <header className="app-header desk__header">
        <div className="desk__header-inner">
          <Mascot size={56} wiggle />
          <div className="app-header__titles desk__titles">
            <h1 className="app-header__title">מעשה בפרשה</h1>
            <span className="app-header__subtitle">סיפורים קטנים לשבת</span>
          </div>
          <HeaderActions flow={flow} wide />
        </div>
      </header>

      <main className="desk__main">
        <section className="desk__chat" aria-label="שיחה">
          <div className="desk__chat-title">מדברים עם ספרון</div>
          <ChatThread flow={flow} ref={threadRef} className="desk__thread" onJumpToStory={toStory} />
          <Composer
            key={state.run}
            className="desk__composer"
            chips={chipsFor(state, weekly)}
            placeholder={placeholderFor(state)}
            disabled={state.loading || state.step === "writing"}
            onSend={flow.send}
            leading={<AgeSelect age={state.age} disabled={!canChangeAge(state)} onChange={flow.setAge} />}
          />
        </section>

        <section className="desk__story" aria-label="הסיפור">
          {viewed ? (
            <>
              <StoryToolbar
                topicLabel={topicTag(state)}
                ageLabel={AGE_LABEL[state.age]}
                counter={versionCounter(state)}
                canGoBack={state.viewIndex > 0}
                canGoForward={state.viewIndex < latest}
                copied={state.copied}
                onPrevious={() => flow.showVersion(state.viewIndex - 1)}
                onNext={() => flow.showVersion(state.viewIndex + 1)}
                onCopy={flow.copy}
                onExport={flow.openSheet}
              />
              {exporter.savedUrl && <SavedBanner url={exporter.savedUrl} />}
              <StoryDocument story={viewed.story} ref={docRef} />
            </>
          ) : (
            <StoryPlaceholder>
              {state.step === "writing" ? (
                <p className="story-doc__hint">
                  <LoadingDots label={loadingTextFor(state)} /> {loadingTextFor(state)}
                </p>
              ) : (
                <p className="story-doc__hint">הסיפור יופיע כאן. בחרו פרשה, חג או נושא בשיחה עם ספרון.</p>
              )}
            </StoryPlaceholder>
          )}
        </section>
      </main>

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
