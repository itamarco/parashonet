import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { SAMPLE_STORY } from "@/lib/llm/mock";
import { buildStoryDocx, docxFileName } from "./docx";

async function unzip(bytes: Uint8Array) {
  const zip = await JSZip.loadAsync(bytes);
  return {
    document: await zip.file("word/document.xml")!.async("string"),
    styles: await zip.file("word/styles.xml")!.async("string"),
  };
}

describe("buildStoryDocx", () => {
  it("produces a zip (.docx) with title, meta line, paragraphs and activities", async () => {
    const bytes = await buildStoryDocx(SAMPLE_STORY, { topicLabel: "פרשת וישלח", ageLabel: "6–8" });
    expect(String.fromCharCode(bytes[0], bytes[1])).toBe("PK");
    const { document } = await unzip(bytes);
    for (const text of [
      SAMPLE_STORY.title,
      "פרשת וישלח · גיל 6–8",
      ...SAMPLE_STORY.paragraphs,
      "בואו נשחק!",
      ...SAMPLE_STORY.activities.flatMap((a) => [`${a.title}: `, a.text]),
    ]) {
      expect(document).toContain(text.replace(/"/g, "&quot;"));
    }
  });

  it("marks every paragraph RTL and every run right-to-left", async () => {
    const { document, styles } = await unzip(await buildStoryDocx(SAMPLE_STORY));
    const paragraphs = document.match(/<w:p>/g) ?? [];
    expect(paragraphs.length).toBeGreaterThan(SAMPLE_STORY.paragraphs.length);
    expect((document.match(/<w:bidi\/>/g) ?? []).length).toBe(paragraphs.length);
    const runs = document.match(/<w:r>/g) ?? [];
    expect((document.match(/<w:rtl\/>/g) ?? []).length).toBe(runs.length);
    // Hebrew is the document language, including for complex script (bidi) text.
    expect(styles).toMatch(/<w:lang w:val="he-IL" w:bidi="he-IL"\/>/);
    // Body paragraphs do not force left/right alignment.
    expect(document).not.toMatch(/w:jc w:val="(left|right|start|end)"/);
  });

  it("omits the meta line when there are no labels", async () => {
    const { document } = await unzip(await buildStoryDocx(SAMPLE_STORY));
    expect(document).not.toContain("גיל ");
  });
});

describe("docxFileName", () => {
  it("keeps Hebrew, removes characters that are not allowed in file names", () => {
    expect(docxFileName("המתנה של יעקב")).toBe("המתנה של יעקב.docx");
    expect(docxFileName('a/b:c*"?<>|')).toBe("abc.docx");
    expect(docxFileName("   ")).toBe("סיפור.docx");
  });
});
