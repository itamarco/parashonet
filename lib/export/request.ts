import { z } from "zod";
import { sessionIdField } from "@/lib/api";

/** Body shared by the export routes. Labels are display text for the document's meta line. */
export const ExportBody = z.object({
  versionId: z.uuid(),
  sessionId: sessionIdField,
  topicLabel: z.string().trim().max(80).optional(),
  ageLabel: z.string().trim().max(20).optional(),
});
