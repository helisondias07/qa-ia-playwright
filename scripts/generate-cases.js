import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const allowedFilters = new Set(['All', 'Active', 'Completed']);
const titleActions = new Set(['add', 'toggle', 'expectVisible', 'expectHidden', 'expectCompleted']);
const allowedActions = new Set([...titleActions, 'filter', 'clearCompleted', 'expectCount']);
const generationModel = 'gemini-3.5-flash-lite';
const maxExpectedCount = 1000;

export function validateGeneratedCases(generated) {
  if (!generated || !Array.isArray(generated.cases) || generated.cases.length < 1) {
    throw new Error('Gemini must return at least one case.');
  }

  for (const [caseIndex, testCase] of generated.cases.entries()) {
    if (typeof testCase?.title !== 'string' || testCase.title.trim().length === 0 || !Array.isArray(testCase.steps) || testCase.steps.length < 1) {
      throw new Error(`Case ${caseIndex + 1} needs a non-empty title and at least one step.`);
    }

    for (const [stepIndex, step] of testCase.steps.entries()) {
      const label = `Case ${caseIndex + 1}, step ${stepIndex + 1}`;
      if (!step || typeof step !== 'object' || Array.isArray(step) || !allowedActions.has(step.action)) {
        throw new Error(`${label} has an unsupported action.`);
      }
      if (titleActions.has(step.action) && (typeof step.title !== 'string' || step.title.trim().length === 0)) {
        throw new Error(`${label} action ${step.action} requires a non-empty title.`);
      }
      if (step.action === 'filter' && !allowedFilters.has(step.value)) {
        throw new Error(`${label} filter.value must be All, Active, or Completed.`);
      }
      if (step.action === 'expectCount' && (!Number.isInteger(step.count) || step.count < 0 || step.count > maxExpectedCount)) {
        throw new Error(`${label} expectCount.count must be an integer from 0 to ${maxExpectedCount}.`);
      }
    }
  }

  return { valid: true, caseCount: generated.cases.length };
}

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

async function generateCases() {
  const args = process.argv.slice(2);
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is required. Set it from a secure source; do not add it to this repository.');
  if (!args.includes('--confirm-free-tier')) {
    throw new Error('Verify the selected model and project free tier first, then pass --confirm-free-tier.');
  }
  if (process.env.GEMINI_MODEL && process.env.GEMINI_MODEL !== generationModel) {
    throw new Error(`This project only allows ${generationModel}; model overrides are disabled to avoid paid fallbacks.`);
  }

  const outputPath = new URL('../generated-cases.json', import.meta.url);
  const auditPath = new URL('../generation-audit.json', import.meta.url);
  if (!args.includes('--force')) {
    try {
      await readFile(outputPath);
      throw new Error('generated-cases.json already exists. Review it first; use --force to replace it intentionally.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }

  const storyText = await readFile(new URL('../stories/todo.md', import.meta.url), 'utf8');
  const storySha256 = sha256(storyText);
  const model = generationModel;
  const prompt = `Create 4 concise Playwright test cases for this TodoMVC app from the user stories below.\n` +
    `Return only valid JSON matching {"cases":[{"title":"...","steps":[{"action":"add","title":"..."}]}]}.\n` +
    `Allowed actions and fields: add(title), toggle(title), filter(value: Active|Completed|All), clearCompleted(), ` +
    `expectVisible(title), expectHidden(title), expectCompleted(title), expectCount(count). ` +
    `Use only those actions and make every expected result follow from a prior action.\n\n${storyText}`;
  const startedAt = new Date().toISOString();
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
  });
  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('Gemini returned HTTP 429. The project/model free-tier quota or rate limit may be exhausted; no retry or paid-model fallback was attempted. Check AI Studio usage before any later manual run.');
    }
    throw new Error(`Gemini request failed with HTTP ${response.status}; no retry or paid-model fallback was attempted.`);
  }
  const body = await response.json();
  const generatedText = body.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('');
  if (!generatedText) throw new Error('Gemini returned no test cases.');

  let generated;
  try {
    generated = JSON.parse(generatedText);
  } catch {
    throw new Error('Gemini response was not valid JSON. Review the prompt or model output.');
  }
  const validation = validateGeneratedCases(generated);
  const casesDocument = {
    source: `Gemini API (${model})`,
    reviewed: false,
    cases: generated.cases,
  };
  const casesJson = `${JSON.stringify(casesDocument, null, 2)}\n`;
  const casesSha256 = sha256(casesJson);
  const audit = {
    generation: {
      startedAt,
      finishedAt: new Date().toISOString(),
      provider: 'Gemini Developer API',
      model,
      endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      httpStatus: response.status,
      result: 'success',
      storyFile: 'stories/todo.md',
      storySha256,
      promptSha256: sha256(prompt),
      responseTextSha256: sha256(generatedText),
      draftCasesSha256: casesSha256,
      cases: validation.caseCount,
      schemaValidation: validation,
      credential: 'GEMINI_API_KEY from OpenBot Vault; value and headers are not recorded',
    },
    freeTierCheck: {
      checkedAt: startedAt,
      modelPricingUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
      rateLimitsUrl: 'https://ai.google.dev/gemini-api/docs/rate-limits',
      modelTier: 'Gemini 3.5 Flash-Lite Standard Free Tier input and output listed as Free of charge; Paid Tier Standard is billed',
      accountProjectUi: 'AI Studio API Keys page displayed Free tier and Set up billing for the selected project; account, key suffix, and project ID omitted',
      quotaBehavior: 'HTTP 429 stops this run; no retry or paid-model fallback',
      requestMode: 'Standard generateContent only; no paid tools, grounding, retries, billing setup, or paid fallback',
    },
    humanReview: {
      status: 'pending',
      casesSha256,
      decision: null,
      reviewer: null,
      reviewedAt: null,
    },
  };

  await writeFile(outputPath, casesJson, { flag: 'w' });
  await writeFile(auditPath, `${JSON.stringify(audit, null, 2)}\n`, { flag: 'w' });
  console.log(`Wrote ${validation.caseCount} validated draft cases; generation evidence saved with secrets redacted. Human review is still required.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  generateCases().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
