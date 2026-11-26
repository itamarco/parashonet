import { expect, test } from "@playwright/test";

export function feedbackTests() {
  test("feedback opens to the right of new story and sends the session ID", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "פידבק", exact: true });
    const feedbackBox = (await trigger.boundingBox())!;
    const newStoryBox = (await page.getByRole("button", { name: "סיפור חדש" }).boundingBox())!;
    expect(feedbackBox.x).toBeGreaterThanOrEqual(newStoryBox.x + newStoryBox.width);
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "נשמח לשמוע מכם" });
    await expect(dialog).toBeInViewport();
    const field = dialog.getByRole("textbox", { name: "מה תרצו לשתף אותנו?" });
    await expect(field).toBeFocused();
    await expect(dialog.getByRole("button", { name: "שליחת פידבק" })).toBeDisabled();

    await page.route("**/api/feedback", async (route) => {
      const body = route.request().postDataJSON();
      expect(body.message).toBe("כדאי להוסיף עוד סיפורים");
      expect(body.sessionId).toBe(await page.evaluate(() => localStorage.getItem("parashonet.sessionId")));
      await route.fulfill({ json: { ok: true } });
    });
    await field.fill("כדאי להוסיף עוד סיפורים");
    await dialog.getByRole("button", { name: "שליחת פידבק" }).click();
    await expect(dialog.getByRole("status")).toHaveText("תודה! הפידבק נשלח בהצלחה.");
    await dialog.getByRole("button", { name: "סגירה" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("feedback preserves text after failure and supports Escape and keyboard focus", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.route("**/api/feedback", (route) => route.fulfill({ status: 502, json: { error: "נסו שוב בעוד רגע" } }));
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "פידבק", exact: true });
    await trigger.click();
    const dialog = page.getByRole("dialog");
    const field = dialog.getByRole("textbox");
    await field.fill("משוב שנשמר לאחר שגיאה");
    await dialog.getByRole("button", { name: "שליחת פידבק" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("נסו שוב בעוד רגע");
    expect(errors.some((line) => line.includes("Browser API request failed: HTTP error") && line.includes("/api/feedback"))).toBe(true);
    await expect(field).toHaveValue("משוב שנשמר לאחר שגיאה");
    await dialog.getByRole("button", { name: "ביטול" }).focus();
    await page.keyboard.press("Tab");
    await expect(field).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
}
