# Mobile compact layout

**Date:** 2026-11-28 · **Size:** small change (CSS and small markup edits)

## Intent

The phone layout (under 768px) feels large and dense: the composer takes
~200px, the header wraps to two lines, idea cards are ~95px each, and the
story card nests four levels of borders with 18px/1.8 body text. Tighten
everything for a 390×844 screen while keeping the sticker style and the chat
flow.

## Goals

- Composer is one row: age pill, text field, send. Chips in one scroll row
  above it, only when there are chips.
- Header fits one subtitle line; controls do not crowd the title.
- Idea cards about 64px tall; bubbles and story text one step smaller.
- Activities as a flat list (icon + text), not boxes inside boxes.
- Nothing overflows the 390px width.

## Non-goals

- No new screens, tabs, or flow changes (approach B).
- Desktop split view keeps its look; it only inherits the one-row composer,
  which fits its 440px chat panel.

## Approaches considered

- **A. Tighten the existing chat layout (chosen).** CSS mostly, tests
  unaffected. Picked because it addresses "large and dense" directly and
  cheaply.
- **B. Story on its own screen** with a sticky action bar. Bigger change to
  MobileView, flow, and mobile e2e. Rejected for now.
- **C. Wizard screens** (topic → ideas → story). Rejected: drops the chat feel.

## Decisions

- `Composer`: `leading` renders inside the form row before the input, not on
  its own row. `AgeSelect` becomes a 44px pill, 14px text, narrower padding.
- Header (mobile): mascot 40px, title 22px (shrinks to 18px on narrow
  phones, never wraps), subtitle 12px, one line at 390px and allowed to wrap
  on narrower phones so the memorial name is never clipped; padding
  10px 12px 12px.
- Thread: padding 12px, gap 10px. Bot bubble 15px text, padding 10px 14px,
  radius 18px, shadow 3px. Greeting title 17px. User bubble same scale.
- Idea card: icon tile 40px (svg 26px), title 17px, description 13px,
  padding 10px 12px, gap 10px, radius 18px, shadow 3px. Check 26px.
- Story card (mobile): scene 96px; body padding 14px 16px 4px; title 26px;
  paragraphs 17px / 1.7, gap 10px. Activities: cream dashed box stays, but
  each activity is icon (36px) + text with no border; title 18px; text 14px.
  Action row: buttons 48px.
- Composer: padding 10px 12px 12px; chips row gap 6px; input and send 44px.
- Decor SVG and hard shadows stay; shadow depth drops from 4px to 3px on
  mobile message elements.

## Left to the builder

- Exact pixel values may move ±2px to keep buttons at 44px tap targets.
- Keep `data-testid`, ARIA names and labels unchanged so unit and e2e tests
  pass as they are.
