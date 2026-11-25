import { z } from "zod";

/**
 * Two layers of schemas:
 * - `*OutputSchema` is what we ask the model for. It has no length limits on arrays
 *   or strings, which provider structured-output modes (e.g. Anthropic) reject.
 * - `IdeasSchema` / `StorySchema` are the strict shapes the app relies on.
 *   `toIdeas` / `toStory` turn model output into them.
 */

export const IDEA_ICONS = ["gift", "moon", "tent", "star", "heart", "candle"] as const;
export const ACTIVITY_KINDS = ["talk", "draw", "game"] as const;

// Model-facing shapes -------------------------------------------------------

const IdeaOutput = z.object({
  title: z.string().describe("כותרת קצרה, 2–5 מילים"),
  description: z.string().describe("משפט אחד שמתאר את הרעיון"),
  icon: z.enum(IDEA_ICONS).describe("אייקון שמתאים לרעיון"),
});

const ActivityOutput = z.object({
  kind: z.enum(ACTIVITY_KINDS).describe("talk = שיחה, draw = יצירה, game = משחק"),
  title: z.string().describe("כותרת הפעילות"),
  text: z.string().describe("הוראות בשפה פשוטה, 1–2 משפטים"),
});

export const IdeasOutputSchema = z.object({
  ideas: z.array(IdeaOutput).describe("בדיוק שלושה רעיונות שונים"),
});

export const StoryOutputSchema = z.object({
  title: z.string().describe("שם הסיפור"),
  paragraphs: z.array(z.string()).describe("פסקאות הסיפור, 3–6 פסקאות קצרות"),
  activities: z.array(ActivityOutput).describe("בדיוק שלוש פעילויות: talk, draw, game"),
});

export type IdeasOutput = z.infer<typeof IdeasOutputSchema>;
export type StoryOutput = z.infer<typeof StoryOutputSchema>;

// App-facing shapes ---------------------------------------------------------

const text = z.string().trim().min(1);

/** Most paragraphs a story may have. */
export const MAX_PARAGRAPHS = 10;

export const IdeaSchema = z.object({
  title: text,
  description: text,
  icon: z.enum(IDEA_ICONS),
});

export const ActivitySchema = z.object({
  kind: z.enum(ACTIVITY_KINDS),
  title: text,
  text: text,
});

export const IdeasSchema = z.object({
  ideas: z.array(IdeaSchema).length(3),
});

export const StorySchema = z.object({
  title: text,
  paragraphs: z.array(text).min(1).max(MAX_PARAGRAPHS),
  activities: z.array(ActivitySchema).length(3),
});

export type Idea = z.infer<typeof IdeaSchema>;
export type Activity = z.infer<typeof ActivitySchema>;
export type Ideas = z.infer<typeof IdeasSchema>;
export type Story = z.infer<typeof StorySchema>;

/** Keeps the first three ideas; throws if fewer than three are valid. */
export function toIdeas(raw: IdeasOutput): Ideas {
  return IdeasSchema.parse({ ideas: raw.ideas.slice(0, 3) });
}

/** Drops empty paragraphs and keeps the first three activities; throws if incomplete. */
export function toStory(raw: StoryOutput): Story {
  return StorySchema.parse({
    ...raw,
    paragraphs: raw.paragraphs.filter((p) => p.trim().length > 0),
    activities: raw.activities.slice(0, 3),
  });
}
