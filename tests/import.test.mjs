import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildImportPreview, parseCsv, parseDateTime } from '../src/lib/importGmon.js';

// Dane w 100% syntetyczne — format jak eksport GMON/Tanita, bez prawdziwych osób.
const patients = [
  { 'ID pacjenta': '101', Nazwisko: 'Testowa', Imię: 'Anna', Płeć: 'F', 'Data urodzenia': '1990-05-10', 'Data dodania do GMON': '2024-01-15 10:00' },
  { 'ID pacjenta': 'A9999', Nazwisko: '', Imię: 'Piotr', Płeć: 'M', 'Data urodzenia': '2015-03-01' },
  { 'ID pacjenta': '202', Nazwisko: 'Stary', Imię: 'Jan', Płeć: 'M', 'Data urodzenia': '1970-01-01' },
];
const measurements = [
  {
    'ID pacjenta': '101', 'Nr pacjenta': 7, 'Data pomiaru': '2026-12-01 09:30',
    'Wiek (lata)': 36, 'Wzrost (cm)': 168, 'Masa ciała (kg)': 70.5, 'Ubranie (kg)': 0, BMI: 25.0,
    'Tkanka tłuszczowa (%)': 30.1, 'Tkanka tłuszczowa (kg)': 21.2, 'Masa mięśniowa (kg)': 46.0,
    'Tłuszcz trzewny (poziom)': 6, 'Masa kostna (kg)': 2.4, 'Masa beztłuszczowa (kg)': 49.3,
    'Woda w organizmie (kg)': 34.0, 'BMR (kcal)': 5860, 'Wiek metaboliczny': 38,
    'Ocena budowy ciała': 5, 'Impedancja (Ω)': 520.5, 'Kąt fazowy (°)': 5.4, 'Model wagi': 'MC-580',
    'Prawa noga – tłuszcz (%)': 32.0, 'Prawa noga – tłuszcz (kg)': 4.1,
    'Prawa noga – masa beztłuszczowa (kg)': 8.0, 'Prawa noga – mięśnie (kg)': 7.6,
    'Prawa noga – impedancja (Ω)': 240.0, 'Tułów – tłuszcz (%)': 28.0, 'Tułów – tłuszcz (kg)': 9.0,
  },
  {
    'ID pacjenta': 'A9999', 'Nr pacjenta': 8, 'Data pomiaru': '2026-11-01 10:00',
    'Masa ciała (kg)': 45.0, 'Wzrost (cm)': 155,
    // nieletni: brak tłuszczu trzewnego / wieku metabolicznego — pole opcjonalne
  },
  {
    'ID pacjenta': '202', 'Nr pacjenta': 9, 'Data pomiaru': '2021-06-01 10:00',
    'Masa ciała (kg)': 90.0, 'Wzrost (cm)': 180,
  },
];
const now = new Date('2026-12-29T12:00:00');

test('podgląd: nowi pacjenci, externalId jako tekst, status historyczny', () => {
  const p = buildImportPreview(patients, measurements, [], [], { now });
  assert.equal(p.stats.patientsNew, 3);
  assert.equal(p.stats.measurementsNew, 3);
  assert.equal(p.errors.length, 0);
  const anna = p.patientsToCreate.find(x => x.externalId === '101');
  assert.equal(anna.gender, 'K');
  assert.equal(anna.birthDate, '1990-05-10');
  assert.equal(anna.age, 36);
  assert.equal(anna.externalNumber, '7');
  assert.equal(anna.status, 'active');
  assert.equal(anna.startingWeight, 70.5);
  assert.equal(anna.height, 168);
  const piotr = p.patientsToCreate.find(x => x.externalId === 'A9999');
  assert.equal(piotr.needsCompletion, true);
  const jan = p.patientsToCreate.find(x => x.externalId === '202');
  assert.equal(jan.status, 'completed'); // ostatni pomiar 2021
});

test('pomiar Tanita: pola składu ciała, segmenty, BMR kJ->kcal', () => {
  const p = buildImportPreview(patients, measurements, [], [], { now });
  const m = p.measurementsToCreate.find(x => x.externalId === '101');
  assert.equal(m.bodyFatPercent, 30.1);
  assert.equal(m.muscleMassKg, 46.0);
  assert.equal(m.visceralFatLevel, 6);
  assert.equal(m.bmrKj, 5860);
  assert.equal(m.bmrKcal, Math.round(5860 / 4.184));
  assert.equal(m.segments.rightLeg.fatPercent, 32.0);
  assert.equal(m.segments.rightLeg.fatKg, 4.1);
  assert.equal(m.segments.rightLeg.impedanceOhm, 240.0);
  assert.equal(m.segments.trunk.fatPercent, 28.0);
  assert.equal(m.source, 'gmon-tanita');
  assert.equal(m.deviceModel, 'MC-580');
  assert.ok(p.warnings.some(w => w.includes('kJ')));
});

test('deduplikacja: istniejący pacjent i pomiar nie dublują się', () => {
  const existingPatients = [{ id: 'uuid-101', externalId: '101', externalSource: 'gmon' }];
  const existingMeasurements = [
    { patientId: 'uuid-101', measuredAt: '2026-12-01T09:30:00', date: '2026-12-01', source: 'gmon-tanita' },
  ];
  const p = buildImportPreview(patients, measurements, existingPatients, existingMeasurements, { now });
  assert.equal(p.patientsExisting, 1);
  assert.equal(p.stats.patientsNew, 2);
  assert.equal(p.measurementsDuplicate, 1);
  assert.equal(p.stats.measurementsNew, 2);
});

test('duplikat w pliku i pomiar bez karty = błąd/duplikat, nie zgadywanie', () => {
  const dup = [...measurements, measurements[0],
    { 'ID pacjenta': '999', 'Data pomiaru': '2026-12-02 10:00', 'Masa ciała (kg)': 80 }];
  const p = buildImportPreview(patients, dup, [], [], { now });
  assert.equal(p.measurementsDuplicate, 1);
  assert.ok(p.errors.some(e => e.includes('999')));
});

test('CSV z separatorem ; i przecinkiem dziesiętnym', () => {
  const rows = parseCsv('ID pacjenta;Data pomiaru;Masa ciała (kg)\n101;2026-12-01 09:30;70,5\n');
  assert.equal(rows.length, 1);
  const p = buildImportPreview(patients, rows, [], [], { now });
  assert.equal(p.measurementsToCreate[0].weight, 70.5);
});

test('daty: Excel serial, polski format, ISO z godziną', () => {
  assert.equal(parseDateTime('01.12.2026 09:30').iso, '2026-12-01T09:30:00');
  assert.equal(parseDateTime(new Date(2026, 11, 1, 9, 30)).date, '2026-12-01');
  assert.equal(parseDateTime(46327).date, '2026-11-01');
});

test('wybór pacjentów: tylko zaznaczona osoba i jej pomiary', async () => {
  const { filterImportPreview, patientMatchesQuery } = await import('../src/lib/importGmon.js');
  const p = buildImportPreview(patients, measurements, [], [], { now });
  assert.equal(p.filePatients.length, 3);
  const one = filterImportPreview(p, new Set(['101']));
  assert.equal(one.stats.patientsNew, 1);
  assert.equal(one.stats.measurementsNew, 1);
  assert.equal(one.patientsToCreate[0].externalId, '101');
  assert.ok(one.measurementsToCreate.every(m => m.externalId === '101'));
  const none = filterImportPreview(p, new Set());
  assert.equal(none.stats.patientsNew, 0);
  assert.equal(none.stats.measurementsNew, 0);
  assert.equal(filterImportPreview(p, null), p); // null = wszyscy
  // wyszukiwarka: nazwisko bez ogonków i numer klienta
  const anna = p.filePatients.find(fp => fp.externalId === '101');
  assert.ok(patientMatchesQuery(anna, 'testowa'));
  assert.ok(patientMatchesQuery(anna, '101'));
  assert.ok(!patientMatchesQuery(anna, 'stary'));
});

test('dietetyk docelowy: deduplikacja external_id w obrębie dietetyka', () => {
  const existing = [
    { id: 'uuid-a', externalId: '101', externalSource: 'gmon', dietetykId: 'dietetyk-1' },
  ];
  const existingMeas = [
    { patientId: 'uuid-a', measuredAt: '2026-12-01T09:30:00', date: '2026-12-01', source: 'gmon-tanita' },
  ];
  // Import do dietetyka-1: Anna już istnieje, jej pomiar to duplikat.
  const same = buildImportPreview(patients, measurements, existing, existingMeas,
    { now, targetDietitianId: 'dietetyk-1' });
  assert.equal(same.patientsExisting, 1);
  assert.equal(same.stats.patientsNew, 2);
  assert.equal(same.filePatients.find(fp => fp.externalId === '101').existing, true);
  assert.equal(same.measurementsDuplicate, 1);
  // Import do dietetyka-2: ta sama osoba jest nowa u tego dietetyka.
  const other = buildImportPreview(patients, measurements, existing, existingMeas,
    { now, targetDietitianId: 'dietetyk-2' });
  assert.equal(other.patientsExisting, 0);
  assert.equal(other.stats.patientsNew, 3);
  assert.equal(other.stats.measurementsNew, 3);
});
