---
description: Run API route tests against a Neon branch or local Postgres with the mock LLM
argument-hint: [route-name]
allowed-tools: Bash(npm run test:*), Bash(npx vitest:*), Bash(printenv:*), Read, Grep, Glob
---
Run API route tests (`app/api/**`) with `LLM_MOCK=1`.

1. Check `DATABASE_URL` is set (`printenv DATABASE_URL | cut -c1-20`). If it is missing, stop and tell me to set it to a Neon branch or local Postgres. Never print the full value.
2. Never run against the production Neon branch. If the host looks like production, stop and ask.
3. Run: `LLM_MOCK=1 npx vitest run tests/routes $ARGUMENTS`
4. Confirm these behaviours are covered and passing; flag any that are missing:
   - ideas/story cache hit skips the LLM
   - revise always calls the LLM and saves version n+1
   - rate limiter returns 429 over the limit
5. Report failures with root cause. Do not edit code unless I ask.
