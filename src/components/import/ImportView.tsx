import React, { useEffect, useMemo, useState } from 'react';
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, Database } from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { useAuth } from '../../context/AuthContext';
import {
  buildImportPreview, filterImportPreview, patientMatchesQuery, parseCsv, normalizeHeader,
  type ImportPreview,
} from '../../lib/importGmon';
import { supabase } from '../../lib/supabase';
import type { Profile } from '../../types';

/**
 * Import pacjentów i pomiarów GMON/Tanita z pliku .xlsx/.csv.
 * Plik jest parsowany wyłącznie lokalnie w przeglądarce (SheetJS ładowany
 * dynamicznie), podgląd pokazuje nowych/duplikaty/błędy, a zapis następuje
 * dopiero po świadomym potwierdzeniu. Można wybrać pojedynczych pacjentów
 * (wyszukiwarka + checkboxy) i dietetyka docelowego — admin może przypisać
 * import innemu aktywnemu dietetykowi/adminowi (RLS: patients_insert i
 * measurements_insert dopuszczają admina dla dowolnego dietetyk_id).
 */
export const ImportView: React.FC = () => {
  const { patients, measurements, importGmon, sqlImportReady, patientDietitianIds } = useDiet();
  const { profile } = useAuth();
  const [fileName, setFileName] = useState('');
  const [patientRows, setPatientRows] = useState<Record<string, unknown>[]>([]);
  const [measurementRows, setMeasurementRows] = useState<Record<string, unknown>[]>([]);
  const [bmrUnit, setBmrUnit] = useState<'auto' | 'kj' | 'kcal'>('auto');
  const [statusMode, setStatusMode] = useState<'history' | 'active' | 'completed'>('history');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string> | null>(null); // null = wszyscy
  const [dietitians, setDietitians] = useState<Profile[]>([]);
  const [targetId, setTargetId] = useState<string>('');

  // Lista dietetyków docelowych: aktywne konta dietetyk/admin. RLS profiles
  // pokazuje adminowi wszystkie profile, dietetykowi tylko własny — wtedy
  // wybór ogranicza się do własnego konta.
  useEffect(() => {
    if (!profile) return;
    setTargetId(prev => prev || profile.id);
    if (!supabase) { setDietitians([profile]); return; }
    void supabase
      .from('profiles')
      .select('id, email, rola, status, imie, nazwisko')
      .in('rola', ['dietetyk', 'admin'])
      .eq('status', 'active')
      .then(({ data, error }) => {
        const list = !error && data?.length ? (data as Profile[]) : [profile];
        setDietitians(list.some(d => d.id === profile.id) ? list : [profile, ...list]);
      });
  }, [profile]);

  const existingForImport = useMemo(
    () => patients.map(p => ({ ...p, dietetykId: patientDietitianIds[p.id] })),
    [patients, patientDietitianIds],
  );
  const preview: ImportPreview | null = useMemo(() => {
    if (!patientRows.length && !measurementRows.length) return null;
    return buildImportPreview(patientRows, measurementRows, existingForImport, measurements, {
      bmrUnit, statusMode, targetDietitianId: targetId || profile?.id,
    });
  }, [patientRows, measurementRows, existingForImport, measurements, bmrUnit, statusMode, targetId, profile]);

  const selectedPreview = useMemo(
    () => (preview ? filterImportPreview(preview, selected) : null),
    [preview, selected],
  );
  const visiblePatients = useMemo(
    () => (preview?.filePatients ?? []).filter(fp => patientMatchesQuery(fp, query)),
    [preview, query],
  );
  const isSelected = (externalId: string) => selected === null || selected.has(externalId);
  const togglePatient = (externalId: string) => {
    setSelected(prev => {
      const all = preview?.filePatients.map(fp => fp.externalId) ?? [];
      const next = new Set(prev ?? all);
      if (next.has(externalId)) next.delete(externalId); else next.add(externalId);
      return next.size === all.length ? null : next;
    });
  };

  const handleFile = async (file: File) => {
    setBusy(true);
    setResult(null);
    setParseError(null);
    setSelected(null);
    setQuery('');
    setFileName(file.name);
    try {
      if (/\.csv$/i.test(file.name)) {
        const rows = parseCsv(await file.text());
        // CSV: jeden arkusz — rozpoznaj po nagłówkach.
        const headers = Object.keys(rows[0] ?? {}).map(normalizeHeader);
        if (headers.some(h => h.includes('data pomiaru'))) {
          setMeasurementRows(rows); setPatientRows([]);
        } else {
          setPatientRows(rows); setMeasurementRows([]);
        }
      } else {
        const XLSX = await import('xlsx');
        const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
        const sheetRows = (name: string) =>
          XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { defval: null });
        let pac: Record<string, unknown>[] = [];
        let pom: Record<string, unknown>[] = [];
        for (const name of wb.SheetNames) {
          const rows = sheetRows(name);
          if (!rows.length) continue;
          const headers = Object.keys(rows[0]).map(normalizeHeader);
          const normName = normalizeHeader(name);
          if (normName.includes('pomiar') || headers.some(h => h.includes('data pomiaru'))) pom = rows;
          else if (normName.includes('pacjent') || headers.some(h => h === 'id pacjenta')) pac = rows;
        }
        setPatientRows(pac);
        setMeasurementRows(pom);
        if (!pac.length && !pom.length) {
          setParseError('Nie rozpoznano arkuszy „Pacjenci” ani „Pomiary” w tym pliku.');
        }
      }
    } catch (e) {
      setParseError(`Nie udało się odczytać pliku: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    if (!selectedPreview) return;
    setBusy(true);
    setResult(null);
    try {
      const r = await importGmon(selectedPreview, targetId || profile?.id);
      setResult(
        `Import zakończony: dodano ${r.patientsAdded} pacjentów i ${r.measurementsAdded} pomiarów.` +
          (r.errors.length ? ` Błędy: ${r.errors.join(' | ')}` : ''),
      );
      if (!r.errors.length) { setPatientRows([]); setMeasurementRows([]); setFileName(''); }
    } finally {
      setBusy(false);
    }
  };

  const card = 'bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4';
  const label = 'block text-xs font-semibold text-slate-700 mb-1';
  const select = 'w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500';

  return (
    <div className="space-y-5 pb-20 md:pb-8">
      <div className={card}>
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <FileSpreadsheet className="w-6 h-6 text-emerald-600" /> Import pacjentów i pomiarów (GMON / Tanita)
        </h2>
        <p className="text-sm text-slate-500 leading-relaxed">
          Wczytaj eksport z GMON-a (.xlsx z arkuszami „Pacjenci” i „Pomiary” albo .csv).
          Plik jest odczytywany tylko na tym urządzeniu. Najpierw zobaczysz podgląd —
          ilu pacjentów i pomiarów przybędzie, ile to duplikaty i jakie są błędy —
          a zapis nastąpi dopiero po kliknięciu „Importuj”. Możesz zaimportować wszystkich
          albo tylko wybranych pacjentów (wyszukaj po nazwisku lub numerze klienta i zaznacz)
          oraz wskazać dietetyka, do którego karty zostaną przypisane. Numer klienta z pliku
          zachowa się na karcie, a ponowny import nie zdubluje danych.
        </p>

        {!sqlImportReady && (
          <div className="flex gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
            <Database className="w-5 h-5 shrink-0" />
            <span>
              Baza nie ma jeszcze kolumn importu. Podgląd działa, ale przed zapisem wklej
              w Supabase (projekt Gabinet Dietetyka → SQL Editor) plik{' '}
              <strong>supabase/import_tanita.sql</strong> i odśwież aplikację.
            </span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className={label}>Plik eksportu</label>
            <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 text-sm cursor-pointer hover:bg-slate-50 min-h-[44px]">
              <Upload className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">{fileName || 'Wybierz plik .xlsx / .csv'}</span>
              <input
                type="file" accept=".xlsx,.xls,.csv" className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) void handleFile(f); }}
              />
            </label>
          </div>
          <div>
            <label className={label}>Jednostka BMR w pliku</label>
            <select className={select} value={bmrUnit} onChange={e => setBmrUnit(e.target.value as typeof bmrUnit)}>
              <option value="auto">Wykryj automatycznie (kJ, gdy wartości &gt; 3500)</option>
              <option value="kj">kJ — przelicz na kcal</option>
              <option value="kcal">kcal — bez przeliczania</option>
            </select>
          </div>
          <div>
            <label className={label}>Status importowanych pacjentów</label>
            <select className={select} value={statusMode} onChange={e => setStatusMode(e.target.value as typeof statusMode)}>
              <option value="history">Aktywny tylko z pomiarem w ostatnich 12 mies.</option>
              <option value="active">Wszyscy aktywni</option>
              <option value="completed">Wszyscy zakończona opieka</option>
            </select>
          </div>
          <div>
            <label className={label}>Przypisz pacjentów do dietetyka</label>
            <select className={select} value={targetId} onChange={e => setTargetId(e.target.value)}>
              {dietitians.map(d => (
                <option key={d.id} value={d.id}>
                  {[d.imie, d.nazwisko].filter(Boolean).join(' ') || d.email}
                  {d.id === profile?.id ? ' (Ty)' : ''} — {d.rola === 'admin' ? 'administrator' : 'dietetyk'}
                </option>
              ))}
            </select>
          </div>
        </div>
        {busy && <p className="text-sm text-slate-500">Przetwarzanie…</p>}
        {parseError && <p className="text-sm text-rose-700 font-medium">{parseError}</p>}
        {result && (
          <p className="flex gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <CheckCircle2 className="w-5 h-5 shrink-0" /> {result}
          </p>
        )}
      </div>

      {preview && (
        <div className={card}>
          <h3 className="font-bold text-slate-900">Podgląd importu</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {[
              ['Pacjenci w pliku', preview.stats.patientsInFile],
              ['Nowi pacjenci', preview.stats.patientsNew],
              ['Już w systemie', preview.patientsExisting],
              ['Pomiary w pliku', preview.stats.measurementsInFile],
              ['Nowe pomiary', preview.stats.measurementsNew],
              ['Duplikaty pomiarów', preview.measurementsDuplicate],
              ['Błędy', preview.errors.length],
              ['Ostrzeżenia', preview.warnings.length],
            ].map(([l, v]) => (
              <div key={l as string} className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="text-lg font-bold text-slate-900">{v as number}</div>
                <div className="text-[11px] text-slate-500">{l as string}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search" value={query} onChange={e => setQuery(e.target.value)}
                placeholder="Szukaj pacjenta: nazwisko lub numer klienta…"
                className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 min-h-[44px]"
              />
              <button type="button" onClick={() => setSelected(null)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium hover:bg-slate-50 min-h-[44px]">
                Zaznacz wszystkich
              </button>
              <button type="button" onClick={() => setSelected(new Set())}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium hover:bg-slate-50 min-h-[44px]">
                Odznacz
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Wybrano {selected === null ? preview.filePatients.length : selected.size} z {preview.filePatients.length} pacjentów
              {query && ` · pasuje do wyszukiwania: ${visiblePatients.length}`}
            </p>
            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {visiblePatients.slice(0, 200).map(fp => (
                <label key={fp.externalId} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50 min-h-[44px]">
                  <input
                    type="checkbox" checked={isSelected(fp.externalId)}
                    onChange={() => togglePatient(fp.externalId)}
                    className="w-5 h-5 accent-emerald-600 shrink-0"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="font-medium text-slate-900">
                      {[fp.lastName, fp.firstName].filter(Boolean).join(' ') || '(bez nazwiska)'}
                    </span>{' '}
                    <span className="text-slate-500">nr klienta {fp.externalId}</span>
                    {fp.existing && <span className="text-amber-700"> · już w systemie u tego dietetyka</span>}
                  </span>
                  <span className="text-xs text-slate-500 shrink-0">
                    pomiary: {fp.measurementsNew} nowych / {fp.measurementsInFile} w pliku
                  </span>
                </label>
              ))}
              {visiblePatients.length === 0 && (
                <p className="px-3 py-3 text-sm text-slate-500">Żaden pacjent nie pasuje do wyszukiwania.</p>
              )}
              {visiblePatients.length > 200 && (
                <p className="px-3 py-2 text-xs text-slate-500">
                  Pokazano 200 z {visiblePatients.length} — zawęź wyszukiwanie, aby zaznaczać pojedyncze osoby.
                </p>
              )}
            </div>
          </div>

          {preview.warnings.length > 0 && (
            <details className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <summary className="font-semibold cursor-pointer flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Ostrzeżenia ({preview.warnings.length})
              </summary>
              <ul className="mt-2 space-y-1 text-xs max-h-48 overflow-y-auto">
                {preview.warnings.slice(0, 100).map((w, i) => <li key={i}>{w}</li>)}
                {preview.warnings.length > 100 && <li>…i {preview.warnings.length - 100} kolejnych</li>}
              </ul>
            </details>
          )}
          {preview.errors.length > 0 && (
            <details className="text-sm text-rose-900 bg-rose-50 border border-rose-200 rounded-xl p-3" open>
              <summary className="font-semibold cursor-pointer">Błędy ({preview.errors.length}) — te wiersze zostaną pominięte</summary>
              <ul className="mt-2 space-y-1 text-xs max-h-48 overflow-y-auto">
                {preview.errors.slice(0, 100).map((w, i) => <li key={i}>{w}</li>)}
                {preview.errors.length > 100 && <li>…i {preview.errors.length - 100} kolejnych</li>}
              </ul>
            </details>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={() => void runImport()}
              disabled={busy || !sqlImportReady || !selectedPreview || (selectedPreview.stats.patientsNew === 0 && selectedPreview.stats.measurementsNew === 0)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold text-sm min-h-[44px]"
            >
              Importuj {selectedPreview?.stats.patientsNew ?? 0} pacjentów i {selectedPreview?.stats.measurementsNew ?? 0} pomiarów
              {targetId && targetId !== profile?.id
                ? ` do: ${dietitians.find(d => d.id === targetId)?.email ?? ''}`
                : ''}
            </button>
            {!sqlImportReady && (
              <span className="text-xs text-amber-800">Zapis zablokowany do czasu wklejenia SQL importu.</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
