# AI-assisted QA with Playwright

A small example that runs reviewed browser tests against the public [Playwright TodoMVC demo](https://demo.playwright.dev/todomvc). Test cases are stored as JSON, so CI does not need an AI key or call an AI service.

## Run locally

Requirements: Node.js 22 or newer.

```sh
npm ci
npx playwright install chromium
npm test
```

`npm test` first runs the schema checks for AI output, then the browser tests.

## Generate draft cases with Gemini

The generator reads `stories/todo.md` and calls the Gemini Developer API with Node's built-in `fetch`; it needs no AI SDK.

1. Set `GEMINI_API_KEY` from a secure source. Never commit it or paste it into repository files.
2. Before a request, check the [official model pricing](https://ai.google.dev/gemini-api/docs/pricing) and confirm the selected AI Studio project shows **Free tier**. The command requires an explicit confirmation flag and never configures billing.
3. Run `npm run generate -- --force --confirm-free-tier`. `--force` is required to replace an existing case file.
4. Review every case against the stories. Keep `reviewed` false until a human has checked the cases, then record the reviewer, decision, review time, and matching `generated-cases.json` SHA-256 in `generation-audit.json`.
5. Run `npm test`. The suite refuses to run unless the human review is recorded and its hash matches the case file.

The generator records the model, timestamp, story/prompt/response hashes, HTTP status, schema result, and a redacted free-tier check in `generation-audit.json`. It does not save the API key, request headers, or raw response.

## Decisions and limits

- Playwright runs Chromium against a public demo. A network outage or a change to the demo can make browser tests fail.
- CI runs the fixed, human-reviewed cases and needs no AI key.
- Gemini output is untrusted. The generator validates the structure and allowed field values, but a human must review meaning and coverage.
- Free-tier access and quotas depend on Google and the selected account/project. The generator requires an explicit free-tier confirmation; this project does not configure paid billing.
- The tests cover basic add, complete, filter, and clear-completed flows. They are an example, not a complete QA plan.