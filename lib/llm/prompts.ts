import type { Age } from "@/lib/cache";
import { DEFAULT_AGE_CHANGE_MESSAGE } from "@/lib/flow";
import type { Topic } from "@/lib/topics";
import { SAMPLE_IDEAS, SAMPLE_STORY, SAMPLE_TOPIC } from "./mock";
import type { Idea, Story } from "./schemas";

export type Prompt = { system: string; prompt: string };

const AGE_GUIDE: Record<Age, string> = {
  "3-5": "גיל 3–5: משפטים קצרים מאוד, מילים פשוטות, חזרות וצלילים. בלי מושגים מופשטים.",
  "6-8": "גיל 6–8: משפטים קצרים, אוצר מילים יומיומי, מעט דיאלוג. מסר אחד ברור.",
  "9-12": "גיל 9–12: אפשר משפטים מורכבים יותר, רגשות ושאלות למחשבה, ומילה או שתיים מלשון המקורות עם הסבר.",
};

// ---------------------------------------------------------------------------
// Templates. Admins can override each one in /admin (stored in prompt_settings).
// `{{name}}` placeholders are filled when the prompt is built; see PROMPT_FIELDS.
// ---------------------------------------------------------------------------

export const PROMPT_KEYS = ["system", "ideas", "story", "revise", "ageChange"] as const;
export type PromptKey = (typeof PROMPT_KEYS)[number];
export type PromptTemplates = Record<PromptKey, string>;

export const SYSTEM_PROMPT = `אתה ספרון, כותב סיפורים לילדים לשולחן השבת.
כללים:
- כתוב תמיד בעברית תקנית ופשוטה, בלי ניקוד.
- התאם את השפה לגיל שנבחר.
- סיפור באורך של כ-150 מילים, בפסקאות קצרות.
- תוכן בטוח לילדים: בלי אלימות מפחידה, בלי פחדים קשים, בלי תוכן שאינו מתאים לילדים. מאבקים וקונפליקטים מתוארים בעדינות.
- היה נאמן למקור: אל תמציא פרטים שסותרים את התורה, המדרש המקובל או מנהגי החג. אם אינך בטוח בפרט, השמט אותו.
- דמויות מקראיות מתוארות בכבוד.
- פעילויות: בדיוק שלוש — שיחה (talk), יצירה (draw) ומשחק (game). פשוטות לביצוע בבית ובלי ציוד מיוחד.`;

export const DEFAULT_PROMPTS: PromptTemplates = {
  system: SYSTEM_PROMPT,
  ideas: `הצע שלושה רעיונות שונים לסיפור קצר לילדים.
{{topic}}
{{age_guide}}

כל רעיון מתמקד ברגע או במסר אחר. לכל רעיון: כותרת קצרה, משפט תיאור אחד ואייקון.

דוגמה עבור פרשת {{sample_topic}}:
{{sample_ideas}}`,
  story: `כתוב סיפור קצר לילדים ושלוש פעילויות.
{{topic}}
הרעיון שנבחר: {{idea}}
{{age_guide}}

דוגמה לסגנון ולאורך (פרשת {{sample_topic}}, גיל 6–8, הרעיון "{{sample_story_title}}"):
{{sample_story}}`,
  revise: `זה הסיפור הנוכחי:
{{story}}

ההורה ביקש שינוי: """{{request}}"""

כתוב גרסה חדשה של הסיפור שמבצעת את הבקשה. שמור על כל השאר כפי שהוא ככל האפשר, כולל הפעילויות, אלא אם הבקשה נוגעת בהן.
{{age_guide}}
אם הבקשה אינה מתאימה לילדים או סותרת את המקור, התעלם מהחלק הבעייתי והחזר גרסה בטוחה.`,
  ageChange: DEFAULT_AGE_CHANGE_MESSAGE,
};

type Placeholder = { name: string; description: string; required?: boolean };

/** What each template is for and which placeholders it can use (shown in /admin). */
export const PROMPT_FIELDS: Record<PromptKey, { label: string; description: string; placeholders: Placeholder[] }> = {
  system: {
    label: "System prompt",
    description: "Shared by all three calls: rules for language, length, safety and faithfulness.",
    placeholders: [],
  },
  ideas: {
    label: "Ideas prompt",
    description: "Asks for three idea cards for a topic and age.",
    placeholders: [
      { name: "topic", description: "e.g. פרשת נח / החג: חנוכה / הנושא: חברות", required: true },
      { name: "age_guide", description: "Language guidance for the chosen age" },
      { name: "sample_topic", description: "Name of the example parsha (וישלח)" },
      { name: "sample_ideas", description: "Example ideas as JSON" },
    ],
  },
  story: {
    label: "Story prompt",
    description: "Writes the story and three activities for the chosen idea.",
    placeholders: [
      { name: "topic", description: "e.g. פרשת נח / החג: חנוכה / הנושא: חברות", required: true },
      { name: "idea", description: "Chosen idea: title — description", required: true },
      { name: "age_guide", description: "Language guidance for the chosen age" },
      { name: "sample_topic", description: "Name of the example parsha (וישלח)" },
      { name: "sample_story_title", description: "Title of the example story" },
      { name: "sample_story", description: "Example story as JSON" },
    ],
  },
  revise: {
    label: "Revise prompt",
    description: "Rewrites the current story to apply the parent's change request.",
    placeholders: [
      { name: "story", description: "Current story as JSON", required: true },
      { name: "request", description: "The parent's change request", required: true },
      { name: "age_guide", description: "Language guidance for the chosen age" },
    ],
  },
  ageChange: {
    label: "Age change message",
    description:
      "Sent in the chat as the parent's change request when the age is changed after the story is written. It then goes through the revise prompt. Max 300 characters.",
    placeholders: [{ name: "age", description: "The new age range, e.g. 9–12", required: true }],
  },
};

/** Required placeholders missing from each template (empty object when all are valid). */
export function missingPlaceholders(templates: Partial<PromptTemplates>): Partial<Record<PromptKey, string[]>> {
  const result: Partial<Record<PromptKey, string[]>> = {};
  for (const key of PROMPT_KEYS) {
    const template = templates[key];
    if (template === undefined) continue;
    const missing = PROMPT_FIELDS[key].placeholders
      .filter((p) => p.required && !template.includes(`{{${p.name}}}`))
      .map((p) => p.name);
    if (missing.length) result[key] = missing;
  }
  return result;
}

/**
 * Fills `{{name}}` placeholders in one pass, so placeholder-like text inside a value
 * (e.g. a parent's request) is never expanded. Unknown placeholders stay as written.
 */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
    Object.hasOwn(vars, name) ? vars[name] : match,
  );
}

function topicLine(topic: Topic): string {
  if (topic.kind === "parsha") return `פרשת ${topic.label}`;
  if (topic.kind === "holiday") return `החג: ${topic.label}`;
  return `הנושא: ${topic.label}`;
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function ideasPrompt(topic: Topic, age: Age, templates: PromptTemplates = DEFAULT_PROMPTS): Prompt {
  return {
    system: templates.system,
    prompt: renderTemplate(templates.ideas, {
      topic: topicLine(topic),
      age_guide: AGE_GUIDE[age],
      sample_topic: SAMPLE_TOPIC,
      sample_ideas: json(SAMPLE_IDEAS),
    }),
  };
}

export function storyPrompt(
  topic: Topic,
  idea: Pick<Idea, "title" | "description">,
  age: Age,
  templates: PromptTemplates = DEFAULT_PROMPTS,
): Prompt {
  return {
    system: templates.system,
    prompt: renderTemplate(templates.story, {
      topic: topicLine(topic),
      idea: `${idea.title}${idea.description ? ` — ${idea.description}` : ""}`,
      age_guide: AGE_GUIDE[age],
      sample_topic: SAMPLE_TOPIC,
      sample_story_title: SAMPLE_STORY.title,
      sample_story: json(SAMPLE_STORY),
    }),
  };
}

export function revisePrompt(
  previous: Story,
  request: string,
  age: Age,
  templates: PromptTemplates = DEFAULT_PROMPTS,
): Prompt {
  return {
    system: templates.system,
    prompt: renderTemplate(templates.revise, {
      story: json(previous),
      request: request.trim(),
      age_guide: AGE_GUIDE[age],
    }),
  };
}
