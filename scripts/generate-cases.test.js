import assert from 'node:assert/strict';
import test from 'node:test';
import { validateGeneratedCases } from './generate-cases.js';

const payload = (...steps) => ({ cases: [{ title: 'Valid case', steps }] });

test('accepts valid filter values and non-negative integer counts', () => {
  assert.deepEqual(validateGeneratedCases(payload(
    { action: 'filter', value: 'Active' },
    { action: 'expectCount', count: 0 },
  )), { valid: true, caseCount: 1 });
});

test('rejects a filter step with no value', () => {
  assert.throws(() => validateGeneratedCases(payload({ action: 'filter' })), /filter\.value/);
});

test('rejects unsupported filter values', () => {
  for (const value of ['', 'active', 'Archived', null]) {
    assert.throws(() => validateGeneratedCases(payload({ action: 'filter', value })), /filter\.value/);
  }
});

test('rejects expectCount with no count', () => {
  assert.throws(() => validateGeneratedCases(payload({ action: 'expectCount' })), /expectCount\.count/);
});

test('rejects negative, fractional, and string counts', () => {
  for (const count of [-1, 1.5, '2', null]) {
    assert.throws(() => validateGeneratedCases(payload({ action: 'expectCount', count })), /expectCount\.count/);
  }
});

test('accepts zero as a valid count', () => {
  assert.deepEqual(validateGeneratedCases(payload({ action: 'expectCount', count: 0 })), { valid: true, caseCount: 1 });
});