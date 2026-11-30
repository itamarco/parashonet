---
description: Run API route tests against the in-memory store with the mock LLM
argument-hint: [route-name]
allowed-tools: Bash(npm run test:*), Bash(npx vitest:*), Read, Grep, Glob
---
Run API route tests (`app/api/**`) with `LLM_MOCK=1`. They use the in-memory store (`db/memory.ts`), so no Redis is needed.

1. Run: `LLM_MOCK=1 npx vitest run tests/routes $ARGUMENTS`
2. Confirm these behaviours are covered and passing; flag any that are missing:
   - ideas/story cache hit skips the LLM
   - revise always calls the LLM and saves version n+1
   - rate limiter returns 429 over the limit
3. Report failures with root cause. Do not edit code unless I ask.
