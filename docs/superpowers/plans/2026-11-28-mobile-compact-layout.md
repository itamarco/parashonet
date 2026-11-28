# Mobile Compact Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the phone layout (under 768px) smaller and less dense without changing the chat flow.

**Architecture:** CSS-first. `components/chat/chat.module.css`, `components/story/story.module.css` and the header rules in `app/globals.css` carry the sizes. Two small markup changes: the composer renders `leading` inside the form row, and activities lose their inner box. One Playwright test pins the key heights.

**Tech Stack:** Next.js App Router, CSS modules, Playwright (mobile project, 390×844, mock LLM).

**Spec:** `docs/superpowers/specs/2026-11-28-mobile-compact-layout-design.md`

## Global Constraints

- Keep every `data-testid`, ARIA role, name and label as it is.
- Tap targets stay at least 44px tall.
- No horizontal overflow at 390px (existing e2e test).
- Desktop split view keeps its look; it only inherits the one-row composer.
- Do not commit. The user commits on request.

## Review Focus

- Long chip labels ("להוסיף דמות של ילד") still scroll in one row and are tappable (Task 1 test: chip row height ≤ 56px).
- A long topic text in a user bubble wraps inside 390px (existing overflow test).
- Age select with "גיל 9–12" fits the pill without clipping (Task 1 test selects it).
- Story card with three activities and the saved banner still scrolls fully (existing test).
- Desktop composer at 440px keeps age, input and send on one row (Task 1 desktop check).

---

### Task 1: One-row composer

**Files:**
- Modify: `components/chat/Composer.tsx:33-50`
- Modify: `components/chat/chat.module.css` (`.composer`, `.chips`, `.form`, `.leading`, `.ageSelect`, `.input`, `.send`)
- Test: `e2e/mobile.spec.ts`

**Interfaces:**
- Produces: `Composer` props unchanged; `leading` now renders as the first child of `<form className={styles.form}>`.

- [ ] **Step 1: Write the failing test** in `e2e/mobile.spec.ts`

```ts
test("the phone layout stays compact", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("שבת שלום!")).toBeVisible();
  const box = async (loc: ReturnType<typeof page.locator>) => (await loc.boundingBox())!;
  expect((await box(page.locator("header"))).height).toBeLessThanOrEqual(80);
  const composer = page.locator("form").locator("..");
  expect((await box(composer)).height).toBeLessThanOrEqual(125);
  const age = page.getByRole("combobox", { name: "גיל הילדים" });
  const input = page.getByRole("textbox", { name: "הודעה" });
  expect(Math.abs((await box(age)).y - (await box(input)).y)).toBeLessThan(4); // same row
  await age.selectOption("9-12");
  expect((await box(age)).width).toBeLessThanOrEqual(120);
  await weeklyChip(page).click();
  const idea = page.getByRole("button", { name: IDEA });
  await expect(idea).toBeVisible();
  expect((await box(idea)).height).toBeLessThanOrEqual(76);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx playwright test --project=mobile -g "stays compact"`
Expected: FAIL on the composer height (currently ~200px) and the same-row check.

- [ ] **Step 3: Move `leading` into the form row** in `Composer.tsx`: render `{leading}` as the first child of the form, before the label. Delete the `.leading` wrapper div and its CSS rule.

- [ ] **Step 4: Compact the composer CSS** in `chat.module.css`:
  - `.composer`: padding `10px 12px 12px`, gap `8px`, radius `22px 22px 0 0`.
  - `.chips`: gap `6px`, padding-bottom `2px`.
  - `.ageSelect`: height `44px`, radius `22px`, font-size `14px`, padding-inline `10px 26px`.
  - `.ageChevron`: inset-inline-end `9px`, size 12.
  - `.input`: height `44px`, radius `22px`, padding `0 14px`, font-size `16px` (keep 16 so iOS does not zoom).
  - `.send`: `44px`.

- [ ] **Step 5: Run the test and the full mobile and desktop e2e**

Run: `npx playwright test`
Expected: PASS. The idea-card assertion still fails until Task 3; that is expected here, mark it and move on.

---

### Task 2: Compact header

**Files:**
- Modify: `components/ui/AppHeader.tsx:29` (mascot size)
- Modify: `app/globals.css` (`.app-header*` rules)

- [ ] **Step 1: Set the mobile mascot** to `<Mascot size={40} wiggle />`. Desktop passes its own 56.

- [ ] **Step 2: Tighten header CSS** in `globals.css`:
  - `.app-header`: padding `10px 12px 12px`, gap `8px`, radius `0 0 22px 22px`.
  - `.app-header__title`: `22px`.
  - `.app-header__subtitle`: `12px`, `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`.
  - Desktop overrides (`.desk__header ...`) stay and already reset title and subtitle sizes; add `white-space: normal` under `.desk__header .app-header__subtitle`.
  - In `components/chat/feedback.module.css` `.trigger`: padding-inline `10px`, font-size `14px`.

- [ ] **Step 3: Verify** header ≤ 80px: `npx playwright test --project=mobile -g "stays compact"` → header assertion passes.

---

### Task 3: Compact thread, bubbles and idea cards

**Files:**
- Modify: `components/chat/chat.module.css` (`.thread`, `.bot`, `.botTitle`, `.user`, `.group`, `.idea*`, `.check`, `.jump`)
- Modify: `components/chat/IdeaCard.tsx:9` (icon size 26) and the check svg (16).
- Modify: `components/chat/Bubbles.tsx` (avatar `size={30}`).

- [ ] **Step 1: Apply sizes**
  - `.thread`: padding `12px 12px 16px`, gap `10px`.
  - `.bot`: padding `10px 14px`, radius `18px 18px 18px 5px`, max-width `290px`, font-size `15px`, shadow `var(--shadow-sm)`, gap `6px`.
  - `.botTitle`: `17px`. `.user`: padding `8px 14px`, radius `18px 18px 5px 18px`, font-size `15px`, shadow `var(--shadow-sm)`.
  - `.group`: gap `8px`. `.jump`: min-height `40px`, font-size `14px`.
  - `.idea`: padding `10px 12px`, gap `10px`, radius `18px`, shadow `var(--shadow-sm)`, line-height `1.35`.
  - `.ideaIcon`: `40px`, radius `13px`. `.ideaTitle`: `17px`. `.ideaDesc`: `13px`. `.check`: `26px`.

- [ ] **Step 2: Verify** `npx playwright test --project=mobile -g "stays compact"` → PASS (idea ≤ 76px). Then `npm test` → PASS.

---

### Task 4: Compact story card

**Files:**
- Modify: `components/story/story.module.css`
- Modify: `components/story/ActivityList.tsx` (icon 20px, no change to markup/testids)
- Modify: `components/story/StoryScene.tsx` (svg `height="100%"`)

- [ ] **Step 1: Apply sizes** in `story.module.css`:
  - `.scene`: height `96px`. `.scene svg`: width and height `100%`.
  - `.body`: padding `14px 16px 4px`, gap `8px`. `.title`: `26px`.
  - `.paragraphs`: `17px / 1.7`, gap `10px`.
  - `.activities`: margin `10px 12px 0`, padding `12px`, radius `18px`, gap `8px`. `.activitiesTitle`: `18px`.
  - `.activity`: no background, no border, padding `2px 0`, gap `10px`, `align-items: flex-start`.
  - `.activityIcon`: `36px`, radius `11px`. `.activityText`: `14px / 1.45`. `.activityName`: `15px`.
  - `.actions`: padding `12px 12px 14px`, gap `8px`. `.exportButton`, `.copyButton`: min-height `48px`, font-size `15px`.
  - `.saved`: margin `10px 12px 0`.
  - Desktop `story-doc__*` rules in `globals.css` are untouched.

- [ ] **Step 2: Verify** `npx playwright test` (both projects) → PASS, including "scrolls fully inside the 390×844 screen".

---

### Task 5: Visual check and full verification

- [ ] **Step 1: Screenshot** greeting, ideas and story at 390×844 (script from this session: `/tmp/shots/shoot.mjs`, run from the repo root) and compare against the before shots. Fix any clipped text or sub-44px targets.

- [ ] **Step 2: Run `/verify`** (lint, typecheck, unit tests, build, e2e). Expected: all green.

- [ ] **Step 3: Report** before/after heights for header, composer, idea card, and leave the commit to the user.
