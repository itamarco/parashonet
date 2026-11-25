import { expect, type Page } from "@playwright/test";

/** Blocks Google's sign-in script so tests never reach the network. */
export async function blockGoogle(page: Page) {
  await page.route("https://accounts.google.com/**", (route) => route.abort());
}

/**
 * Start chip for this week's portion, or the holiday that replaces it. Its label
 * depends on the date, so it is found by its stable test id.
 */
export function weeklyChip(page: Page) {
  return page.getByTestId("chip-weekly");
}

export const IDEA = /המתנה של יעקב/;

/** Greeting → weekly chip → first idea; resolves when the story is on screen. */
export async function reachStory(page: Page, storyTestId: "story-card" | "story-document") {
  await page.goto("/");
  await expect(page.getByText("שבת שלום! אני ספרון")).toBeVisible();
  await weeklyChip(page).click();
  await page.getByRole("button", { name: IDEA }).click();
  const story = page.getByTestId(storyTestId);
  await expect(story).toBeVisible();
  return story;
}
