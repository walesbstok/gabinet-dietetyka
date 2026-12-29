import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatWeight } from '../src/lib/formatWeight.js';

test('formatWeight: dwie cyfry po przecinku i polski separator', () => {
  assert.equal(formatWeight(72.5), '72,50');
  assert.equal(formatWeight(72), '72,00');
  assert.equal(formatWeight(72.567), '72,57');
  assert.equal(formatWeight(72.564), '72,56');
  assert.equal(formatWeight(-1.234), '-1,23');
  assert.equal(formatWeight(0), '0,00');
});

test('formatWeight: brak wartości', () => {
  assert.equal(formatWeight(undefined), '—');
  assert.equal(formatWeight(null), '—');
  assert.equal(formatWeight(NaN), '—');
});
