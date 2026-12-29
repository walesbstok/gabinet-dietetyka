import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decyzjaInstalacji } from '../src/lib/pwa.ts';
const baza = { zainstalowana:false, niePokazuj:false, ostatniePokazanie:0, teraz:1e12, maPrompt:true, ios:false };
test('zainstalowana: nie pokazuj', () => assert.equal(decyzjaInstalacji({...baza, zainstalowana:true}).pokaz, false));
test('nie pokazuj wiecej: nie pokazuj mimo braku instalacji', () => assert.equal(decyzjaInstalacji({...baza, niePokazuj:true}).pokaz, false));
test('pozniej: cisza przez dobe, potem znow', () => {
  assert.equal(decyzjaInstalacji({...baza, ostatniePokazanie:baza.teraz-3600e3}).powod, 'pozniej');
  assert.equal(decyzjaInstalacji({...baza, ostatniePokazanie:baza.teraz-25*3600e3}).pokaz, true);
});
test('prompt: pokaz instalacje', () => assert.deepEqual(decyzjaInstalacji(baza), {pokaz:true, tryb:'prompt', powod:null}));
test('iOS: instrukcja', () => assert.equal(decyzjaInstalacji({...baza, maPrompt:false, ios:true}).tryb, 'ios'));
test('desktop bez promptu: nie pokazuj', () => assert.equal(decyzjaInstalacji({...baza, maPrompt:false}).powod, 'brak-promptu'));
