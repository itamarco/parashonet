---
description: Run Vitest unit tests (optionally a file or pattern)
argument-hint: [file-or-pattern]
allowed-tools: Bash(npm run test:*), Bash(npx vitest:*), Read, Grep, Glob
---
Run unit tests with the mock LLM.

1. If `package.json` has no `test` script, say so and stop.
2. Run: `LLM_MOCK=1 npx vitest run $ARGUMENTS`
3. On failure: show each failing test name and the first relevant error lines. Read the failing source and test files, then state the likely root cause. Do not edit code unless I ask.
4. On success: print the pass count only.
