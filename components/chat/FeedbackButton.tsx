"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui";
import { postJson } from "./api";
import { getSessionId } from "./session";
import { track } from "@/lib/analytics";
import styles from "./feedback.module.css";

function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sending = useRef(false);
  const titleId = useId();
  const textId = useId();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function close() {
    if (sending.current) return;
    // End native modality before returning focus to the header button.
    dialog.current?.close();
    onClose();
  }

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || !message.trim()) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    const result = await postJson("/api/feedback", { message: message.trim(), sessionId: getSessionId() });
    sending.current = false;
    setBusy(false);
    if (result.ok) {
      setSent(true);
      track("Feedback Sent", { chat_session: getSessionId() });
    }
    else setError(result.error);
  }

  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-modal="true"
      dir="rtl"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = event.currentTarget.querySelectorAll<HTMLElement>("textarea:not(:disabled), button:not(:disabled)");
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (!first) { event.preventDefault(); return; }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget || sending.current) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
      }}
    >
      <h2 id={titleId} className={styles.title}>אשמח לשמוע מכם</h2>
      {sent ? (
        <div className={styles.form}>
          <p role="status">תודה! הפידבק נשלח בהצלחה.</p>
          <Button variant="accent" onClick={close} autoFocus>סגירה</Button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} aria-busy={busy}>
          <label htmlFor={textId}>מה תרצו לשתף?</label>
          <textarea
            id={textId}
            className={styles.textarea}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="רעיון לשיפור, תקלה או כל דבר אחר…"
            rows={5}
            maxLength={5000}
            required
            disabled={busy}
            autoFocus
          />
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.controls}>
            <Button type="submit" variant="accent" disabled={busy || !message.trim()}>
              {busy ? "שולח…" : "שליחת פידבק"}
            </Button>
            <Button onClick={close} disabled={busy}>ביטול</Button>
          </div>
        </form>
      )}
    </dialog>,
    document.body,
  );
}

export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <Button ref={trigger} className={styles.trigger} aria-haspopup="dialog" onClick={() => setOpen(true)}>פידבק</Button>
      {open && <FeedbackDialog onClose={close} />}
    </>
  );
}
