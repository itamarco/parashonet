import { describe, expect, it } from "vitest";
import { normaliseText, normaliseTopic, weeklyPortion } from "./topics";

// Wednesday 25 Nov 2026; the coming Shabbat (28 Nov) reads Vayishlach.
const VAYISHLACH_WEEK = new Date("2026-11-25T12:00:00Z");

describe("normaliseText", () => {
  it("strips niqqud, quotes and maqaf and collapses spaces", () => {
    expect(normaliseText("  וַיִּשְׁלַח ")).toBe("וישלח");
    expect(normaliseText("ט״ו  בשבט")).toBe("טו בשבט");
    expect(normaliseText("לך־לך")).toBe("לך לך");
    expect(normaliseText("Ha'azinu")).toBe("haazinu");
  });
});

describe("normaliseTopic", () => {
  it("maps וישלח, פרשת וישלח and פרשת השבוע (that week) to the same key", () => {
    const plain = normaliseTopic("וישלח");
    const prefixed = normaliseTopic("פרשת וישלח");
    const weekly = normaliseTopic("פרשת השבוע", { date: VAYISHLACH_WEEK });
    expect(plain).toEqual({ kind: "parsha", key: "parsha:Vayishlach", label: "וישלח" });
    expect(prefixed.key).toBe(plain.key);
    expect(weekly.key).toBe(plain.key);
  });

  it.each([
    ["פָּרָשַׁת וַיִּשְׁלַח", "parsha:Vayishlach"],
    ["Vayishlach", "parsha:Vayishlach"],
    ["לך לך", "parsha:Lech-Lecha"],
    ["פרשת לך-לך", "parsha:Lech-Lecha"],
    ["תצווה", "parsha:Tetzaveh"],
    ["בהעלותך", "parsha:Beha'alotcha"],
    ["ויקהל-פקודי", "parsha:Vayakhel-Pekudei"],
    ["חנוכה", "holiday:Chanukah"],
    ["חג החנוכה", "holiday:Chanukah"],
    ["חג פסח", "holiday:Pesach"],
    ["ט\"ו בשבט", "holiday:Tu BiShvat"],
    ["ל״ג בעומר", "holiday:Lag BaOmer"],
    ["יום הכיפורים", "holiday:Yom Kippur"],
  ])("%s → %s", (input, key) => {
    expect(normaliseTopic(input).key).toBe(key);
  });

  it("gives doubled portions a joined Hebrew label", () => {
    expect(normaliseTopic("ויקהל פקודי").label).toBe("ויקהל-פקודי");
  });

  it("treats unknown text as a free topic with a normalised key", () => {
    expect(normaliseTopic("  חברוּת  בגן ")).toEqual({ kind: "free", key: "free:חברות בגן", label: "חברוּת  בגן" });
  });
});

describe("weeklyPortion", () => {
  it("returns the coming Shabbat's portion", () => {
    expect(weeklyPortion({ date: VAYISHLACH_WEEK })).toEqual({
      kind: "parsha",
      key: "parsha:Vayishlach",
      label: "וישלח",
    });
  });

  it("uses the Israel calendar day, not the runtime's", () => {
    // Saturday 28 Nov 2026, 17:00 in Israel (UTC+2): still Vayishlach.
    expect(weeklyPortion({ date: new Date("2026-11-28T15:00:00Z") }).key).toBe("parsha:Vayishlach");
    // Sunday 29 Nov 2026, 00:30 in Israel but still Saturday in UTC: next week's Vayeshev.
    expect(weeklyPortion({ date: new Date("2026-11-28T22:30:00Z") }).key).toBe("parsha:Vayeshev");
    // Same instant judged by a UTC calendar is still Saturday.
    expect(weeklyPortion({ date: new Date("2026-11-28T22:30:00Z"), timeZone: "UTC" }).key).toBe(
      "parsha:Vayishlach",
    );
  });

  it("returns a doubled portion as one key", () => {
    // Shabbat 31 Jul 2027 reads Matot-Masei.
    expect(weeklyPortion({ date: new Date("2027-07-28T12:00:00Z") })).toEqual({
      kind: "parsha",
      key: "parsha:Matot-Masei",
      label: "מטות-מסעי",
    });
  });

  it("returns the holiday when it replaces the weekly reading", () => {
    // Shabbat 24 Apr 2027 is during Pesach.
    expect(weeklyPortion({ date: new Date("2027-04-21T12:00:00Z") })).toMatchObject({
      kind: "holiday",
      key: "holiday:Pesach",
    });
  });

  it("crosses into the next Hebrew year near Rosh Hashana", () => {
    const topic = weeklyPortion({ date: new Date("2026-09-10T12:00:00Z") });
    expect(topic.kind).not.toBe("free");
    expect(topic.key).toMatch(/^(parsha|holiday):/);
  });
});
