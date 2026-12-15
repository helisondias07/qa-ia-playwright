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
2. Before each request, check the [official model pricing](https://ai.google.dev/gemini-api/docs/pricing) and confirm the selected AI Studio project shows **Free tier**. This generator is locked to `gemini-3.5-flash-lite` Standard, whose current Free Tier input and output prices are listed as free of charge. It rejects model overrides and requires an explicit confirmation flag; it never configures billing.
3. Run `npm run generate -- --force --confirm-free-tier`. `--force` is required to replace an existing case file.
4. Review every case against the stories. Keep `reviewed` false until a human has checked the cases, then record the reviewer, decision, review time, and matching `generated-cases.json` SHA-256 in `generation-audit.json`.
5. Run `npm test`. The suite refuses to run unless the human review is recorded and its hash matches the case file.

The generator records the model, timestamp, story/prompt/response hashes, HTTP status, schema result, and a redacted free-tier check in `generation-audit.json`. It does not save the API key, request headers, project ID, or raw response.

## Decisions and limits

- Playwright runs Chromium against a public demo. A network outage or a change to the demo can make browser tests fail.
- CI runs the fixed, human-reviewed cases and needs no AI key.
- Gemini output is untrusted. The generator validates the structure, `filter.value`, and `expectCount.count` (integer from 0 through 1,000), but a human must review meaning and coverage.
- Google applies model- and project-specific rate limits. Check the [official rate-limit page](https://ai.google.dev/gemini-api/docs/rate-limits) and the selected project's AI Studio usage before running. If a limit or free quota is exhausted, the API may return HTTP 429; this command stops, does not retry, and does not switch to a paid model. Run it again manually only after checking the project's tier and quota. Free-tier pricing applies only while the selected project remains on Free tier; the tool cannot detect a later billing-tier change, so the operator must confirm the current tier before every request.
- The tests cover basic add, complete, filter, and clear-completed flows. They are an example, not a complete QA plan.
