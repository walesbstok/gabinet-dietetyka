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
  mozeZatwierdzacKonta,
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

test('rejestracja: pacjent i dietetyk pending, admin niedostępny', () => {
  assert.deepEqual(statusPoRejestracji('pacjent'), { rola: 'pacjent', status: 'pending' });
  assert.deepEqual(statusPoRejestracji('dietetyk'), { rola: 'dietetyk', status: 'pending' });
  // Próba wstrzyknięcia roli admin kończy się zwykłym kontem pacjenta (pending).
  assert.deepEqual(statusPoRejestracji('admin'), { rola: 'pacjent', status: 'pending' });
  assert.deepEqual(statusPoRejestracji('cokolwiek'), { rola: 'pacjent', status: 'pending' });
});

test('pacjent pending czeka na zatwierdzenie i nic nie widzi', () => {
  const p = { rola: 'pacjent', status: 'pending' };
  assert.equal(widokDlaProfilu(p), 'oczekiwanie');
  assert.equal(jestPacjentem(p), false);
});

test('zatwierdzać konta może admin i aktywny dietetyk, nie pacjent ani pending', () => {
  assert.equal(mozeZatwierdzacKonta({ rola: 'admin', status: 'active' }), true);
  assert.equal(mozeZatwierdzacKonta({ rola: 'dietetyk', status: 'active' }), true);
  assert.equal(mozeZatwierdzacKonta({ rola: 'dietetyk', status: 'pending' }), false);
  assert.equal(mozeZatwierdzacKonta({ rola: 'pacjent', status: 'active' }), false);
  assert.equal(mozeZatwierdzacKonta(null), false);
});
