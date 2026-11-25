---
description: Full pre-commit check - lint, typecheck, unit tests, build, e2e
allowed-tools: Bash(npm run:*), Bash(npx tsc:*), Bash(npx vitest:*), Bash(npx playwright:*), Bash(npx next:*), Read, Grep, Glob
---
Run each step in order. Stop at the first failure and report it with root cause.

1. Lint: `npm run lint`
2. Typecheck: `npx tsc --noEmit`
3. Unit + route tests: `LLM_MOCK=1 npx vitest run`
4. Build: `LLM_MOCK=1 npm run build`
5. E2E: `LLM_MOCK=1 npx playwright test --reporter=line`

Skip a step if its script or config does not exist yet, and say which ones were skipped.

End with a short table: step | result | time.
