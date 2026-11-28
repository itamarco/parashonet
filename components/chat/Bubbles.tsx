import type { ReactNode } from "react";
import { Mascot } from "@/components/Mascot";
import { LoadingDots, cx } from "@/components/ui";
import styles from "./chat.module.css";

export function BotBubble({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div className={styles.botRow}>
      <Mascot variant="avatar" size={30} />
      <div className={cx(styles.bot, error && styles.botError)} role={error ? "alert" : undefined}>
        {children}
      </div>
    </div>
  );
}

export function UserBubble({ children }: { children: ReactNode }) {
  return (
    <div className={styles.userRow}>
      <div className={styles.user}>{children}</div>
    </div>
  );
}

export function LoadingBubble({ text }: { text: string }) {
  return (
    <div className={styles.botRow}>
      <Mascot variant="avatar" size={30} />
      <div className={cx(styles.bot, styles.loading)}>
        <LoadingDots label={text} />
        <span aria-hidden="true">{text}</span>
      </div>
    </div>
  );
}
