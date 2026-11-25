import { DOCX_MIME } from "./docx";

const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink";
const GOOGLE_DOC_MIME = "application/vnd.google-apps.document";

export class DriveError extends Error {
  constructor(readonly status: number) {
    // The message never includes the token or the response body.
    super(`Drive upload failed with HTTP ${status}`);
  }
}

/**
 * Uploads a .docx to the user's Drive and has Drive convert it to a Google Doc
 * (the RTL paragraphs carry over). Needs a token with the drive.file scope. The
 * token is only sent in the Authorization header and is not kept anywhere.
 */
export async function createGoogleDoc(
  accessToken: string,
  name: string,
  docx: Uint8Array,
  fetchImpl: typeof fetch = fetch,
): Promise<{ id: string; url: string }> {
  const boundary = `parashonet-${crypto.randomUUID()}`;
  const metadata = JSON.stringify({ name, mimeType: GOOGLE_DOC_MIME });
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
    `--${boundary}\r\nContent-Type: ${DOCX_MIME}\r\n\r\n`,
    docx as BlobPart,
    `\r\n--${boundary}--`,
  ]);

  const res = await fetchImpl(UPLOAD_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) throw new DriveError(res.status);

  const data = (await res.json()) as { id?: string; webViewLink?: string };
  if (!data.id) throw new DriveError(502);
  return { id: data.id, url: data.webViewLink ?? `https://docs.google.com/document/d/${data.id}/edit` };
}
