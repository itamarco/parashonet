import { z } from "zod";
import { getDb } from "@/db";
import { ApiError, enforceExportRateLimit, handle, loadOwnedVersion, MESSAGES, readBody } from "@/lib/api";
import { buildStoryDocx } from "@/lib/export/docx";
import { createGoogleDoc, DriveError } from "@/lib/export/gdoc";
import { ExportBody } from "@/lib/export/request";

export const maxDuration = 60;

const Body = ExportBody.extend({
  /** Short-lived Google token from the browser (GIS, drive.file scope). Used once, never stored or logged. */
  accessToken: z.string().min(10).max(4096),
});

/** POST {versionId, sessionId, accessToken, ...} → {id, url} of a new Google Doc in the user's Drive. */
export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    const { versionId, sessionId, accessToken, topicLabel, ageLabel } = await readBody(req, Body);
    const db = await getDb();
    await enforceExportRateLimit(db, req);
    const version = await loadOwnedVersion(db, versionId, sessionId);
    const docx = await buildStoryDocx(version.story, { topicLabel, ageLabel });

    try {
      const doc = await createGoogleDoc(accessToken, version.story.title, docx);
      return Response.json(doc, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      // Keep the short-lived OAuth token and provider response out of diagnostics.
      const status = err instanceof DriveError ? err.status : 0;
      const diagnostic = {
        message: `Google Docs export failed (${status ? `HTTP ${status}` : "network or invalid response"})`,
        providerStatus: status || undefined,
        cause: err instanceof DriveError ? err : new Error("Google Drive network request or response parsing failed"),
      };
      if (status === 401 || status === 403) throw new ApiError(401, MESSAGES.googleAuth, {}, diagnostic);
      throw new ApiError(502, MESSAGES.googleFailed, {}, diagnostic);
    }
  });
}
