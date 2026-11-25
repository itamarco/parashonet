---
description: Real-LLM smoke test against a running dev server or Vercel preview URL
argument-hint: [base-url]
allowed-tools: Bash(curl:*), Read
---
One real-LLM smoke test. This costs LLM tokens; run each call once.

Base URL: `$ARGUMENTS` (default `http://localhost:3000`). Never target the production domain without asking.

1. `POST /api/ideas` with `{"topic":"וישלח","age":"6-8"}` → expect 3 ideas in Hebrew.
2. `POST /api/story` with that topic, the first idea and the same age → expect title, paragraphs, 3 activities. Save `versionId`.
3. `POST /api/revise` with `{"versionId":<id>,"request":"תקצר את הסיפור"}` → expect a new version, shorter story.
4. `POST /api/export/docx` with the new `versionId` → expect HTTP 200 and a docx content type.

Use `curl -s -w "\n%{http_code} %{time_total}s\n"`. Report per step: status, time, and whether the output is Hebrew, age-appropriate and about 150 words. Flag any schema mismatch.
