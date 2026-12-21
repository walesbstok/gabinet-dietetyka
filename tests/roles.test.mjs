// Testy czystej logiki ról (src/lib/roles.ts). Uruchom: npm test
// (Node 22+ czyta TypeScript przez type stripping; bez dodatkowych zależności.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  widokDlaProfilu,
  jestAdminem,
  jestAktywnymDietetykiem,
  jestPacjentem,
  statusPoRejestracji,
} from '../src/lib/roles.ts';

test('admin aktywny widzi gabinet i jest aktywnym dietetykiem', () => {
  const p = { rola: 'admin', status: 'active' };
  assert.equal(widokDlaProfilu(p), 'gabinet');
  assert.equal(jestAdminem(p), true);
  assert.equal(jestAktywnymDietetykiem(p), true);
  assert.equal(jestPacjentem(p), false);
});

test('dietetyk pending czeka na zatwierdzenie', () => {
  const p = { rola: 'dietetyk', status: 'pending' };
  assert.equal(widokDlaProfilu(p), 'oczekiwanie');
  assert.equal(jestAktywnymDietetykiem(p), false);
});

test('dietetyk aktywny widzi gabinet, ale nie jest adminem', () => {
  const p = { rola: 'dietetyk', status: 'active' };
  assert.equal(widokDlaProfilu(p), 'gabinet');
  assert.equal(jestAdminem(p), false);
});

test('pacjent aktywny widzi widok pacjenta', () => {
  const p = { rola: 'pacjent', status: 'active' };
  assert.equal(widokDlaProfilu(p), 'pacjent');
  assert.equal(jestPacjentem(p), true);
  assert.equal(jestAktywnymDietetykiem(p), false);
});

test('brak profilu -> ekran braku profilu', () => {
  assert.equal(widokDlaProfilu(null), 'brak-profilu');
  assert.equal(widokDlaProfilu(undefined), 'brak-profilu');
});

test('rejestracja: pacjent active, dietetyk pending, admin niedostępny', () => {
  assert.deepEqual(statusPoRejestracji('pacjent'), { rola: 'pacjent', status: 'active' });
  assert.deepEqual(statusPoRejestracji('dietetyk'), { rola: 'dietetyk', status: 'pending' });
  // Próba wstrzyknięcia roli admin kończy się zwykłym kontem pacjenta.
  assert.deepEqual(statusPoRejestracji('admin'), { rola: 'pacjent', status: 'active' });
  assert.deepEqual(statusPoRejestracji('cokolwiek'), { rola: 'pacjent', status: 'active' });
});
