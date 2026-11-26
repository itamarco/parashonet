import { MAX_PARAGRAPHS, StorySchema, type Ideas, type Story } from "./schemas";

/**
 * Deterministic וישלח sample from docs/mockup.html. Used when LLM_MOCK=1 and as
 * the few-shot example in the prompts.
 */

export const SAMPLE_TOPIC = "וישלח";

export const SAMPLE_IDEAS: Ideas = {
  ideas: [
    { title: "המתנה של יעקב", description: "יעקב שולח מתנות לעשו כדי לעשות שלום בין אחים.", icon: "gift" },
    { title: "המאבק בלילה", description: "יעקב נאבק עד הבוקר ומקבל שם חדש — ישראל.", icon: "moon" },
    { title: "הדרך הביתה", description: "המסע הארוך של המשפחה עם כל העדרים.", icon: "tent" },
  ],
};

export const SAMPLE_STORY: Story = {
  title: "המתנה של יעקב",
  paragraphs: [
    "לפני הרבה הרבה שנים, יעקב הלך בדרך ארוכה עם כל המשפחה שלו: הילדים, הכבשים, העיזים והגמלים. הוא חזר הביתה, לארץ שבה גדל.",
    "אבל בלב של יעקב היה פרפר קטן של דאגה. ״אחי עשו כעס עליי פעם מאוד,״ חשב. ״מה יקרה כשניפגש?״",
    "יעקב לא ברח וגם לא התחבא. הוא עשה שלושה דברים: התפלל לה׳, הכין תכנית, ושלח לעשו מתנות — עדר אחרי עדר של בעלי חיים.",
    "בבוקר עשו הגיע. יעקב השתחווה שבע פעמים. ועשו? עשו רץ לקראתו, חיבק אותו ונישק אותו, ושני האחים בכו מרוב התרגשות.",
    "״יש לי הרבה, אחי,״ אמר עשו, ״אתה לא צריך לתת לי מתנות.״ אבל יעקב ביקש: ״קח בבקשה, זו מתנה מהלב.״ ומאז ידעו שניהם: גם אחרי ריב, אפשר לחזור ולהיות אחים.",
  ],
  activities: [
    { title: "מי בעדר?", text: "אחד משמיע קול של חיה מהעדרים של יעקב, וכולם מנחשים איזו חיה זו." },
    { title: "המתנה הנעלמת", text: "מחביאים חפץ קטן בחדר כמו מתנה לעשו. מי שמחפש שומע ״חם״ או ״קר״ עד שמוצא." },
    { title: "יעקב אומר", text: "כמו ״שמעון אומר״: ״יעקב אומר — תשתחוו!״, ״יעקב אומר — תתחבקו!״. מי שזז בלי ״יעקב אומר״ מחכה סיבוב." },
  ],
};

export const SAMPLE_SHORT_PARAGRAPHS: string[] = [
  "יעקב חזר הביתה עם כל המשפחה והעדרים, ובלב שלו הייתה דאגה: ״אחי עשו כעס עליי. מה יקרה כשניפגש?״",
  "יעקב התפלל, הכין תכנית ושלח לעשו מתנות. ובבוקר — עשו רץ לקראתו וחיבק אותו, ושני האחים בכו מרוב שמחה. גם אחרי ריב, אפשר לחזור ולהיות אחים.",
];

export function mockIdeas(): Ideas {
  return structuredClone(SAMPLE_IDEAS);
}

export function mockStory(): Story {
  return structuredClone(SAMPLE_STORY);
}

const NOTE_PREFIX = "(עודכן לפי הבקשה: ";

/**
 * Mock revision: a request containing "קצר" returns the short version; anything
 * else returns the previous story with one closing note naming the latest request,
 * so each version is visibly different. The note replaces an earlier note, and the
 * body is trimmed so the story stays within MAX_PARAGRAPHS.
 */
export function mockRevise(previous: Story, request: string): Story {
  const next = structuredClone(previous);
  if (request.includes("קצר")) {
    next.paragraphs = [...SAMPLE_SHORT_PARAGRAPHS];
  } else {
    const body = next.paragraphs.filter((p) => !p.startsWith(NOTE_PREFIX)).slice(0, MAX_PARAGRAPHS - 1);
    next.paragraphs = [...body, `${NOTE_PREFIX}${request.trim()})`];
  }
  return StorySchema.parse(next);
}
