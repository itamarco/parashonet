# מעשה בפרשה · Parashonet

**Short Shabbat stories for kids, made with AI.**

👉 **Live site: [www.parashonet.com](https://www.parashonet.com)**

Parashonet is a Hebrew web app for parents and teachers. Pick this week's Torah
portion, a holiday, or any topic you like. The app suggests three story ideas. Choose
one, and you get a short story for your child's age, with three activities to do
together.

Not happy with the story? Ask for changes in the chat: shorter, more dialogue, more
humor, add your child as a character. Every change is saved as a new version, so you
can go back. When you are done, copy the story or export it to Word or Google Docs.

## Screenshots

**Pick a topic and choose one of three ideas**

![Choosing a story idea for the weekly portion](docs/screenshots/ideas.png)

**Read the story, ask for changes, and export it**

![A finished story next to the chat](docs/screenshots/story.png)

## Features

- This week's portion and upcoming holidays are suggested from the Hebrew calendar.
- Any free-text topic works too, e.g. "friendship in kindergarten".
- Stories fit the age you pick (3–5, 6–8, 9–12).
- Revise in plain words; each revision is a new version you can go back to.
- Export to Word (.docx, right-to-left) or Google Docs.
- No sign-in. Works on phone and desktop.

## Tech stack

Next.js (App Router) on Vercel · Upstash Redis · Vercel AI SDK through AI Gateway (model set by `LLM_MODEL`) · `@hebcal/core`.

The rest of this file is for developers: setup, configuration, tests and deployment.

## Environment variables

| Variable | Where | Required | What it is |
| --- | --- | --- | --- |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Vercel + local | yes | Upstash Redis REST URL and token. Set by the Upstash integration on Vercel; locally, `vercel env pull`. `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work and win if both are set. |
| `DB_MEMORY` | local only | no | `1` uses an in-memory store seeded with the default prompts, only together with `LLM_MOCK=1` (tests, e2e, demos). |
| `LLM_MODEL` | Vercel + local | yes | AI Gateway model id, e.g. `google/gemini-2.5-flash`. No default in code: LLM calls fail until it is set. Set it in every Vercel environment. |
| `AI_GATEWAY_API_KEY` | local only | locally, yes | AI Gateway key for local runs. On Vercel, the gateway uses the project's OIDC token automatically: leave it unset there. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Vercel + local | no | Google OAuth client id for Google Docs export. Empty: the export sheet offers Word only. Read at build time, so redeploy after changing it. |
| `RATE_LIMIT_PER_HOUR` | Vercel + local | no | LLM calls per IP per hour. Default 20. |
| `FREE_TOPIC_LIMIT_PER_HOUR` | Vercel + local | no | LLM calls per IP per hour for free-text topics (not a known parsha or holiday), counted on top of `RATE_LIMIT_PER_HOUR`. Default 6. |
| `LLM_DAILY_LIMIT_PER_IP` | Vercel + local | no | LLM calls per IP per day. Default 60. An alert email goes out when an IP reaches it. |
| `LLM_DAILY_LIMIT` | Vercel + local | no | LLM calls per day for the whole site. Default 500. An alert email goes out at 75%. |
| `EXPORT_LIMIT_PER_HOUR` | Vercel + local | no | Word/Google Docs exports per IP per hour. Default 60. |
| `ADMIN_PASSWORD` | Vercel + local | no | Password for `/admin`, where the LLM prompts (system, ideas, story, revise) are edited. Unset: the admin panel is disabled. Each login gets a random session stored in `admin_sessions`; it ends after 3 days, on logout, or when the password changes. |
| `NEXT_PUBLIC_MIXPANEL_TOKEN` | Vercel + local | no | Mixpanel project token for product analytics: page views and chat-flow events (topic, ideas, story, revisions, copy, export, feedback). Events carry the chat session id, age and topic kind; free-text topics and chat text are never sent. Empty: analytics off. Read at build time, so redeploy after changing it. |
| `LLM_MOCK` | local / tests | no | `1` returns the fixed וישלח sample with no LLM calls. Never set it on Vercel. |
| `FEEDBACK_EMAIL_TO` | Vercel + local | for feedback | Destination email address, e.g. your Gmail address. |
| `FEEDBACK_EMAIL_FROM` | Vercel + local | for feedback | Sender address on a domain verified in Resend. |
| `RESEND_API_KEY` | Vercel + local | for feedback | Resend API key used only on the server. |

See [`.env.example`](./.env.example).

The header's **פידבק** button opens a free-text popup. Set all three feedback variables
to enable delivery through [Resend](https://resend.com/docs/api-reference/emails/send-email).
The email includes the submission timestamp in Jerusalem time (`Asia/Jerusalem`, with
the current UTC offset and daylight-saving changes) and the same anonymous session ID
used by Langfuse for story generation and revisions. Search for that ID in Langfuse;
sessions with no traced LLM calls (including cache hits) may have no traces.
Feedback is limited to five submissions per IP per hour, independently of story limits.
Missing email configuration or a delivery failure shows an error and keeps the text for retry.
The same Resend settings send abuse alerts: once a day when the site passes 75% of
`LLM_DAILY_LIMIT`, and once per IP per day when an IP reaches `LLM_DAILY_LIMIT_PER_IP`.
A failed alert is logged and never blocks the user's request.

Errors are logged as JSON lines with a descriptive message, timestamp, route, HTTP
status and error details. API responses include `X-Request-ID` to match browser errors
to server logs. Resend rejections include the provider status and reason. Server logs
cover API errors, unexpected Next.js failures and Langfuse flush failures; browser
console logs cover failed requests, exports, clipboard/storage fallbacks and unhandled
errors or promise rejections. Credentials and email addresses are redacted, and request
bodies, auth headers and arbitrary error properties are not dumped into logs.

## Data

Everything lives in one Upstash Redis store. Values are JSON strings unless noted.

| Key | Value | Expires |
| --- | --- | --- |
| `idea:{topicKey}\|{age}` | Three idea cards | 90 days; never for seeded ones |
| `story:{topicKey}\|{age}\|{ideaTitle}` | Cached story with activities | 90 days |
| `ver:{uuid}` | Story version: session, parent, number, story, change request | 90 days |
| `rl:{counter}:{windowStartMs}` | Rate-limit counter (integer) | End of its window |
| `admin:sess:{sha256(token)}` | Password tag of an admin session | 72 hours |
| `prompts` | Hash: one field per prompt (`system`, `ideas`, `story`, `revise`, `ageChange`) | Never |

## Prompt admin

`/admin` edits the LLM prompts (system, ideas, story, revise) and the age-change message. Log in
with `ADMIN_PASSWORD`. The `prompts` hash in Redis is the only source of prompts at runtime.
`npm run seed:prompts` writes the starting text from `db/defaultPrompts.ts` (only missing prompts,
so admin edits are kept); a missing prompt makes the LLM calls fail. Each server instance caches
prompts for a minute, so an edit reaches every instance within a minute.
Templates use `{{placeholders}}` (listed on the page); required ones are checked on save.
Ideas and stories already in the cache are not regenerated.

## Local development

```bash
npm install
cp .env.example .env.local      # fill the Redis URL/token and AI_GATEWAY_API_KEY
npm run seed:prompts            # write the starting prompts to Redis
npm run seed:ideas -- --dry-run # see which idea sets are missing
npm run seed:ideas              # ~220 LLM calls, once; safe to rerun
npm run dev
```

Quick demo with no Redis and no LLM:

```bash
LLM_MOCK=1 DB_MEMORY=1 npm run dev
```

## Tests

| Command | What it runs |
| --- | --- |
| `npm run test` | Vitest: unit, component and API route tests (in-memory store, mock LLM). |
| `npm run e2e` | Playwright: builds the app, starts it on port 3100 with `LLM_MOCK=1` and `DB_MEMORY=1`, and runs the mobile (390×844) and desktop (1440) flows. First time: `npx playwright install chromium`. |
| `npm run lint` / `npm run typecheck` | ESLint and `tsc`. |

No test needs Redis, an LLM key or the network.

## Deploy on Vercel

1. **Project.** Import the repository in Vercel (framework: Next.js; defaults are fine).
2. **Redis.** In the project, open *Storage* → *Create Database* → *Upstash for Redis*
   (Vercel Marketplace), and connect it to all environments. This sets `KV_REST_API_URL` and
   `KV_REST_API_TOKEN`. Production, Preview and Development share this one store, so prompt
   edits made on a preview apply to production too.
3. **Seed.** From your machine:
   ```bash
   vercel link
   vercel env pull .env.local   # brings the Redis URL/token (and a short-lived OIDC token)
   npm run seed:prompts
   npm run seed:ideas           # optional; with AI_GATEWAY_API_KEY in .env.local; review the ideas before launch
   ```
4. **AI Gateway.** In the Vercel dashboard, enable *AI Gateway* for the team. Deployed
   functions authenticate with OIDC, so no key is needed. The gateway needs a credit card
   on file, and many models (e.g. Anthropic ones) need prepaid AI Gateway credits: the
   free tier only allows a few small models. Set `LLM_MODEL` in Production, Preview and
   Development (currently `google/gemini-2.5-flash`). Gateway ids use a dot in the
   version, e.g. `anthropic/claude-sonnet-5.5`.
   Set a spend limit on the gateway budget (there is no sign-in, so this caps abuse
   together with `RATE_LIMIT_PER_HOUR` and `LLM_DAILY_LIMIT`).
   Vercel BotID guards `/api/ideas`, `/api/story`, `/api/revise` and `/api/feedback` (see
   `instrumentation-client.ts`); it runs on Vercel only, and needs no setup.
5. **Google Docs export (optional).** In Google Cloud Console: create a project, enable
   the *Google Drive API*, configure the OAuth consent screen (scope
   `https://www.googleapis.com/auth/drive.file`, which is non-sensitive; while in testing
   mode, add your test users), and create an *OAuth client ID* of type *Web application*.
   Add each site origin under *Authorized JavaScript origins* (production domain, and
   any preview domain you test on; Google does not accept wildcards). Set
   `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in Vercel and redeploy.
6. **Deploy a preview** (push a branch or `vercel deploy`) and run the smoke test below.

### Preview smoke test (real LLM)

Costs a few LLM calls. Replace `$URL` with the preview URL. Preview deploys may be
behind Vercel Authentication; use a bypass token or test in the browser while signed in.

```bash
curl -s -X POST $URL/api/ideas -H 'content-type: application/json' \
  -d '{"topic":"חברות בגן","age":"6-8"}'                        # 3 ideas in Hebrew (free topic: real LLM call)
curl -s -X POST $URL/api/story -H 'content-type: application/json' \
  -d '{"topic":"חברות בגן","idea":{"title":"<first idea title>"},"age":"6-8","sessionId":"smoke-1"}'
curl -s -X POST $URL/api/revise -H 'content-type: application/json' \
  -d '{"versionId":"<versionId>","request":"קצר יותר","age":"6-8","sessionId":"smoke-1"}'
curl -s -o story.docx -w '%{http_code} %{content_type}\n' -X POST $URL/api/export/docx \
  -H 'content-type: application/json' -d '{"versionId":"<new versionId>","sessionId":"smoke-1"}'
```

Then, in a phone-sized browser window: weekly chip → idea → story → "קצר יותר" →
export to Word (open it: text runs right to left) and, if configured, Google Docs
(the green bar links to the new doc).

### Preview verification log

Record each real-LLM preview check here.

| Date | Preview URL | Model | Result |
| --- | --- | --- | --- |
| 2026-11-25 | https://parashonet-lb4pnapex-itamarcos-projects.vercel.app | `openai/gpt-4.1-nano` (Preview `LLM_MODEL`; the team's AI Gateway is on the free tier) | Pass. ideas 200 in 4.0 s (3 Hebrew ideas, free topic, not cached) · story 200 in 7.6 s (version 1, 4 paragraphs, 92 words, talk/draw/game) · revise "קצר יותר" 200 in 2.8 s (version 2, 45 words) · docx 200 in 1.0 s (valid .docx, Hebrew text). Nano's Hebrew has some odd words and the story is shorter than ~150 words: rerun on Sonnet 5.5 after adding AI Gateway credits. |

## Project layout

| Path | What |
| --- | --- |
| `app/page.tsx`, `components/chat`, `components/story`, `components/layout` | Chat flow (phone) and split view with version history (desktop) |
| `app/api/*` | `ideas`, `story`, `revise`, `feedback`, `export/docx`, `export/gdoc` |
| `lib/llm` | AI Gateway client (the only provider-specific file), prompts, schemas, mock |
| `lib/topics.ts`, `lib/cache.ts`, `lib/rateLimit.ts` | Topic normalisation (hebcal), cache keys and storage, per-IP limit |
| `lib/export` | RTL .docx builder and Google Drive upload |
| `db/` | Store interface (Upstash Redis, in-memory for tests) and default prompts |
| `scripts/seed-ideas.ts` | Pre-generates idea sets for every portion and holiday (never expire) |
| `scripts/seed-prompts.ts` | Writes missing prompts from `db/defaultPrompts.ts` to Redis |
| `e2e/` | Playwright flows |
