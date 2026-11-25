import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun, type IRunOptions } from "docx";
import type { Story } from "@/lib/llm/schemas";

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type StoryDocxMeta = {
  /** e.g. "פרשת וישלח" */
  topicLabel?: string;
  /** e.g. "6–8" */
  ageLabel?: string;
};

const FONT = "Arial"; // Ships with Word and Google Docs and covers Hebrew.
const INK = "2B2160";
const TITLE = "C23A28";

/** Hebrew run: right-to-left, with complex-script size/bold so Word applies them to Hebrew. */
function run(text: string, options: Omit<IRunOptions, "text"> = {}): TextRun {
  return new TextRun({
    text,
    rightToLeft: true,
    font: { ascii: FONT, hAnsi: FONT, cs: FONT },
    color: INK,
    ...options,
    ...(options.bold ? { boldComplexScript: true } : {}),
    ...(options.size ? { sizeComplexScript: options.size } : {}),
  });
}

/**
 * Right-to-left paragraph (w:bidi). Body text sets no alignment: a bidi paragraph
 * starts on the right by default, and "start"/"left" values are read differently
 * by different Word versions.
 */
function para(children: TextRun[], options: { spacingAfter?: number; heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel]; center?: boolean } = {}): Paragraph {
  return new Paragraph({
    bidirectional: true,
    alignment: options.center ? AlignmentType.CENTER : undefined,
    heading: options.heading,
    spacing: { after: options.spacingAfter ?? 200, line: 360 },
    children,
  });
}

/** Builds the story as an RTL Hebrew .docx: title, meta line, paragraphs, then "בואו נשחק!" activities. */
export function buildStoryDocument(story: Story, meta: StoryDocxMeta = {}): Document {
  const metaLine = [meta.topicLabel, meta.ageLabel ? `גיל ${meta.ageLabel}` : ""].filter(Boolean).join(" · ");

  const children: Paragraph[] = [
    para([run(story.title, { bold: true, size: 44, color: TITLE })], { heading: HeadingLevel.TITLE, center: true }),
  ];
  if (metaLine) children.push(para([run(metaLine, { size: 22 })], { center: true, spacingAfter: 360 }));
  for (const p of story.paragraphs) children.push(para([run(p, { size: 28 })]));

  children.push(para([run("בואו נשחק!", { bold: true, size: 32 })], { heading: HeadingLevel.HEADING_1, spacingAfter: 160 }));
  for (const a of story.activities) {
    children.push(para([run(`${a.title}: `, { bold: true, size: 26 }), run(a.text, { size: 26 })], { spacingAfter: 160 }));
  }
  children.push(para([run("נוצר באפליקציית מעשה בפרשה", { size: 18, color: "6A6190" })], { center: true }));

  return new Document({
    creator: "מעשה בפרשה",
    title: story.title,
    styles: {
      default: {
        document: {
          run: { font: { ascii: FONT, hAnsi: FONT, cs: FONT }, language: { value: "he-IL", bidirectional: "he-IL" }, rightToLeft: true },
        },
      },
    },
    sections: [{ children }],
  });
}

/** The .docx file bytes. */
export async function buildStoryDocx(story: Story, meta: StoryDocxMeta = {}): Promise<Uint8Array> {
  const buffer = await Packer.toBuffer(buildStoryDocument(story, meta));
  return new Uint8Array(buffer);
}

export { docxFileName } from "./filename";
