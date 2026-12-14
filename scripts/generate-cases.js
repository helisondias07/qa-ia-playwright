import { readFile, writeFile } from 'node:fs/promises';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  throw new Error('GEMINI_API_KEY is required. Set it in your shell; do not add it to this repository.');
}

const outputPath = new URL('../generated-cases.json', import.meta.url);
if (process.argv.includes('--check-only') === false) {
  try {
    await readFile(outputPath);
    if (!process.argv.includes('--force')) {
      throw new Error('generated-cases.json already exists. Review it first; use --force to replace it intentionally.');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

const storyText = await readFile(new URL('../stories/todo.md', import.meta.url), 'utf8');
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const prompt = `Create 4 concise Playwright test cases for this TodoMVC app from the user stories below.\n` +
  `Return only valid JSON matching {"cases":[{"title":"...","steps":[{"action":"add","title":"..."}]}]}.\n` +
  `Allowed actions and fields: add(title), toggle(title), filter(value: Active|Completed|All), clearCompleted(), ` +
  `expectVisible(title), expectHidden(title), expectCompleted(title), expectCount(count). ` +
  `Use only those actions and make every expected result follow from a prior action.\n\n${storyText}`;

const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
  body: JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
  }),
});
const body = await response.json();
if (!response.ok) {
  throw new Error(`Gemini request failed (${response.status}): ${body.error?.message || 'unknown API error'}`);
}
const generatedText = body.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('');
if (!generatedText) throw new Error('Gemini returned no test cases.');

let generated;
try {
  generated = JSON.parse(generatedText);
} catch {
  throw new Error('Gemini response was not valid JSON. Review the prompt or model output.');
}
const allowed = new Set(['add', 'toggle', 'filter', 'clearCompleted', 'expectVisible', 'expectHidden', 'expectCompleted', 'expectCount']);
if (!Array.isArray(generated.cases) || generated.cases.length < 1) throw new Error('Gemini returned no cases.');
for (const testCase of generated.cases) {
  if (typeof testCase.title !== 'string' || !Array.isArray(testCase.steps) || testCase.steps.length < 1) {
    throw new Error('A generated case is missing a title or steps.');
  }
  for (const step of testCase.steps) {
    if (!allowed.has(step.action)) throw new Error(`Unsupported action in model output: ${step.action}`);
    if (['add', 'toggle', 'expectVisible', 'expectHidden', 'expectCompleted'].includes(step.action) && typeof step.title !== 'string') {
      throw new Error(`Action ${step.action} requires a title.`);
    }
  }
}

if (process.argv.includes('--check-only')) {
  console.log(`Generated ${generated.cases.length} cases; schema checks passed. Review them before use.`);
} else {
  await writeFile(outputPath, `${JSON.stringify({ source: `Gemini API (${model})`, reviewed: false, cases: generated.cases }, null, 2)}\n`, { flag: 'w' });
  console.log(`Wrote ${generated.cases.length} cases. Inspect generated-cases.json, set reviewed=true only after checking them, then run npm test.`);
}

