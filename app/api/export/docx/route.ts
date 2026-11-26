import { getDb } from "@/db";
import { enforceExportRateLimit, handle, loadOwnedVersion, readBody } from "@/lib/api";
import { buildStoryDocx, DOCX_MIME, docxFileName } from "@/lib/export/docx";
import { ExportBody } from "@/lib/export/request";

export const maxDuration = 60;

/** POST {versionId, sessionId, topicLabel?, ageLabel?} → the story as an RTL .docx download. */
export async function POST(req: Request): Promise<Response> {
  return handle(req, async () => {
    const { versionId, sessionId, topicLabel, ageLabel } = await readBody(req, ExportBody);
    const db = await getDb();
    await enforceExportRateLimit(db, req);
    const version = await loadOwnedVersion(db, versionId, sessionId);
    const bytes = await buildStoryDocx(version.story, { topicLabel, ageLabel });
    const name = docxFileName(version.story.title);
    return new Response(bytes as BodyInit, {
      headers: {
        "Content-Type": DOCX_MIME,
        "Content-Disposition": `attachment; filename="story.docx"; filename*=UTF-8''${encodeURIComponent(name)}`,
        "Cache-Control": "no-store",
      },
    });
  });
}
