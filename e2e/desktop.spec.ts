import { expect, test } from "@playwright/test";
import { blockGoogle, reachStory } from "./helpers";
import { feedbackTests } from "./feedback";

feedbackTests();

test.beforeEach(async ({ page }) => blockGoogle(page));

test("split view: chat panel on the right, story document on the left", async ({ page }) => {
  await page.goto("/");
  const chat = page.getByRole("region", { name: "שיחה" });
  const story = page.getByRole("region", { name: "הסיפור" });
  await expect(chat.getByText("סיפור לשבת")).toBeVisible();
  await expect(story.getByTestId("story-placeholder")).toBeVisible();

  const chatBox = (await chat.boundingBox())!;
  const storyBox = (await story.boundingBox())!;
  expect(chatBox.x).toBeGreaterThan(storyBox.x + storyBox.width - 1); // chat is right of the story
  expect(chatBox.width).toBeLessThanOrEqual(440);
  expect(Math.abs(chatBox.y - storyBox.y)).toBeLessThan(2); // same row
});

test("לגרסה הקודמת shows the earlier version and updates the counter", async ({ page }) => {
  const doc = await reachStory(page, "story-document");
  const chat = page.getByRole("region", { name: "שיחה" });
  const counter = page.getByTestId("version-counter");
  await expect(counter).toHaveText("גרסה 1 מתוך 1");
  const firstParagraph = await doc.locator("p").first().textContent();

  await chat.getByRole("group", { name: "הצעות" }).getByRole("button", { name: "קצר יותר" }).click();
  await expect(chat.getByText(/זו גרסה 2/)).toBeVisible();
  await expect(counter).toHaveText("גרסה 2 מתוך 2");
  await expect(doc.locator("p").first()).not.toHaveText(firstParagraph!);

  const previous = page.getByRole("button", { name: "לגרסה הקודמת" });
  await previous.click();
  await expect(counter).toHaveText("גרסה 1 מתוך 2");
  await expect(doc.locator("p").first()).toHaveText(firstParagraph!);
  await expect(previous).toBeDisabled();

  await chat.getByRole("button", { name: "לסיפור המעודכן" }).click();
  await expect(counter).toHaveText("גרסה 2 מתוך 2");
});

test("narrow windows wrap to one column with the chat first", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/");
  const chat = (await page.getByRole("region", { name: "שיחה" }).boundingBox())!;
  const story = (await page.getByRole("region", { name: "הסיפור" }).boundingBox())!;
  expect(story.y).toBeGreaterThanOrEqual(chat.y + chat.height);
  expect(Math.round(chat.width)).toBe(Math.round(story.width));
});

test("export sheet opens in view over a tall story and keeps the scroll position", async ({ page }) => {
  await reachStory(page, "story-document");
  const exportButton = page.getByRole("button", { name: /ייצוא ל-Google Docs/ });
  const before = await page.evaluate(() => window.scrollY);
  await exportButton.click();
  const sheet = page.getByRole("dialog", { name: "שומרים את הסיפור!" });
  await expect(sheet).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
});
