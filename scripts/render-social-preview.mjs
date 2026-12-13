// Renders docs/social-preview.html to the Open Graph / Twitter images (1200x630).
// Usage: node scripts/render-social-preview.mjs
import { chromium } from "@playwright/test";
import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const src = new URL("docs/social-preview.html", root);
const og = fileURLToPath(new URL("app/opengraph-image.png", root));
const tw = fileURLToPath(new URL("app/twitter-image.png", root));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(src.href, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: og });
copyFileSync(og, tw);
await browser.close();
console.log(`wrote ${og} and ${tw}`);
