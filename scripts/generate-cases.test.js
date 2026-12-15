import assert from 'node:assert/strict';
import test from 'node:test';
import { validateGeneratedCases } from './generate-cases.js';

const payload = (...steps) => ({ cases: [{ title: 'Valid case', steps }] });

test('accepts every supported filter value and bounded integer counts', () => {
  for (const value of ['All', 'Active', 'Completed']) {
    assert.deepEqual(validateGeneratedCases(payload({ action: 'filter', value })), { valid: true, caseCount: 1 });
  }
  for (const count of [0, 1000]) {
    assert.deepEqual(validateGeneratedCases(payload({ action: 'expectCount', count })), { valid: true, caseCount: 1 });
  }
});

test('rejects a filter step with no value', () => {
  assert.throws(() => validateGeneratedCases(payload({ action: 'filter' })), /filter\.value/);
});

test('rejects unsupported or wrong-type filter values', () => {
  for (const value of ['', 'active', 'Archived', null, 1, false, {}]) {
    assert.throws(() => validateGeneratedCases(payload({ action: 'filter', value })), /filter\.value/);
  }
});

test('rejects expectCount with no count', () => {
  assert.throws(() => validateGeneratedCases(payload({ action: 'expectCount' })), /expectCount\.count/);
});

test('rejects negative, oversized, fractional, and wrong-type counts', () => {
  for (const count of [-1, 1001, 1.5, '2', null, false, {}]) {
    assert.throws(() => validateGeneratedCases(payload({ action: 'expectCount', count })), /expectCount\.count/);
  }
});
