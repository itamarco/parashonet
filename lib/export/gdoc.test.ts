import { describe, expect, it, vi } from "vitest";
import { createGoogleDoc, DriveError } from "./gdoc";

const TOKEN = "ya29.secret-token-value";
const DOCX = new Uint8Array([0x50, 0x4b, 3, 4, 9, 9]);

describe("createGoogleDoc", () => {
  it("uploads the docx with a Google Doc conversion and returns the link", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ id: "doc1", webViewLink: "https://docs.google.com/document/d/doc1/edit" }));
    const result = await createGoogleDoc(TOKEN, "המתנה של יעקב", DOCX, fetchImpl);
    expect(result).toEqual({ id: "doc1", url: "https://docs.google.com/document/d/doc1/edit" });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(headers["Content-Type"]).toMatch(/^multipart\/related; boundary=/);
    const body = await (init.body as Blob).text();
    expect(body).toContain('"mimeType":"application/vnd.google-apps.document"');
    expect(body).toContain('"name":"המתנה של יעקב"');
    expect(body).toContain("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(body).not.toContain(TOKEN);
  });

  it("builds the link from the id when Drive leaves out webViewLink", async () => {
    const result = await createGoogleDoc(TOKEN, "x", DOCX, async () => Response.json({ id: "abc" }));
    expect(result.url).toBe("https://docs.google.com/document/d/abc/edit");
  });

  it("throws a DriveError with the status and no token or body in the message", async () => {
    const err = await createGoogleDoc(TOKEN, "x", DOCX, async () =>
      Response.json({ error: { message: `bad token ${TOKEN}` } }, { status: 401 }),
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DriveError);
    expect((err as DriveError).status).toBe(401);
    expect(String(err)).not.toContain(TOKEN);
  });
});
