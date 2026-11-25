"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import type { PROMPT_FIELDS, PromptKey, PromptTemplates } from "@/lib/llm/prompts";
import styles from "./admin.module.css";

const KEYS: PromptKey[] = ["system", "ideas", "story", "revise", "ageChange"];

type Data = { prompts: PromptTemplates; defaults: PromptTemplates; fields: typeof PROMPT_FIELDS };
type State = { kind: "loading" } | { kind: "login"; error?: string } | { kind: "ready"; data: Data };

async function errorText(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? `Request failed (${res.status}).`;
}

/** Loads the prompts; a 401 means the login form is shown. */
async function fetchState(): Promise<State> {
  const res = await fetch("/api/admin/prompts", { cache: "no-store" });
  if (res.ok) return { kind: "ready", data: (await res.json()) as Data };
  if (res.status === 401) return { kind: "login" };
  return { kind: "login", error: await errorText(res) };
}

export function AdminPanel() {
  const [state, setState] = useState<State>({ kind: "loading" });

  async function load() {
    setState(await fetchState());
  }

  useEffect(() => {
    void fetchState().then(setState);
  }, []);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setState({ kind: "login" });
  }

  return (
    <main className={styles.page} dir="ltr">
      <header className={styles.header}>
        <h1>Prompt admin</h1>
        {state.kind === "ready" && <Button onClick={logout}>Log out</Button>}
      </header>
      {state.kind === "loading" && <p>Loading…</p>}
      {/* key remounts the form so a new error (e.g. a 500 right after login) is shown, not swallowed. */}
      {state.kind === "login" && <LoginForm key={state.error ?? ""} error={state.error} onLoggedIn={load} />}
      {state.kind === "ready" && (
        <PromptEditor data={state.data} onSaved={(data) => setState({ kind: "ready", data })} onLoggedOut={() => setState({ kind: "login" })} />
      )}
    </main>
  );
}

function LoginForm({ error, onLoggedIn }: { error?: string; onLoggedIn: () => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(error);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setBusy(false);
    if (res.ok) await onLoggedIn();
    else setMessage(await errorText(res));
  }

  return (
    <form className={styles.login} onSubmit={submit}>
      <label htmlFor="admin-password">Password</label>
      <input
        id="admin-password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoFocus
      />
      <Button type="submit" variant="accent" disabled={busy || !password}>
        Log in
      </Button>
      {message && <p role="alert" className={styles.error}>{message}</p>}
    </form>
  );
}

function PromptEditor({
  data,
  onSaved,
  onLoggedOut,
}: {
  data: Data;
  onSaved: (data: Data) => void;
  onLoggedOut: () => void;
}) {
  const [draft, setDraft] = useState<PromptTemplates>(data.prompts);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = KEYS.some((k) => draft[k] !== data.prompts[k]);

  async function save() {
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/admin/prompts", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(draft),
    });
    setBusy(false);
    if (res.status === 401) return onLoggedOut();
    if (!res.ok) return setStatus({ ok: false, text: await errorText(res) });
    const saved = (await res.json()) as Data;
    setDraft(saved.prompts);
    onSaved(saved);
    setStatus({ ok: true, text: "Saved. New LLM calls use these prompts now." });
  }

  return (
    <>
      <p className={styles.note}>
        Changes apply to new LLM calls only. Ideas and stories already in the cache are served as they are.
      </p>
      {KEYS.map((key) => {
        const field = data.fields[key];
        const isDefault = draft[key].trim() === data.defaults[key].trim();
        return (
          <section key={key} className={styles.field}>
            <div className={styles.fieldHeader}>
              <label htmlFor={`prompt-${key}`}>
                <strong>{field.label}</strong> {isDefault ? <em>(default)</em> : <em>(custom)</em>}
              </label>
              <Button
                disabled={isDefault}
                onClick={() => setDraft({ ...draft, [key]: data.defaults[key] })}
              >
                Reset to default
              </Button>
            </div>
            <p className={styles.hint}>{field.description}</p>
            {field.placeholders.length > 0 && (
              <ul className={styles.placeholders}>
                {field.placeholders.map((p) => (
                  <li key={p.name}>
                    <code>{`{{${p.name}}}`}</code>
                    {p.required && <strong> required</strong>} — {p.description}
                  </li>
                ))}
              </ul>
            )}
            <textarea
              id={`prompt-${key}`}
              dir="auto"
              rows={key === "system" ? 12 : key === "ageChange" ? 2 : 10}
              value={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            />
          </section>
        );
      })}
      <div className={styles.actions}>
        <Button variant="accent" size="lg" onClick={save} disabled={busy || !dirty}>
          {busy ? "Saving…" : "Save"}
        </Button>
        {status && (
          <p role="status" className={status.ok ? styles.ok : styles.error}>
            {status.text}
          </p>
        )}
      </div>
    </>
  );
}
