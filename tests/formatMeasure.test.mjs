import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMeasure } from '../src/lib/formatMeasure.js';
import { formatWeight } from '../src/lib/formatWeight.js';

test('formatMeasure: dwie cyfry po przecinku i polski separator', () => {
  assert.equal(formatMeasure(72.5), '72,50');
  assert.equal(formatMeasure(72), '72,00');
  assert.equal(formatMeasure(24.567), '24,57');
  assert.equal(formatMeasure(24.564), '24,56');
  assert.equal(formatMeasure(0.1), '0,10');
  assert.equal(formatMeasure(-1.234), '-1,23');
  assert.equal(formatMeasure(0), '0,00');
  assert.equal(formatMeasure(1800), '1800,00');
});

test('formatMeasure: brak wartości', () => {
  assert.equal(formatMeasure(undefined), '—');
  assert.equal(formatMeasure(null), '—');
  assert.equal(formatMeasure(''), '—');
  assert.equal(formatMeasure(NaN), '—');
  assert.equal(formatMeasure(Infinity), '—');
});

test('formatWeight: alias zgodności wstecznej', () => {
  assert.equal(formatWeight(72.5), formatMeasure(72.5));
});
