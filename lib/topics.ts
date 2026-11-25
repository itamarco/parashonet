import { getSedra, HDate, Locale, parshiot } from "@hebcal/core";

/**
 * Topic normalisation: maps what a parent types ("וישלח", "פרשת וַיִּשְׁלַח",
 * "פרשת השבוע", "חנוכה") to a canonical cache key based on hebcal names.
 */

export type TopicKind = "parsha" | "holiday" | "free";

export type Topic = {
  kind: TopicKind;
  /** Canonical key, e.g. "parsha:Vayishlach", "holiday:Chanukah", "free:דינוזאורים". */
  key: string;
  /** Hebrew display name without niqqud, e.g. "וישלח". For free text, the trimmed input. */
  label: string;
};

export type TopicOptions = {
  /** Reference date for "פרשת השבוע". Defaults to now. */
  date?: Date;
  /** Israel or diaspora reading schedule. Defaults to Israel. */
  il?: boolean;
  /** IANA time zone that decides which calendar day `date` falls on. Defaults to Asia/Jerusalem. */
  timeZone?: string;
};

/**
 * The calendar day of `date` in `timeZone`, as an HDate. Independent of the
 * runtime's own time zone (Vercel runs in UTC).
 */
function hdateIn(date: Date, timeZone: string): HDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  // HDate reads the local calendar fields of a Date, so build one from those fields.
  return new HDate(new Date(get("year"), get("month") - 1, get("day"), 12));
}

const HE = "he-x-NoNikud";

/** Parshiot that are sometimes read together (hebcal joins them with "-"). */
const DOUBLED: ReadonlyArray<readonly [string, string]> = [
  ["Vayakhel", "Pekudei"],
  ["Tazria", "Metzora"],
  ["Achrei Mot", "Kedoshim"],
  ["Behar", "Bechukotai"],
  ["Chukat", "Balak"],
  ["Matot", "Masei"],
  ["Nitzavim", "Vayeilech"],
];

/** Common spellings that differ from hebcal's Hebrew names (full spelling etc.). */
const PARSHA_ALIASES: Record<string, string> = {
  "נוח": "Noach",
  "חיי שרה": "Chayei Sara",
  "תצווה": "Tetzaveh",
  "כי תישא": "Ki Tisa",
  "מצורע": "Metzora",
  "אחרי": "Achrei Mot",
  "קדושים": "Kedoshim",
  "אמר": "Emor",
  "בחוקותי": "Bechukotai",
  "בחקותי": "Bechukotai",
  "בהעלותך": "Beha'alotcha",
  "שלח": "Sh'lach",
  "קרח": "Korach",
  "חקת": "Chukat",
  "פנחס": "Pinchas",
  "מסעי": "Masei",
  "שפטים": "Shoftim",
  "כי תבא": "Ki Tavo",
  "וזאת הברכה": "Vezot Haberakhah",
  "זאת הברכה": "Vezot Haberakhah",
};

/** Major holidays: canonical hebcal name → extra Hebrew aliases (the hebcal name is added automatically). */
const HOLIDAYS: Record<string, string[]> = {
  "Rosh Hashana": ["ראש השנה", "ר\"ה"],
  "Yom Kippur": ["יום כיפור", "יום הכיפורים", "יום כיפורים", "כיפור"],
  Sukkot: ["סוכות"],
  "Simchat Torah": ["שמחת תורה"],
  "Shmini Atzeret": ["שמיני עצרת"],
  Chanukah: ["חנוכה", "חנוכא"],
  "Tu BiShvat": ["טו בשבט", "ט״ו בשבט"],
  Purim: ["פורים"],
  Pesach: ["פסח"],
  "Lag BaOmer": ["לג בעומר", "ל״ג בעומר"],
  Shavuot: ["שבועות"],
  "Tish'a B'Av": ["תשעה באב", "ט׳ באב", "ט באב"],
  "Yom HaAtzma'ut": ["יום העצמאות"],
};

const WEEKLY = new Set(["השבוע", "פרשת השבוע", "פרשה השבוע", "פרשה של השבוע", "this week", "weekly"]);

/**
 * Lower-cases, strips niqqud/cantillation, quote marks and hyphens/maqaf,
 * and collapses whitespace. Used for both lookups and free-text keys.
 */
export function normaliseText(input: string): string {
  return input
    .normalize("NFC")
    .replace(/[֑-ֽֿ-ׇ]/g, "") // niqqud + cantillation (keeps maqaf U+05BE)
    .replace(/[־\-–—_]/g, " ") // maqaf and dashes become spaces
    .replace(/["'`׳״‘’“”.,!?;:()]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Removes a leading "פרשת"/"פרשה"/"parashat" or "חג"/"חג ה" from normalised text. */
function stripPrefixes(text: string): string {
  let t = text.replace(/^(פרשת|פרשה|פרשות|parashat|parshat|parsha|parashah|parasha) /, "");
  t = t.replace(/^חג ה(?=\S{3,})/, "").replace(/^חג /, "");
  return t;
}

/** A known topic; `parts` has two names for doubled portions, otherwise one. */
type Entry = { kind: "parsha" | "holiday"; parts: string[] };

const LOOKUP: Map<string, Entry> = (() => {
  const map = new Map<string, Entry>();
  const add = (alias: string, entry: Entry) => map.set(normaliseText(alias), entry);

  for (const name of parshiot) {
    const entry: Entry = { kind: "parsha", parts: [name] };
    add(name, entry);
    add(Locale.gettext(name, HE), entry);
  }
  for (const [alias, name] of Object.entries(PARSHA_ALIASES)) add(alias, { kind: "parsha", parts: [name] });
  for (const [a, b] of DOUBLED) {
    const entry: Entry = { kind: "parsha", parts: [a, b] };
    add(`${a} ${b}`, entry);
    add(`${Locale.gettext(a, HE)} ${Locale.gettext(b, HE)}`, entry);
  }
  for (const [name, aliases] of Object.entries(HOLIDAYS)) {
    const entry: Entry = { kind: "holiday", parts: [name] };
    add(name, entry);
    add(Locale.gettext(name, HE), entry);
    for (const alias of aliases) add(alias, entry);
  }
  return map;
})();

function topicFor({ kind, parts }: Entry): Topic {
  return {
    kind,
    key: `${kind}:${parts.join("-")}`,
    label: parts.map((part) => Locale.gettext(part, HE)).join("-"),
  };
}

/**
 * The portion read on the Shabbat on or after `date`. In weeks where a holiday
 * replaces the reading, returns that holiday instead.
 */
export function weeklyPortion({
  date = new Date(),
  il = true,
  timeZone = "Asia/Jerusalem",
}: TopicOptions = {}): Topic {
  const shabbat = hdateIn(date, timeZone).onOrAfter(6);
  const result = getSedra(shabbat.getFullYear(), il).lookup(shabbat);
  if (result.chag) {
    const holiday = Object.keys(HOLIDAYS).find((h) => result.parsha.some((p) => p.startsWith(h)));
    return topicFor({ kind: "holiday", parts: holiday ? [holiday] : result.parsha });
  }
  return topicFor({ kind: "parsha", parts: result.parsha });
}

/** Maps free text to a canonical topic. Unknown text becomes a "free:" topic. */
export function normaliseTopic(input: string, options: TopicOptions = {}): Topic {
  const text = normaliseText(input);
  if (WEEKLY.has(text)) return weeklyPortion(options);

  const stripped = stripPrefixes(text);
  if (WEEKLY.has(stripped)) return weeklyPortion(options);

  const entry = LOOKUP.get(text) ?? LOOKUP.get(stripped);
  if (entry) return topicFor(entry);

  return { kind: "free", key: `free:${text}`, label: input.trim() };
}

/**
 * Every known portion (including the doubled readings) and major holiday, as the
 * canonical topics the idea cache is keyed on. Used by scripts/seed-ideas.ts.
 */
export function seedTopics(): Topic[] {
  return [
    ...parshiot.map((name) => topicFor({ kind: "parsha", parts: [name] })),
    ...DOUBLED.map(([a, b]) => topicFor({ kind: "parsha", parts: [a, b] })),
    ...Object.keys(HOLIDAYS).map((name) => topicFor({ kind: "holiday", parts: [name] })),
  ];
}
