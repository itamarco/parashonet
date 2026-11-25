/** Safe download name, e.g. "המתנה של יעקב.docx". Shared by the server route and the browser. */
export function docxFileName(title: string): string {
  const clean = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
  return `${clean || "סיפור"}.docx`;
}
