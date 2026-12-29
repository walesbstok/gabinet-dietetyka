// Import pacjentów i pomiarów GMON/Tanita — czysta logika (bez React/Supabase),
// testowalna w Node. Plik jest parsowany lokalnie w przeglądarce; tu trafiają
// już wiersze jako obiekty { nagłówek: wartość }.

export const EXTERNAL_SOURCE = 'gmon';
export const MEASUREMENT_SOURCE = 'gmon-tanita';

const DIACRITICS = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' };

export function normalizeHeader(h) {
  return String(h ?? '')
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, c => DIACRITICS[c] ?? c)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function rowMap(row) {
  const map = new Map();
  for (const [k, v] of Object.entries(row ?? {})) map.set(normalizeHeader(k), v);
  return map;
}

const get = (map, ...names) => {
  for (const n of names) {
    const v = map.get(normalizeHeader(n));
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return undefined;
};

export function parseNumber(v) {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  const n = Number(String(v).trim().replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

const pad = n => String(n).padStart(2, '0');

/** Data z Excela (Date / numer seryjny / tekst) -> { date: 'YYYY-MM-DD', iso } */
export function parseDateTime(v) {
  if (v === undefined || v === null || v === '') return undefined;
  let d;
  if (v instanceof Date) d = v;
  else if (typeof v === 'number') {
    // numer seryjny Excela (dni od 1899-12-30)
    d = new Date(Math.round((v - 25569) * 86400 * 1000));
    if (Number.isNaN(d.getTime())) return undefined;
    const iso = d.toISOString();
    return { date: iso.slice(0, 10), iso };
  } else {
    const s = String(v).trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s)
      || (() => {
        const p = /^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
        return p ? [p[0], p[3], pad(p[2]), pad(p[1]), p[4], p[5], p[6]] : null;
      })();
    if (!m) return undefined;
    const [, y, mo, da, hh = '00', mm = '00', ss = '00'] = m;
    d = new Date(Number(y), Number(mo) - 1, Number(da), Number(hh), Number(mm), Number(ss));
    if (Number.isNaN(d.getTime())) return undefined;
  }
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const iso = `${date}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return { date, iso };
}

export function ageFromBirthDate(birthDate, at = new Date()) {
  if (!birthDate) return undefined;
  const p = parseDateTime(birthDate);
  if (!p) return undefined;
  const [y, m, d] = p.date.split('-').map(Number);
  let age = at.getFullYear() - y;
  if (at.getMonth() + 1 < m || (at.getMonth() + 1 === m && at.getDate() < d)) age -= 1;
  return age >= 0 && age <= 130 ? age : undefined;
}

/** Prosty parser CSV (separator ; lub , wykrywany z nagłówka, cudzysłowy). */
export function parseCsv(text) {
  const clean = String(text).replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/;/g) ?? []).length >= (firstLine.match(/,/g) ?? []).length ? ';' : ',';
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (inQuotes) {
      if (c === '"') {
        if (clean[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === sep) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(f => f.trim() !== '')) rows.push(row);
  if (rows.length === 0) return [];
  const headers = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));
}

const SEGMENTS = [
  ['rightLeg', 'prawa noga'],
  ['leftLeg', 'lewa noga'],
  ['rightArm', 'prawa reka'],
  ['leftArm', 'lewa reka'],
  ['trunk', 'tulow'],
];

function segmentFrom(map, label) {
  // Nagłówki segmentów w pliku, np. "Prawa noga – tłuszcz (%)" — szukamy po
  // znormalizowanym nagłówku zawierającym nazwę segmentu i rodzaj wartości.
  const seg = {};
  for (const [header, value] of map.entries()) {
    if (!header.includes(label)) continue;
    const n = parseNumber(value);
    if (n === undefined) continue;
    if (header.includes('beztluszczowa')) seg.fatFreeMassKg = n;
    else if (header.includes('tluszcz') && header.endsWith(' tluszcz')) seg.fatPercent = n;
    else if (header.includes('tluszcz')) seg.fatKg = n;
    else if (header.includes('miesnie') || header.includes('miesniowa')) seg.muscleMassKg = n;
    else if (header.includes('impedancja')) seg.impedanceOhm = n;
  }
  return Object.keys(seg).length ? seg : undefined;
}

function measurementFromRow(row, bmrUnit, errors, rowNo) {
  const map = rowMap(row);
  const externalId = String(get(map, 'ID pacjenta') ?? '').trim();
  const when = parseDateTime(get(map, 'Data pomiaru'));
  const weight = parseNumber(get(map, 'Masa ciała (kg)', 'Masa ciala (kg)', 'Masa ciała', 'Waga (kg)'));
  if (!externalId) { errors.push(`Pomiary wiersz ${rowNo}: brak ID pacjenta`); return null; }
  if (!when) { errors.push(`Pomiary wiersz ${rowNo} (ID ${externalId}): nieprawidłowa data pomiaru`); return null; }
  if (weight === undefined || weight <= 0 || weight > 400) {
    errors.push(`Pomiary wiersz ${rowNo} (ID ${externalId}): nieprawidłowa masa ciała`);
    return null;
  }
  const num = (...names) => parseNumber(get(map, ...names));
  const m = {
    externalId,
    date: when.date,
    measuredAt: when.iso,
    weight,
    heightCm: num('Wzrost (cm)', 'Wzrost'),
    clothingKg: num('Ubranie (kg)'),
    bmi: num('BMI'),
    ageAtMeasurement: num('Wiek (lata)', 'Wiek'),
    bodyFatPercent: num('Tkanka tłuszczowa (%)'),
    bodyFatKg: num('Tkanka tłuszczowa (kg)'),
    muscleMassKg: num('Masa mięśniowa (kg)'),
    visceralFatLevel: num('Tłuszcz trzewny (poziom)', 'Tłuszcz trzewny'),
    boneMassKg: num('Masa kostna (kg)'),
    fatFreeMassKg: num('Masa beztłuszczowa (kg)'),
    bodyWaterKg: num('Woda w organizmie (kg)'),
    metabolicAge: num('Wiek metaboliczny'),
    physiqueRating: num('Ocena budowy ciała'),
    impedanceOhm: num('Impedancja (Ω)', 'Impedancja całkowita (Ω)', 'Impedancja'),
    phaseAngleDeg: num('Kąt fazowy (°)', 'Kąt fazowy'),
    source: MEASUREMENT_SOURCE,
    deviceModel: String(get(map, 'Model wagi') ?? '').trim() || undefined,
  };
  const bmrRaw = num('BMR (kcal)', 'BMR (kJ)', 'BMR');
  if (bmrRaw !== undefined) {
    const asKj = bmrUnit === 'kj' || (bmrUnit !== 'kcal' && bmrRaw > 3500);
    if (asKj) { m.bmrKj = Math.round(bmrRaw); m.bmrKcal = Math.round(bmrRaw / 4.184); }
    else { m.bmrKcal = Math.round(bmrRaw); m.bmrKj = Math.round(bmrRaw * 4.184); }
  }
  const segments = {};
  for (const [key, label] of SEGMENTS) {
    const seg = segmentFrom(map, label);
    if (seg) segments[key] = seg;
  }
  if (Object.keys(segments).length) m.segments = segments;
  for (const k of Object.keys(m)) if (m[k] === undefined) delete m[k];
  return m;
}

/**
 * Buduje podgląd importu.
 * patientRows/measurementRows: wiersze z arkuszy (obiekty nagłówek->wartość).
 * existingPatients: [{ id, externalId, externalSource }], existingMeasurements:
 * [{ patientId, measuredAt, date, source }].
 * options: { bmrUnit: 'auto'|'kj'|'kcal', statusMode: 'history'|'active'|'completed',
 *            now: Date, targetDietitianId?: string }
 * existingPatients mogą mieć dietetykId — deduplikacja external_id działa
 * w obrębie dietetyka docelowego (unikalny indeks w bazie jest per dietetyk).
 */
export function buildImportPreview(patientRows, measurementRows, existingPatients = [], existingMeasurements = [], options = {}) {
  const errors = [];
  const warnings = [];
  const now = options.now ?? new Date();
  const bmrUnit = options.bmrUnit ?? 'auto';
  const statusMode = options.statusMode ?? 'history';

  const measurements = [];
  const numberByExternal = new Map();
  (measurementRows ?? []).forEach((row, i) => {
    const map = rowMap(row);
    const ext = String(get(map, 'ID pacjenta') ?? '').trim();
    const nr = get(map, 'Nr pacjenta');
    if (ext && nr !== undefined && !numberByExternal.has(ext)) numberByExternal.set(ext, String(nr).trim());
    const m = measurementFromRow(row, bmrUnit, errors, i + 2);
    if (m) measurements.push(m);
  });
  const measByExternal = new Map();
  for (const m of measurements) {
    if (!measByExternal.has(m.externalId)) measByExternal.set(m.externalId, []);
    measByExternal.get(m.externalId).push(m);
  }
  for (const list of measByExternal.values()) list.sort((a, b) => a.measuredAt.localeCompare(b.measuredAt));

  const targetDietitianId = options.targetDietitianId;
  const existingByExternal = new Map(
    existingPatients
      .filter(p => p.externalId && (p.externalSource ?? EXTERNAL_SOURCE) === EXTERNAL_SOURCE
        && (!targetDietitianId || !p.dietetykId || p.dietetykId === targetDietitianId))
      .map(p => [String(p.externalId).trim(), p]),
  );
  const existingMeasKeys = new Set(
    existingMeasurements.map(m => `${m.patientId}|${m.measuredAt ?? m.date}|${m.source ?? ''}`),
  );

  const patientsToCreate = [];
  const filePatients = [];
  const seenExternal = new Set();
  let patientsExisting = 0;
  (patientRows ?? []).forEach((row, i) => {
    const map = rowMap(row);
    const externalId = String(get(map, 'ID pacjenta') ?? '').trim();
    if (!externalId) { errors.push(`Pacjenci wiersz ${i + 2}: brak ID pacjenta`); return; }
    if (seenExternal.has(externalId)) { errors.push(`Pacjenci wiersz ${i + 2}: duplikat ID ${externalId} w pliku`); return; }
    seenExternal.add(externalId);
    const firstName = String(get(map, 'Imię') ?? '').trim();
    const lastName = String(get(map, 'Nazwisko') ?? '').trim();
    const isExisting = existingByExternal.has(externalId);
    filePatients.push({
      externalId,
      externalNumber: numberByExternal.get(externalId),
      firstName, lastName,
      existing: isExisting,
      measurementsInFile: (measByExternal.get(externalId) ?? []).length,
      measurementsNew: 0,
    });
    if (isExisting) { patientsExisting += 1; return; }

    const sex = String(get(map, 'Płeć') ?? '').trim().toUpperCase();
    const birth = parseDateTime(get(map, 'Data urodzenia'));
    const added = parseDateTime(get(map, 'Data dodania do GMON', 'Data dodania'));
    const own = measByExternal.get(externalId) ?? [];
    const first = own[0];
    const last = own[own.length - 1];
    const needsCompletion = !firstName || !lastName || !birth;
    if (needsCompletion) warnings.push(`ID ${externalId}: niepełna karta (brak ${[!firstName && 'imienia', !lastName && 'nazwiska', !birth && 'daty urodzenia'].filter(Boolean).join(', ')}) — oznaczona do uzupełnienia`);
    const yearAgo = new Date(now); yearAgo.setFullYear(yearAgo.getFullYear() - 1);
    const status = statusMode === 'active' ? 'active'
      : statusMode === 'completed' ? 'completed'
      : last && new Date(last.measuredAt) >= yearAgo ? 'active' : 'completed';
    patientsToCreate.push({
      externalId,
      externalSource: EXTERNAL_SOURCE,
      externalNumber: numberByExternal.get(externalId),
      firstName, lastName,
      gender: sex === 'M' ? 'M' : 'K',
      birthDate: birth?.date,
      age: ageFromBirthDate(birth?.date, now) ?? 0,
      height: last?.heightCm ?? first?.heightCm ?? 0,
      startingWeight: first?.weight ?? parseNumber(get(map, 'Masa – pierwszy pomiar (kg)')) ?? 0,
      status,
      goal: undefined,
      allergies: [],
      interviewNotes: '',
      needsCompletion: needsCompletion || undefined,
      createdAt: added?.date ?? first?.date,
    });
  });

  // Pomiary pacjentów spoza arkusza Pacjenci — błąd, nie zgadujemy karty.
  const knownExternal = new Set([...seenExternal, ...existingByExternal.keys()]);
  const measurementsToCreate = [];
  const seenMeas = new Set();
  let measurementsDuplicate = 0;
  for (const m of measurements) {
    if (!knownExternal.has(m.externalId)) {
      errors.push(`Pomiar ${m.measuredAt}: ID ${m.externalId} nie ma karty w arkuszu Pacjenci`);
      continue;
    }
    const fileKey = `${m.externalId}|${m.measuredAt}|${m.source}`;
    if (seenMeas.has(fileKey)) { measurementsDuplicate += 1; continue; }
    seenMeas.add(fileKey);
    const existingPatient = existingByExternal.get(m.externalId);
    if (existingPatient && existingMeasKeys.has(`${existingPatient.id}|${m.measuredAt}|${m.source}`)) {
      measurementsDuplicate += 1;
      continue;
    }
    measurementsToCreate.push(m);
  }

  for (const fp of filePatients) {
    fp.measurementsNew = measurementsToCreate.filter(m => m.externalId === fp.externalId).length;
  }

  const bmrValues = measurements.map(m => m.bmrKj).filter(v => v !== undefined);
  if (bmrUnit === 'auto' && bmrValues.length && Math.min(...bmrValues) > 3500) {
    warnings.push('Kolumna BMR wygląda na kJ (wartości > 3500) — przeliczono na kcal (÷ 4,184), oryginał zachowany jako bmrKj.');
  }

  return {
    filePatients,
    patientsToCreate,
    patientsExisting,
    measurementsToCreate,
    measurementsDuplicate,
    errors,
    warnings,
    stats: {
      patientsInFile: (patientRows ?? []).length,
      measurementsInFile: (measurementRows ?? []).length,
      patientsNew: patientsToCreate.length,
      measurementsNew: measurementsToCreate.length,
    },
  };
}

/** Klucz deduplikacji pomiaru w bazie/UI. */
export const measurementKey = m => `${m.patientId}|${m.measuredAt ?? m.date}|${m.source ?? ''}`;

/**
 * Zawęża podgląd do wybranych pacjentów (external_id). Import zapisuje tylko
 * zaznaczonych i tylko ich pomiary; statystyki liczone są dla wyboru.
 * selectedExternalIds: Set/array; null/undefined = wszyscy.
 */
export function filterImportPreview(preview, selectedExternalIds) {
  if (!preview) return preview;
  if (selectedExternalIds == null) return preview;
  const sel = new Set([...selectedExternalIds].map(v => String(v).trim()));
  const patientsToCreate = preview.patientsToCreate.filter(p => sel.has(String(p.externalId).trim()));
  const measurementsToCreate = preview.measurementsToCreate.filter(m => sel.has(String(m.externalId).trim()));
  const filePatients = (preview.filePatients ?? []).filter(p => sel.has(String(p.externalId).trim()));
  return {
    ...preview,
    filePatients,
    patientsToCreate,
    measurementsToCreate,
    patientsExisting: filePatients.filter(p => p.existing).length,
    stats: {
      ...preview.stats,
      patientsNew: patientsToCreate.length,
      measurementsNew: measurementsToCreate.length,
    },
  };
}

/** Czy pacjent z pliku pasuje do wyszukiwarki (nazwisko/imię/numer, bez ogonków). */
export function patientMatchesQuery(fp, query) {
  const q = normalizeHeader(query ?? '');
  if (!q) return true;
  const hay = normalizeHeader(`${fp.firstName ?? ''} ${fp.lastName ?? ''} ${fp.externalId ?? ''} ${fp.externalNumber ?? ''}`);
  return q.split(' ').every(part => hay.includes(part));
}
