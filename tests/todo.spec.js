import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const casesContent = await readFile(new URL('../generated-cases.json', import.meta.url));
const { reviewed, cases } = JSON.parse(casesContent.toString('utf8'));
const generationAudit = JSON.parse(await readFile(new URL('../generation-audit.json', import.meta.url), 'utf8'));
const casesSha256 = createHash('sha256').update(casesContent).digest('hex');
const humanReview = generationAudit.humanReview;
if (!reviewed || humanReview?.status !== 'approved' || !humanReview.reviewer || !humanReview.decision || !humanReview.reviewedAt || humanReview.casesSha256 !== casesSha256) {
  throw new Error('Human review approval must be recorded and match the generated-cases.json hash before tests run.');
}

for (const testCase of cases) {
  test(testCase.title, async ({ page }) => {
    await page.goto('./');

    for (const step of testCase.steps) {
      const todo = page.locator('.todo-list li').filter({ hasText: step.title ?? '' });

      switch (step.action) {
        case 'add':
          await page.getByPlaceholder('What needs to be done?').fill(step.title);
          await page.getByPlaceholder('What needs to be done?').press('Enter');
          break;
        case 'toggle':
          await todo.locator('.toggle').check();
          break;
        case 'filter':
          await page.getByRole('link', { name: step.value, exact: true }).click();
          break;
        case 'clearCompleted':
          await page.getByRole('button', { name: 'Clear completed' }).click();
          break;
        case 'expectVisible':
          await expect(todo).toBeVisible();
          break;
        case 'expectHidden':
          await expect(todo).toBeHidden();
          break;
        case 'expectCompleted':
          await expect(todo).toHaveClass(/completed/);
          break;
        case 'expectCount':
          await expect(page.locator('.todo-list li')).toHaveCount(step.count);
          break;
        default:
          throw new Error(`Unsupported generated action: ${step.action}`);
      }
    }
  });
}
