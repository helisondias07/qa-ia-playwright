# AI-assisted QA with Playwright

A small example that runs reviewed browser tests against the public [Playwright TodoMVC demo](https://demo.playwright.dev/todomvc). Test cases are stored as JSON, so CI does not need an AI key or call an AI service.

## Run locally

Requirements: Node.js 22 or newer.

```sh
npm ci
npx playwright install chromium
npm test
```

## Generate draft cases with Gemini

The generator reads user stories from `stories/todo.md` and calls the Gemini Developer API using a free-tier API key. It uses the REST API and Node's built-in `fetch`, so no AI SDK is required.

1. Set `GEMINI_API_KEY` in your shell from a key you already have. Never commit or paste it into a file in this repository.
2. Run `npm run generate`.
3. Inspect every case in `generated-cases.json`; generated tests are drafts, not trusted assertions. Update `reviewed` to `true` only after review.
4. Run `npm test` to check the cases against the demo site.

The generator will not replace an existing case file unless you pass `--force` deliberately. Example: `node scripts/generate-cases.js --force`.

## Decisions and limits

- Playwright runs Chromium against a public demo site. A network outage or a change to the demo can make the browser suite fail.
- The checked-in cases are reviewed and run offline from the AI provider. CI uses these fixed cases and needs no secret.
- Gemini output is untrusted: the generator validates JSON shape and allowed actions, but a person must review meaning and coverage before running it.
- The free tier has provider-defined limits and availability. This project does not configure billing or make paid requests intentionally.
- The tests cover basic add, complete, filter, and clear-completed flows; they are an example, not a complete QA plan.
