---
description: Run Playwright e2e tests (mobile 390x844 + desktop) with the mock LLM
argument-hint: [mobile|desktop|spec-file] [--headed]
allowed-tools: Bash(npm run e2e:*), Bash(npx playwright:*), Read, Grep, Glob
---
Run Playwright e2e tests with `LLM_MOCK=1`.

1. If `playwright.config.ts` is missing, say so and stop.
2. If browsers are not installed, run `npx playwright install chromium`.
3. Map `$ARGUMENTS`:
   - `mobile` → `--project=mobile`
   - `desktop` → `--project=desktop`
   - anything else → pass through (spec file, `--headed`, etc.)
4. Run: `LLM_MOCK=1 npx playwright test <mapped args> --reporter=line`
5. Expected flows:
   - mobile: chip → idea → story → change chip → export sheet
   - desktop: split view and previous-version navigation
6. On failure: show the failing step, read the trace/screenshot path from `test-results/`, and state the likely cause. Do not edit code unless I ask.
