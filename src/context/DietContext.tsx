import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Patient,
  Measurement,
  Product,
  MealPlan,
  MealPlanDay,
  Visit,
  ActiveTab,
  VisitStatus,
  Profile,
} from '../types';
import { INITIAL_PRODUCTS } from '../data/seedData';
import { supabase } from '../lib/supabase';
import { jestAdminem, jestAktywnymDietetykiem } from '../lib/roles';

/**
 * Dane gabinetu w Supabase (Postgres + RLS), zamiast dawnego localStorage.
 *
 * Mapowanie: każda encja UI (Patient, MealPlan, ...) jest zapisywana jako
 * wiersz z kolumnami kluczy (dietetyk_id / patient_id / user_id / email /
 * owner_id) oraz kolumną `data jsonb` z całą kartą encji. Dzięki temu API
 * kontekstu dla komponentów pozostało bez zmian; zmieniło się tylko źródło.
 * O tym, które wiersze widać, decyduje RLS (supabase/schema.sql):
 * admin widzi wszystko, dietetyk swoich pacjentów, pacjent tylko siebie.
 *
 * Zapis jest optymistyczny (UI aktualizuje się od razu), a aktualizacje są
 * debouncowane (600 ms), bo np. tytuł jadłospisu zmienia się co znak.
 * Błąd zapisu pokazuje baner i przeładowuje dane z bazy.
 */

interface DietContextType {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  selectedPatientId: string | null;
  setSelectedPatientId: (id: string | null) => void;
  selectedMealPlanId: string | null;
  setSelectedMealPlanId: (id: string | null) => void;

  loading: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  refresh: () => Promise<void>;

  patients: Patient[];
  addPatient: (patient: Omit<Patient, 'id' | 'createdAt'>) => string;
  updatePatient: (id: string, updates: Partial<Patient>) => void;
  deletePatient: (id: string) => void;
  getPatient: (id: string) => Patient | undefined;

  measurements: Measurement[];
  addMeasurement: (measurement: Omit<Measurement, 'id'>) => void;
  updateMeasurement: (id: string, updates: Partial<Measurement>) => void;
  deleteMeasurement: (id: string) => void;
  getPatientMeasurements: (patientId: string) => Measurement[];

  products: Product[];
  addProduct: (product: Omit<Product, 'id' | 'isCustom'>) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;

  mealPlans: MealPlan[];
  addMealPlan: (plan: Omit<MealPlan, 'id' | 'createdAt'>) => string;
  updateMealPlan: (id: string, updates: Partial<MealPlan>) => void;
  deleteMealPlan: (id: string) => void;
  getMealPlan: (id: string) => MealPlan | undefined;
  getPatientMealPlans: (patientId: string) => MealPlan[];
  duplicateDayInPlan: (planId: string, sourceDayNumber: number, targetDayNumber: number) => void;
  createNewMealPlanForPatient: (patientId: string, daysCount?: number) => string;

  /** czy w bazie są już kolumny importu (supabase/import_tanita.sql) */
  sqlImportReady: boolean;
  /** właściciel (dietetyk_id) każdej karty — do deduplikacji importu per dietetyk */
  patientDietitianIds: Record<string, string>;
  importGmon: (
    preview: {
      patientsToCreate: (Omit<Patient, 'id'> & { createdAt?: string })[];
      measurementsToCreate: (Omit<Measurement, 'id' | 'patientId'> & { externalId: string })[];
    },
    targetDietitianId?: string,
  ) => Promise<{ patientsAdded: number; measurementsAdded: number; errors: string[] }>;

  visits: Visit[];
  addVisit: (visit: Omit<Visit, 'id'>) => void;
  updateVisit: (id: string, updates: Partial<Visit>) => void;
  deleteVisit: (id: string) => void;
  updateVisitStatus: (id: string, status: VisitStatus) => void;
}

const DietContext = createContext<DietContextType | undefined>(undefined);

const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

const today = () => new Date().toISOString().split('T')[0];
const normEmail = (e?: string | null) => (e?.trim() ? e.trim().toLowerCase() : null);

type Row = Record<string, unknown> & { id: string; data: Record<string, unknown> };

export const DietProvider: React.FC<{ profile: Profile; children: React.ReactNode }> = ({
  profile,
  children,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [selectedMealPlanId, setSelectedMealPlanId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [mealPlans, setMealPlans] = useState<MealPlan[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);

  const patientMeta = useRef(new Map<string, { dietetyk_id: string; user_id: string | null }>());
  const planMeta = useRef(new Map<string, { dietetyk_id: string }>());
  const visitMeta = useRef(new Map<string, { dietetyk_id: string }>());
  const productMeta = useRef(new Map<string, { owner_id: string | null }>());
  const seedTried = useRef(false);
  const [sqlImportReady, setSqlImportReady] = useState(false);
  const [patientDietitianIds, setPatientDietitianIds] = useState<Record<string, string>>({});
  const sqlImportReadyRef = useRef(false);
  const pendingSaves = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const reportError = useCallback((what: string, message: string) => {
    setSyncError(`Nie udało się zapisać (${what}): ${message}. Dane przeładowano z bazy.`);
  }, []);

  // Pobieranie porcjami po 1000 wierszy — PostgREST domyślnie ucina
  // wynik na 1000, co po imporcie (3352 pomiary) gubiłoby dane po cichu.
  const fetchAllRows = useCallback(async (table: string, orderColumn?: string) => {
    const PAGE = 1000;
    const all: Row[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = supabase!.from(table).select('*').range(from, from + PAGE - 1);
      if (orderColumn) q = q.order(orderColumn, { ascending: false });
      const { data, error } = await q;
      if (error) return { data: null as Row[] | null, error };
      all.push(...((data ?? []) as Row[]));
      if (!data || data.length < PAGE) break;
    }
    return { data: all, error: null };
  }, []);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    const [p, m, pr, mp, v] = await Promise.all([
      fetchAllRows('patients', 'created_at'),
      fetchAllRows('measurements'),
      fetchAllRows('products'),
      fetchAllRows('meal_plans', 'created_at'),
      fetchAllRows('visits'),
    ]);
    const firstError = [p, m, pr, mp, v].find(r => r.error)?.error;
    if (firstError || !p.data || !m.data || !pr.data || !mp.data || !v.data) {
      setSyncError(
        `Nie udało się pobrać danych: ${firstError?.message ?? 'brak danych'}. ` +
          'Sprawdź, czy w Supabase uruchomiono supabase/schema.sql.',
      );
      setLoading(false);
      return;
    }
    // Kolumny importu istnieją dopiero po supabase/import_tanita.sql.
    // Przed SQL aplikacja działa jak dotąd (externalId tylko w data jsonb).
    const probe = await supabase.from('patients').select('external_id').limit(1);
    const ready = !probe.error;
    sqlImportReadyRef.current = ready;
    setSqlImportReady(ready);

    patientMeta.current = new Map(
      p.data.map(r => [
        r.id,
        { dietetyk_id: r.dietetyk_id as string, user_id: (r.user_id as string | null) ?? null },
      ]),
    );
    setPatientDietitianIds(
      Object.fromEntries(p.data.map(r => [r.id, r.dietetyk_id as string])),
    );
    planMeta.current = new Map(
      mp.data.map(r => [r.id, { dietetyk_id: r.dietetyk_id as string }]),
    );
    visitMeta.current = new Map(
      v.data.map(r => [r.id, { dietetyk_id: r.dietetyk_id as string }]),
    );
    productMeta.current = new Map(
      pr.data.map(r => [r.id, { owner_id: (r.owner_id as string | null) ?? null }]),
    );

    setPatients(
      p.data.map(r => {
        const patient = { ...(r.data as object), id: r.id } as Patient;
        // Kolumna ma pierwszeństwo przed kopią w data (np. po imporcie RPC).
        const ext = (r as Record<string, unknown>).external_id as string | null | undefined;
        const src = (r as Record<string, unknown>).external_source as string | null | undefined;
        if (ext) patient.externalId = ext;
        if (src) patient.externalSource = src;
        return patient;
      }),
    );
    setMeasurements(
      m.data
        .map(r => ({ ...(r.data as object), id: r.id, patientId: r.patient_id }) as Measurement)
        .sort((a, b) => (a.measuredAt ?? a.date).localeCompare(b.measuredAt ?? b.date)),
    );
    setProducts(
      pr.data.map(
        r =>
          ({
            ...(r.data as object),
            id: r.id,
            isCustom: productMeta.current.get(r.id)?.owner_id != null,
          }) as Product,
      ),
    );
    setMealPlans(
      mp.data.map(
        r => ({ ...(r.data as object), id: r.id, patientId: r.patient_id }) as MealPlan,
      ),
    );
    setVisits(
      v.data
        .map(r => ({ ...(r.data as object), id: r.id, patientId: r.patient_id }) as Visit)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    );
    setLoading(false);

    // Seed produktów: schema.sql wgrywa produkty wspólne. Gdyby ich
    // brakowało, pierwszy dietetyk/admin dogrywa seedData —
    // admin jako wspólne (owner_id null), dietetyk jako własne.
    if (pr.data.length === 0 && jestAktywnymDietetykiem(profile) && !seedTried.current) {
      seedTried.current = true;
      const ownerId = jestAdminem(profile) ? null : profile.id;
      const rows = INITIAL_PRODUCTS.map(prod => {
        const id = newId();
        return { id, owner_id: ownerId, data: { ...prod, id, isCustom: ownerId != null } };
      });
      const { error } = await supabase.from('products').insert(rows);
      if (!error) {
        productMeta.current = new Map(rows.map(r => [r.id, { owner_id: r.owner_id }]));
        setProducts(rows.map(r => r.data as Product));
      }
    }
  }, [profile, fetchAllRows]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const saveRow = useCallback(
    async (table: string, row: Record<string, unknown>, what: string) => {
      if (!supabase) return false;
      const { error } = await supabase.from(table).upsert(row);
      if (error) {
        reportError(what, error.message);
        loadAll();
        return false;
      }
      return true;
    },
    [loadAll, reportError],
  );

  const saveRowDebounced = useCallback(
    (table: string, row: Record<string, unknown>, what: string) => {
      const key = `${table}:${row.id}`;
      const old = pendingSaves.current.get(key);
      if (old) clearTimeout(old);
      pendingSaves.current.set(
        key,
        setTimeout(() => {
          pendingSaves.current.delete(key);
          saveRow(table, row, what);
        }, 600),
      );
    },
    [saveRow],
  );

  const deleteRow = useCallback(
    async (table: string, id: string, what: string) => {
      if (!supabase) return;
      const key = `${table}:${id}`;
      const pending = pendingSaves.current.get(key);
      if (pending) {
        clearTimeout(pending);
        pendingSaves.current.delete(key);
      }
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) {
        reportError(what, error.message);
        loadAll();
      }
    },
    [loadAll, reportError],
  );

  // ---- Pacjenci ----
  const patientRow = (patient: Patient) => ({
    id: patient.id,
    dietetyk_id: patientMeta.current.get(patient.id)?.dietetyk_id ?? profile.id,
    user_id: patientMeta.current.get(patient.id)?.user_id ?? null,
    email: normEmail(patient.email),
    ...(sqlImportReadyRef.current
      ? {
          external_source: patient.externalId ? (patient.externalSource ?? 'gmon') : null,
          external_id: patient.externalId?.trim() || null,
        }
      : {}),
    data: patient,
  });

  const addPatient = (newP: Omit<Patient, 'id' | 'createdAt'>): string => {
    const patient: Patient = { ...newP, id: newId(), createdAt: today() };
    patientMeta.current.set(patient.id, { dietetyk_id: profile.id, user_id: null });
    setPatients(prev => [patient, ...prev]);
    (async () => {
      const ok = await saveRow('patients', patientRow(patient), 'karta pacjenta');
      if (ok && patient.startingWeight > 0) {
        addMeasurement({
          patientId: patient.id,
          date: today(),
          weight: patient.startingWeight,
          notes: 'Waga początkowa (rejestracja pacjenta)',
        });
      }
    })();
    return patient.id;
  };

  const updatePatient = (id: string, updates: Partial<Patient>) => {
    setPatients(prev => {
      const next = prev.map(p => (p.id === id ? { ...p, ...updates } : p));
      const updated = next.find(p => p.id === id);
      if (updated) saveRowDebounced('patients', patientRow(updated), 'karta pacjenta');
      return next;
    });
  };

  const deletePatient = (id: string) => {
    setPatients(prev => prev.filter(p => p.id !== id));
    setMeasurements(prev => prev.filter(m => m.patientId !== id));
    setMealPlans(prev => prev.filter(mp => mp.patientId !== id));
    setVisits(prev => prev.filter(v => v.patientId !== id));
    if (selectedPatientId === id) setSelectedPatientId(null);
    deleteRow('patients', id, 'usuwanie pacjenta');
  };

  const getPatient = (id: string) => patients.find(p => p.id === id);

  // ---- Pomiary ----
  const measurementRow = (measurement: Measurement) => ({
    id: measurement.id,
    patient_id: measurement.patientId,
    ...(sqlImportReadyRef.current
      ? {
          measured_at: measurement.measuredAt ?? `${measurement.date}T00:00:00`,
          source: measurement.source ?? null,
        }
      : {}),
    data: measurement,
  });

  const addMeasurement = (newM: Omit<Measurement, 'id'>) => {
    const measurement: Measurement = { ...newM, id: newId() };
    setMeasurements(prev =>
      [...prev, measurement].sort((a, b) =>
        (a.measuredAt ?? a.date).localeCompare(b.measuredAt ?? b.date),
      ),
    );
    saveRow('measurements', measurementRow(measurement), 'pomiar');
  };

  const updateMeasurement = (id: string, updates: Partial<Measurement>) => {
    setMeasurements(prev => {
      const next = prev.map(m => (m.id === id ? { ...m, ...updates } : m));
      const updated = next.find(m => m.id === id);
      if (updated) saveRow('measurements', measurementRow(updated), 'pomiar');
      return next.sort((a, b) => (a.measuredAt ?? a.date).localeCompare(b.measuredAt ?? b.date));
    });
  };

  const deleteMeasurement = (id: string) => {
    setMeasurements(prev => prev.filter(m => m.id !== id));
    deleteRow('measurements', id, 'usuwanie pomiaru');
  };

  const getPatientMeasurements = (patientId: string) =>
    measurements.filter(m => m.patientId === patientId).sort((a, b) => (a.measuredAt ?? a.date).localeCompare(b.measuredAt ?? b.date));

  // ---- Import GMON/Tanita (wsadowy, po podglądzie i deduplikacji) ----
  const importGmon: DietContextType['importGmon'] = async (preview, targetDietitianId) => {
    const ownerId = targetDietitianId || profile.id;
    const errors: string[] = [];
    if (!supabase) return { patientsAdded: 0, measurementsAdded: 0, errors: ['Brak połączenia z bazą.'] };
    if (!sqlImportReadyRef.current) {
      return {
        patientsAdded: 0,
        measurementsAdded: 0,
        errors: ['Najpierw wklej supabase/import_tanita.sql w Supabase SQL Editor — bez kolumn external_id import nie zagwarantuje deduplikacji.'],
      };
    }
    const idByExternal = new Map<string, string>();
    for (const p of patients) {
      // Deduplikacja w obrębie dietetyka docelowego (jak unikalny indeks w bazie).
      const owner = patientMeta.current.get(p.id)?.dietetyk_id;
      if (p.externalId && (p.externalSource ?? 'gmon') === 'gmon' && owner === ownerId) {
        idByExternal.set(p.externalId, p.id);
      }
    }
    const newPatients: Patient[] = preview.patientsToCreate.map(p => ({
      ...p,
      id: newId(),
      createdAt: p.createdAt ?? today(),
    }));
    let patientsAdded = 0;
    for (let i = 0; i < newPatients.length; i += 200) {
      const chunk = newPatients.slice(i, i + 200);
      const rows = chunk.map(patient => ({
        ...patientRow(patient),
        dietetyk_id: ownerId,
        user_id: null,
        created_at: `${patient.createdAt}T12:00:00`,
      }));
      const { error } = await supabase.from('patients').insert(rows);
      if (error) {
        errors.push(`Pacjenci ${i + 1}–${i + chunk.length}: ${error.message}`);
        break;
      }
      for (const patient of chunk) {
        patientMeta.current.set(patient.id, { dietetyk_id: ownerId, user_id: null });
        if (patient.externalId) idByExternal.set(patient.externalId, patient.id);
      }
      patientsAdded += chunk.length;
    }
    let measurementsAdded = 0;
    if (errors.length === 0) {
      const newMeasurements: Measurement[] = [];
      for (const m of preview.measurementsToCreate) {
        const patientId = idByExternal.get(m.externalId);
        if (!patientId) {
          errors.push(`Pomiar ${m.measuredAt}: brak karty dla ID ${m.externalId}`);
          continue;
        }
        const { externalId: _ext, ...rest } = m;
        newMeasurements.push({ ...rest, id: newId(), patientId });
      }
      for (let i = 0; i < newMeasurements.length; i += 500) {
        const chunk = newMeasurements.slice(i, i + 500);
        const { error } = await supabase.from('measurements').insert(chunk.map(measurementRow));
        if (error) {
          errors.push(`Pomiary ${i + 1}–${i + chunk.length}: ${error.message}`);
          break;
        }
        measurementsAdded += chunk.length;
      }
    }
    await loadAll();
    return { patientsAdded, measurementsAdded, errors };
  };

  // ---- Produkty ----
  const productRow = (product: Product) => ({
    id: product.id,
    owner_id: productMeta.current.get(product.id)?.owner_id ?? profile.id,
    data: product,
  });

  const addProduct = (newProd: Omit<Product, 'id' | 'isCustom'>) => {
    const product: Product = { ...newProd, id: newId(), isCustom: true };
    productMeta.current.set(product.id, { owner_id: profile.id });
    setProducts(prev => [product, ...prev]);
    saveRow('products', productRow(product), 'produkt');
  };

  const updateProduct = (id: string, updates: Partial<Product>) => {
    setProducts(prev => {
      const next = prev.map(p => (p.id === id ? { ...p, ...updates } : p));
      const updated = next.find(p => p.id === id);
      if (updated) saveRowDebounced('products', productRow(updated), 'produkt');
      return next;
    });
  };

  const deleteProduct = (id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id));
    deleteRow('products', id, 'usuwanie produktu');
  };

  // ---- Jadłospisy ----
  const planRow = (plan: MealPlan) => ({
    id: plan.id,
    patient_id: plan.patientId,
    dietetyk_id: planMeta.current.get(plan.id)?.dietetyk_id ?? profile.id,
    data: plan,
  });

  const addMealPlan = (newPlan: Omit<MealPlan, 'id' | 'createdAt'>): string => {
    const plan: MealPlan = { ...newPlan, id: newId(), createdAt: today() };
    planMeta.current.set(plan.id, { dietetyk_id: profile.id });
    setMealPlans(prev => [plan, ...prev]);
    saveRow('meal_plans', planRow(plan), 'jadłospis');
    return plan.id;
  };

  const updateMealPlan = (id: string, updates: Partial<MealPlan>) => {
    setMealPlans(prev => {
      const next = prev.map(p => (p.id === id ? { ...p, ...updates } : p));
      const updated = next.find(p => p.id === id);
      if (updated) saveRowDebounced('meal_plans', planRow(updated), 'jadłospis');
      return next;
    });
  };

  const deleteMealPlan = (id: string) => {
    setMealPlans(prev => prev.filter(p => p.id !== id));
    if (selectedMealPlanId === id) setSelectedMealPlanId(null);
    deleteRow('meal_plans', id, 'usuwanie jadłospisu');
  };

  const getMealPlan = (id: string) => mealPlans.find(p => p.id === id);
  const getPatientMealPlans = (patientId: string) => mealPlans.filter(p => p.patientId === patientId);

  const duplicateDayInPlan = (planId: string, sourceDayNumber: number, targetDayNumber: number) => {
    const plan = mealPlans.find(p => p.id === planId);
    if (!plan) return;
    const sourceDay = plan.days.find(d => d.dayNumber === sourceDayNumber);
    if (!sourceDay) return;
    const newMeals = sourceDay.meals.map(m => ({
      ...m,
      id: newId(),
      items: m.items.map(it => ({ ...it, id: newId() })),
    }));
    let updatedDays: MealPlanDay[];
    if (plan.days.some(d => d.dayNumber === targetDayNumber)) {
      updatedDays = plan.days.map(d =>
        d.dayNumber === targetDayNumber ? { ...d, meals: newMeals, notes: sourceDay.notes } : d,
      );
    } else {
      updatedDays = [
        ...plan.days,
        {
          id: newId(),
          dayNumber: targetDayNumber,
          dayName: `Dzień ${targetDayNumber}`,
          meals: newMeals,
          notes: sourceDay.notes,
        },
      ].sort((a, b) => a.dayNumber - b.dayNumber);
    }
    updateMealPlan(planId, { days: updatedDays });
  };

  const createNewMealPlanForPatient = (patientId: string, daysCount: number = 7): string => {
    const patient = getPatient(patientId);
    const start = new Date();
    const end = new Date(start);
    end.setDate(start.getDate() + daysCount - 1);
    const polishDayNames = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
    const defaultDays: MealPlanDay[] = Array.from({ length: daysCount }).map((_, idx) => ({
      id: newId(),
      dayNumber: idx + 1,
      dayName: `Dzień ${idx + 1} (${polishDayNames[idx % 7]})`,
      meals: [
        { id: newId(), name: 'Śniadanie', time: '08:00', items: [], recipe: '' },
        { id: newId(), name: 'II Śniadanie', time: '11:30', items: [], recipe: '' },
        { id: newId(), name: 'Obiad', time: '14:30', items: [], recipe: '' },
        { id: newId(), name: 'Podwieczorek', time: '17:30', items: [], recipe: '' },
        { id: newId(), name: 'Kolacja', time: '20:00', items: [], recipe: '' },
      ],
    }));
    const newPlanId = addMealPlan({
      patientId,
      title: patient
        ? `Jadłospis dla ${patient.firstName} ${patient.lastName} (${patient.targetCalories || 1800} kcal)`
        : `Nowy jadłospis ${daysCount}-dniowy`,
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
      totalDays: daysCount,
      days: defaultDays,
      notes: 'Zalecenia ogólne: Pij minimum 2 litry wody dziennie. Zachowaj regularne odstępy 3-4h między posiłkami.',
      targetCalories: patient?.targetCalories || 1800,
      targetProtein: patient?.targetProtein || 90,
      targetFat: patient?.targetFat || 60,
      targetCarbs: patient?.targetCarbs || 220,
    });
    setSelectedMealPlanId(newPlanId);
    setActiveTab('meal_plans');
    return newPlanId;
  };

  // ---- Wizyty ----
  const visitRow = (visit: Visit) => ({
    id: visit.id,
    patient_id: visit.patientId,
    dietetyk_id: visitMeta.current.get(visit.id)?.dietetyk_id ?? profile.id,
    data: visit,
  });

  const addVisit = (newV: Omit<Visit, 'id'>) => {
    const visit: Visit = { ...newV, id: newId() };
    visitMeta.current.set(visit.id, { dietetyk_id: profile.id });
    setVisits(prev =>
      [...prev, visit].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    );
    saveRow('visits', visitRow(visit), 'wizyta');
  };

  const updateVisit = (id: string, updates: Partial<Visit>) => {
    setVisits(prev => {
      const next = prev.map(v => (v.id === id ? { ...v, ...updates } : v));
      const updated = next.find(v => v.id === id);
      if (updated) saveRowDebounced('visits', visitRow(updated), 'wizyta');
      return next;
    });
  };

  const deleteVisit = (id: string) => {
    setVisits(prev => prev.filter(v => v.id !== id));
    deleteRow('visits', id, 'usuwanie wizyty');
  };

  const updateVisitStatus = (id: string, status: VisitStatus) => updateVisit(id, { status });

  return (
    <DietContext.Provider
      value={{
        activeTab,
        setActiveTab,
        selectedPatientId,
        setSelectedPatientId,
        selectedMealPlanId,
        setSelectedMealPlanId,
        loading,
        syncError,
        clearSyncError: () => setSyncError(null),
        refresh: loadAll,
        patients,
        addPatient,
        updatePatient,
        deletePatient,
        getPatient,
        measurements,
        addMeasurement,
        updateMeasurement,
        sqlImportReady,
        patientDietitianIds,
        importGmon,
        deleteMeasurement,
        getPatientMeasurements,
        products,
        addProduct,
        updateProduct,
        deleteProduct,
        mealPlans,
        addMealPlan,
        updateMealPlan,
        deleteMealPlan,
        getMealPlan,
        getPatientMealPlans,
        duplicateDayInPlan,
        createNewMealPlanForPatient,
        visits,
        addVisit,
        updateVisit,
        deleteVisit,
        updateVisitStatus,
      }}
    >
      {children}
    </DietContext.Provider>
  );
};

export const useDiet = () => {
  const context = useContext(DietContext);
  if (!context) throw new Error('useDiet must be used within a DietProvider');
  return context;
};
