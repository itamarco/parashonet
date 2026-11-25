"use client";

import type { ReactNode, Ref } from "react";
import { Button } from "@/components/ui";
import { loadingTextFor } from "@/lib/flow";
import { BotBubble, LoadingBubble, UserBubble } from "./Bubbles";
import { IdeaCard } from "./IdeaCard";
import type { ChatFlow } from "./useChatFlow";
import styles from "./chat.module.css";

export type ChatThreadProps = {
  flow: ChatFlow;
  /** Rendered after the chosen idea (mobile puts the story card here). */
  story?: ReactNode;
  /** "לסיפור המעודכן" */
  onJumpToStory: () => void;
  className?: string;
  ref?: Ref<HTMLDivElement>;
};

/** The conversation: greeting, topic, idea cards, chosen idea, change requests and loading. */
export function ChatThread({ flow, story, onJumpToStory, className, ref }: ChatThreadProps) {
  const { state } = flow;
  const showIdeas = state.step !== "topic" && !(state.step === "ideas" && state.loading) && state.ideas.length > 0;
  const showChoice = state.step === "writing" || state.step === "story";

  return (
    <div className={className ?? styles.thread} ref={ref} aria-live="polite" data-testid="thread">
      <BotBubble>
        <div className={styles.botTitle}>שבת שלום! אני ספרון</div>
        <div>לאיזו פרשה / חג או נושא הסיפור מיועד?</div>
      </BotBubble>

      {state.topicText && state.step !== "topic" && <UserBubble>{state.topicText}</UserBubble>}

      {state.step === "topic" && state.error && <BotBubble error>{state.error}</BotBubble>}

      {showIdeas && (
        <div className={styles.group}>
          <BotBubble>יש לי שלושה רעיונות! בחרו אחד, או כתבו רעיון משלכם למטה:</BotBubble>
          {state.ideas.map((idea, i) => {
            const chosen = showChoice && state.choice === idea.title;
            return (
              <IdeaCard
                key={idea.title}
                idea={idea}
                index={i}
                chosen={chosen}
                faded={showChoice && !chosen}
                disabled={state.step !== "ideas" || state.loading}
                onPick={() => flow.pickIdea(idea.title)}
              />
            );
          })}
        </div>
      )}

      {state.step === "ideas" && state.error && <BotBubble error>{state.error}</BotBubble>}

      {showChoice && <UserBubble>{state.choice}</UserBubble>}

      {state.step === "story" && state.current && (
        <>
          {story}
          <BotBubble>רוצים לשנות משהו? אפשר לקצר, להתאים לגיל אחר או להוסיף דמות.</BotBubble>
        </>
      )}

      {state.revisions.map((r) => (
        <div key={r.id} className={styles.group}>
          <UserBubble>{r.text}</UserBubble>
          {r.status === "done" && (
            <BotBubble>
              <span>{r.reply}</span>
              <Button className={styles.jump} onClick={onJumpToStory}>
                לסיפור המעודכן
              </Button>
            </BotBubble>
          )}
          {r.status === "error" && <BotBubble error>{r.reply}</BotBubble>}
        </div>
      ))}

      {state.loading && <LoadingBubble text={loadingTextFor(state)} />}
    </div>
  );
}
