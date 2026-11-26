import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { feedbackTests } from "./feedback";

feedbackTests();
import { blockGoogle, IDEA, reachStory, weeklyChip } from "./helpers";

test.beforeEach(async ({ page }) => blockGoogle(page));

test("chip → idea → story → change chip → export sheet", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const chips = page.getByRole("group", { name: "הצעות" });
  await expect(weeklyChip(page)).toBeVisible();
  await expect(chips.getByRole("button", { name: "חנוכה" })).toBeVisible();

  await weeklyChip(page).click();
  const ideas = page.getByRole("button", { name: /המתנה של יעקב|המאבק בלילה|הדרך הביתה/ });
  await expect(ideas).toHaveCount(3);
  await expect(chips).toHaveCount(0); // hidden while choosing an idea

  await page.getByRole("button", { name: IDEA }).click();
  const story = page.getByTestId("story-card");
  await expect(story.getByRole("heading", { level: 2 })).toHaveText("המתנה של יעקב");
  await expect(story.getByText("גרסה 1")).toBeVisible();
  await expect(story.getByTestId("activity")).toHaveCount(3);

  await chips.getByRole("button", { name: "קצר יותר" }).click();
  await expect(page.getByText(/זו גרסה 2/)).toBeVisible();
  await expect(story.getByText("גרסה 2")).toBeVisible();
  await page.getByRole("button", { name: "לסיפור המעודכן" }).click();
  await expect(story.getByRole("heading", { level: 2 })).toBeInViewport();

  await story.getByRole("button", { name: /ייצוא ל-Google Docs/ }).click();
  const sheet = page.getByRole("dialog", { name: "שומרים את הסיפור!" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toBeInViewport();
  await expect(sheet.getByRole("button", { name: "המשך עם Google" })).toBeVisible();
  await sheet.getByRole("button", { name: "ביטול" }).click();
  await expect(sheet).toHaveCount(0);
});

test("the story card scrolls fully inside the 390×844 screen", async ({ page }) => {
  const story = await reachStory(page, "story-card");
  const copy = story.getByRole("button", { name: "העתקה" });
  await copy.scrollIntoViewIfNeeded();
  await expect(copy).toBeInViewport();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(390);
});

test("copy shows הועתק!", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const story = await reachStory(page, "story-card");
  await story.getByRole("button", { name: "העתקה" }).click();
  await expect(story.getByRole("button", { name: "הועתק!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("המתנה של יעקב");
});

test("age dropdown in the chat rewrites the story for the new age, and + keeps the age", async ({ page }) => {
  const story = await reachStory(page, "story-card");
  const age = page.getByRole("combobox", { name: "גיל הילדים" });
  await expect(age).toHaveValue("6-8");

  const revise = page.waitForRequest("**/api/revise");
  await age.selectOption("9-12");
  expect((await revise).postDataJSON()).toMatchObject({ request: "התאם את התוכן לגילאי 9–12", age: "9-12" });
  await expect(page.getByTestId("thread").getByText("התאם את התוכן לגילאי 9–12")).toBeVisible();
  await expect(page.getByText(/זו גרסה 2/)).toBeVisible();
  await expect(story).toContainText("גיל 9–12");

  await page.getByRole("button", { name: "סיפור חדש" }).click();
  await expect(page.getByTestId("story-card")).toHaveCount(0);
  await expect(weeklyChip(page)).toBeVisible();
  await expect(age).toHaveValue("9-12");

  const request = page.waitForRequest("**/api/ideas");
  await weeklyChip(page).click();
  expect((await request).postDataJSON()).toMatchObject({ age: "9-12" });
});

test("Word export downloads an RTL .docx", async ({ page }) => {
  const story = await reachStory(page, "story-card");
  await story.getByRole("button", { name: /ייצוא ל-Google Docs/ }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "הורדה כקובץ Word במקום" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("המתנה של יעקב.docx");
  const bytes = readFileSync((await file.path())!);
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
