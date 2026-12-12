"use client";

import { useCallback, useEffect, useState } from "react";
import { AGE_LABEL, topicTag, viewedVersion } from "@/lib/flow";
import { docxFileName } from "@/lib/export/filename";
import { GENERIC_ERROR, NETWORK_ERROR, postJson } from "./api";
import { GoogleAuthError, googleClientId, loadGoogleIdentity, requestDriveToken } from "./googleAuth";
import { getSessionId } from "./session";
import { trackChat } from "./trackChat";
import type { ChatFlow } from "./useChatFlow";
import { fetchLogged } from "@/lib/clientRequest";
import { logError } from "@/lib/logger";

export const EXPORT_MESSAGES = {
  googleCancelled: "החלון של Google נסגר. אפשר לנסות שוב.",
  googleUnavailable: "לא הצלחתי להתחבר ל-Google כרגע. אפשר להוריד קובץ Word.",
} as const;

export type Busy = "google" | "word" | null;
export type SavedDoc = { versionId: string; url: string };

/** Word download and Google Docs export for the version on screen. */
export function useExport(flow: ChatFlow) {
  const { state } = flow;
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedDoc | null>(null);
  const googleEnabled = googleClientId() !== "";

  // Preload GIS when the sheet opens, so the consent popup opens straight from the click.
  useEffect(() => {
    if (state.sheetOpen && googleEnabled) loadGoogleIdentity().catch((error) => {
      logError("Google Identity script preload failed", { error });
    });
  }, [state.sheetOpen, googleEnabled]);

  const viewed = viewedVersion(state);

  const request = useCallback(() => {
    if (!viewed) return null;
    return {
      versionId: viewed.versionId,
      sessionId: getSessionId(),
      topicLabel: topicTag(state),
      ageLabel: AGE_LABEL[state.age],
    };
  }, [viewed, state]);

  const exportWord = useCallback(async () => {
    const body = request();
    if (!body || busy || !viewed) return;
    setBusy("word");
    setError(null);
    try {
      const res = await fetchLogged("/api/export/docx", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch((error) => {
          logError("Word export returned an invalid error response", { status: res.status, error });
          return null;
        })) as { error?: string } | null;
        setError(data?.error || GENERIC_ERROR);
        trackChat("Export Failed", state, { format: "word", reason: "server" });
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = docxFileName(viewed.story.title);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      trackChat("Story Exported", state, { format: "word", version: viewed.version });
      flow.closeSheet();
    } catch (error) {
      logError("Word export download failed", { error });
      setError(NETWORK_ERROR);
      trackChat("Export Failed", state, { format: "word", reason: "network" });
    } finally {
      setBusy(null);
    }
  }, [request, busy, viewed, flow, state]);

  const exportGoogle = useCallback(async () => {
    const body = request();
    if (!body || busy) return;
    setBusy("google");
    setError(null);
    try {
      // The token stays in this function: sent once to our route, then dropped.
      let accessToken: string;
      try {
        accessToken = await requestDriveToken();
      } catch (err) {
        const reason = err instanceof GoogleAuthError ? err.reason : "failed";
        logError("Google Drive authorization did not complete", { reason });
        setError(reason === "cancelled" ? EXPORT_MESSAGES.googleCancelled : EXPORT_MESSAGES.googleUnavailable);
        trackChat("Export Failed", state, { format: "google", reason: reason === "cancelled" ? "cancelled" : "auth" });
        return;
      }
      const res = await postJson<{ id: string; url: string }>("/api/export/gdoc", { ...body, accessToken });
      if (!res.ok) {
        setError(res.error);
        trackChat("Export Failed", state, { format: "google", reason: "server" });
        return;
      }
      setSaved({ versionId: body.versionId, url: res.data.url });
      trackChat("Story Exported", state, { format: "google", version: viewed?.version ?? null });
      flow.closeSheet();
    } catch (error) {
      logError("Google Docs export failed in the browser", { error });
      setError(GENERIC_ERROR);
      trackChat("Export Failed", state, { format: "google", reason: "network" });
    } finally {
      setBusy(null);
    }
  }, [request, busy, flow, state, viewed]);

  const close = useCallback(() => {
    if (busy) return;
    setError(null);
    flow.closeSheet();
  }, [busy, flow]);

  return {
    busy,
    error,
    googleEnabled,
    /** Link to the Google Doc for the version on screen, if it was saved. */
    savedUrl: saved && viewed && saved.versionId === viewed.versionId ? saved.url : null,
    exportWord: () => void exportWord(),
    exportGoogle: () => void exportGoogle(),
    close,
  };
}

export type Exporter = ReturnType<typeof useExport>;
