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
  const pendingSaves = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const reportError = useCallback((what: string, message: string) => {
    setSyncError(`Nie udało się zapisać (${what}): ${message}. Dane przeładowano z bazy.`);
  }, []);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    const [p, m, pr, mp, v] = await Promise.all([
      supabase.from('patients').select('*').order('created_at', { ascending: false }),
      supabase.from('measurements').select('*'),
      supabase.from('products').select('*'),
      supabase.from('meal_plans').select('*').order('created_at', { ascending: false }),
      supabase.from('visits').select('*'),
    ]);
    const firstError = [p, m, pr, mp, v].find(r => r.error)?.error;
    if (firstError) {
      setSyncError(
        `Nie udało się pobrać danych: ${firstError.message}. ` +
          'Sprawdź, czy w Supabase uruchomiono supabase/schema.sql.',
      );
      setLoading(false);
      return;
    }

    patientMeta.current = new Map(
      (p.data as Row[]).map(r => [
        r.id,
        { dietetyk_id: r.dietetyk_id as string, user_id: (r.user_id as string | null) ?? null },
      ]),
    );
    planMeta.current = new Map(
      (mp.data as Row[]).map(r => [r.id, { dietetyk_id: r.dietetyk_id as string }]),
    );
    visitMeta.current = new Map(
      (v.data as Row[]).map(r => [r.id, { dietetyk_id: r.dietetyk_id as string }]),
    );
    productMeta.current = new Map(
      (pr.data as Row[]).map(r => [r.id, { owner_id: (r.owner_id as string | null) ?? null }]),
    );

    setPatients((p.data as Row[]).map(r => ({ ...(r.data as object), id: r.id }) as Patient));
    setMeasurements(
      (m.data as Row[])
        .map(r => ({ ...(r.data as object), id: r.id, patientId: r.patient_id }) as Measurement)
        .sort((a, b) => a.date.localeCompare(b.date)),
    );
    setProducts(
      (pr.data as Row[]).map(
        r =>
          ({
            ...(r.data as object),
            id: r.id,
            isCustom: productMeta.current.get(r.id)?.owner_id != null,
          }) as Product,
      ),
    );
    setMealPlans(
      (mp.data as Row[]).map(
        r => ({ ...(r.data as object), id: r.id, patientId: r.patient_id }) as MealPlan,
      ),
    );
    setVisits(
      (v.data as Row[])
        .map(r => ({ ...(r.data as object), id: r.id, patientId: r.patient_id }) as Visit)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    );
    setLoading(false);

    // Seed produktów: schema.sql wgrywa produkty wspólne. Gdyby ich
    // brakowało, pierwszy dietetyk/admin dogrywa seedData —
    // admin jako wspólne (owner_id null), dietetyk jako własne.
    if ((pr.data as Row[]).length === 0 && jestAktywnymDietetykiem(profile) && !seedTried.current) {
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
  }, [profile]);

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
  const addMeasurement = (newM: Omit<Measurement, 'id'>) => {
    const measurement: Measurement = { ...newM, id: newId() };
    setMeasurements(prev => [...prev, measurement].sort((a, b) => a.date.localeCompare(b.date)));
    saveRow(
      'measurements',
      { id: measurement.id, patient_id: measurement.patientId, data: measurement },
      'pomiar',
    );
  };

  const deleteMeasurement = (id: string) => {
    setMeasurements(prev => prev.filter(m => m.id !== id));
    deleteRow('measurements', id, 'usuwanie pomiaru');
  };

  const getPatientMeasurements = (patientId: string) =>
    measurements.filter(m => m.patientId === patientId).sort((a, b) => a.date.localeCompare(b.date));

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
