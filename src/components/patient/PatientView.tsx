import React, { useMemo, useState } from 'react';
import {
  UtensilsCrossed, Scale, CalendarDays, LogOut, Info, Plus, UserRound,
  Flame, Activity, AlertTriangle, ShoppingCart, Target, Phone, Mail, Check,
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { useAuth } from '../../context/AuthContext';
import { WeightChart } from '../patients/WeightChart';
import { MeasurementDetails } from '../patients/MeasurementDetails';
import { Avatar, pelnaNazwa } from '../profile/Avatar';
import { MyProfile } from '../profile/MyProfile';
import {
  formatDatePL, calculateBMI, calculateBMR, calculateCPM, patientAge,
  calculateDayTotals, generateShoppingListFromPlan, CATEGORY_LABELS,
} from '../../utils/nutrition';
import { formatMeasure } from '../../lib/formatMeasure.js';
import type { PatientGoal } from '../../types';

const VISIT_LABELS: Record<string, string> = {
  first_consult: 'Pierwsza konsultacja',
  checkup: 'Wizyta kontrolna',
  results_analysis: 'Analiza wyników',
  plan_handover: 'Przekazanie jadłospisu',
  online_consult: 'Konsultacja online',
};
const GOAL_LABELS: Record<PatientGoal, string> = {
  reduction: 'Redukcja masy',
  maintenance: 'Utrzymanie wagi',
  mass: 'Budowa masy',
  medical: 'Dieta medyczna',
};

/**
 * Bogaty profil pacjenta — odpowiednik karty pacjenta z oryginału
 * (AI Studio): dane, cel, BMI/PPM/CPM, makro, alergie i wywiad,
 * pomiary z wykresem i obwodami, jadłospisy, lista zakupów, wizyty.
 * Odczyt własnej karty + dodawanie własnych pomiarów; RLS pilnuje,
 * że pacjent widzi wyłącznie wiersze powiązane z jego kontem.
 */
export const PatientView: React.FC = () => {
  const { profile, signOut } = useAuth();
  const { loading, patients, mealPlans, visits, getPatientMeasurements, addMeasurement } =
    useDiet();
  const [zakladka, setZakladka] = useState<'karta' | 'profil'>('karta');
  const [planId, setPlanId] = useState<string | null>(null);
  const [kupione, setKupione] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    weight: '', waist: '', hips: '', chest: '', biceps: '', notes: '',
  });
  const [added, setAdded] = useState(false);

  const patient = patients[0];
  const myPlans = patient ? mealPlans.filter(p => p.patientId === patient.id) : [];
  const plan = myPlans.find(p => p.id === planId) ?? myPlans[0];
  const myVisits = patient
    ? [...visits.filter(v => v.patientId === patient.id)].sort((a, b) =>
        `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
    : [];
  const measurements = patient ? getPatientMeasurements(patient.id) : [];
  const shopping = useMemo(
    () => (plan ? generateShoppingListFromPlan(plan) : null),
    [plan],
  );

  const latest = measurements[measurements.length - 1];
  const currentWeight = latest?.weight ?? patient?.startingWeight ?? 0;
  const bmi = patient ? calculateBMI(currentWeight, patient.height) : null;
  const bmr = patient ? calculateBMR(currentWeight, patient.height, patientAge(patient), patient.gender) : 0;
  const cpm = bmr ? calculateCPM(bmr, 1.4) : 0;
  const zmiana = patient ? currentWeight - patient.startingWeight : 0;
  const postep =
    patient?.targetWeight && patient.startingWeight !== patient.targetWeight
      ? Math.min(100, Math.max(0,
          ((patient.startingWeight - currentWeight) /
            (patient.startingWeight - patient.targetWeight)) * 100))
      : null;
  const dzis = new Date().toISOString().split('T')[0];
  const najblizsza = myVisits.find(v => v.status === 'scheduled' && v.date >= dzis);

  const num = (v: string) => {
    const n = parseFloat(v.replace(',', '.'));
    return n > 0 ? n : undefined;
  };
  const submitMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    const w = num(form.weight);
    if (!patient || !w) return;
    addMeasurement({
      patientId: patient.id, date: form.date, weight: w,
      waist: num(form.waist), hips: num(form.hips),
      chest: num(form.chest), biceps: num(form.biceps),
      notes: form.notes.trim() || 'Pomiar własny pacjenta',
    });
    setForm(f => ({ ...f, weight: '', waist: '', hips: '', chest: '', biceps: '', notes: '' }));
    setAdded(true);
    setTimeout(() => setAdded(false), 3000);
  };

  const section = 'bg-white rounded-2xl border border-slate-200 p-5';
  const h3 = 'font-bold text-slate-900 flex items-center gap-2 mb-3';
  const inputCls = 'block mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm w-full';

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar profile={profile} size={36} />
          <div className="min-w-0">
            <div className="font-bold text-sm leading-none truncate">{pelnaNazwa(profile)}</div>
            <div className="text-[10px] text-emerald-400 leading-tight">Gabinet Dietetyka • konto pacjenta</div>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => setZakladka(zakladka === 'profil' ? 'karta' : 'profil')}
            className="inline-flex items-center gap-1.5 text-sm text-slate-200 hover:text-white px-3 py-2 rounded-lg bg-slate-800"
          >
            <UserRound className="w-4 h-4" /> {zakladka === 'profil' ? 'Moja karta' : 'Mój profil'}
          </button>
          <button onClick={signOut} className="inline-flex items-center gap-1.5 text-sm text-slate-300 hover:text-white px-3 py-2 rounded-lg bg-slate-800">
            <LogOut className="w-4 h-4" /> Wyloguj
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
        {zakladka === 'profil' ? (
          <MyProfile />
        ) : loading ? (
          <p className="text-slate-500 text-sm">Ładowanie Twoich danych…</p>
        ) : !patient ? (
          <div className={section}>
            <div className="flex items-center gap-2 font-semibold text-slate-900 mb-2">
              <Info className="w-5 h-5 text-amber-600" /> Konto nie jest jeszcze powiązane z kartą pacjenta
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Twój dietetyk musi najpierw dodać kartę pacjenta z adresem e-mail{' '}
              <strong>{profile?.email}</strong> (tym samym, którego użyłeś przy rejestracji).
              Gdy to zrobi, zobaczysz tu swoją kartę, jadłospis, pomiary i wizyty.
              W międzyczasie możesz uzupełnić <button className="text-emerald-700 font-semibold" onClick={() => setZakladka('profil')}>Mój profil</button> (imię, telefon, zdjęcie).
            </p>
          </div>
        ) : (
          <>
            {/* Nagłówek karty + metryki (jak w oryginale) */}
            <section className={section}>
              <div className="flex items-center gap-4">
                <Avatar profile={profile} size={64} />
                <div className="min-w-0">
                  <h2 className="font-bold text-slate-900 text-xl flex flex-wrap items-center gap-2">
                    {patient.firstName} {patient.lastName}
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${patient.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                      {patient.status === 'active' ? 'Aktywny' : 'Zakończony'}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>{patient.gender === 'K' ? 'Kobieta' : 'Mężczyzna'}, {patientAge(patient)} lat, {formatMeasure(patient.height)} cm{patient.externalId ? ` • nr klienta ${patient.externalId}` : ''}</span>
                    <span>W gabinecie od: {formatDatePL(patient.createdAt)}</span>
                    <span className="font-semibold text-emerald-700">{patient.goal ? GOAL_LABELS[patient.goal] : 'Cel do uzupełnienia'}</span>
                    {patient.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" />{patient.phone}</span>}
                    {patient.email && <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" />{patient.email}</span>}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-medium text-slate-500 block">Aktualna waga</span>
                  <div className="text-lg font-bold text-slate-900">
                    {formatMeasure(currentWeight)} kg
                    {patient.targetWeight && <span className="text-xs font-normal text-slate-400"> / cel {formatMeasure(patient.targetWeight)} kg</span>}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    start {formatMeasure(patient.startingWeight)} kg • zmiana {zmiana > 0 ? '+' : ''}{formatMeasure(zmiana)} kg
                  </div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-medium text-slate-500 block">Wskaźnik BMI</span>
                  <div className="text-lg font-bold text-slate-900 flex items-center gap-1.5">
                    {formatMeasure(bmi?.bmi)}
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${bmi?.color}`}>{bmi?.label}</span>
                  </div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-medium text-slate-500 block">Zapotrzebowanie PPM / CPM</span>
                  <div className="text-base font-bold text-slate-900">{formatMeasure(bmr)} / <span className="text-emerald-700">{formatMeasure(cpm)} kcal</span></div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-medium text-slate-500 block">Cel kaloryczny diety</span>
                  <div className="text-lg font-bold text-emerald-700">
                    {patient.targetCalories ? `${patient.targetCalories} kcal` : '—'}
                  </div>
                </div>
              </div>

              {postep !== null && (
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span className="inline-flex items-center gap-1"><Target className="w-3.5 h-3.5 text-emerald-600" /> Postęp do wagi docelowej</span>
                    <span className="font-semibold text-emerald-700">{formatMeasure(postep)}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${postep}%` }} />
                  </div>
                </div>
              )}
              {najblizsza && (
                <p className="text-sm text-slate-600 mt-4">
                  Najbliższa wizyta: <strong>{VISIT_LABELS[najblizsza.type] ?? najblizsza.type}</strong>,{' '}
                  {formatDatePL(najblizsza.date)} o {najblizsza.time}
                </p>
              )}
            </section>

            {/* Wykluczenia, zdrowie, makro, wywiad */}
            <div className="grid md:grid-cols-2 gap-5">
              <section className={section}>
                <h3 className={h3}><AlertTriangle className="w-5 h-5 text-amber-500" /> Wykluczenia i stan zdrowia</h3>
                <span className="text-xs font-semibold text-slate-500 block mb-1.5">Alergie / nietolerancje:</span>
                {patient.allergies?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {patient.allergies.map(a => (
                      <span key={a} className="text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 border border-rose-200">{a}</span>
                    ))}
                  </div>
                ) : <p className="text-xs text-slate-500 italic">Brak zgłoszonych alergii i nietolerancji.</p>}
                {patient.allergiesNote && (
                  <div className="p-3 mt-3 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-900">
                    <span className="font-bold block mb-0.5">Wskazówki do wykluczeń:</span>{patient.allergiesNote}
                  </div>
                )}
                <span className="text-xs font-semibold text-slate-500 block mt-4 mb-1">Jednostki chorobowe / stan zdrowia:</span>
                <p className="text-xs font-medium text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {patient.medicalCondition || 'Brak wpisanych jednostek chorobowych.'}
                </p>

                <h3 className={`${h3} mt-6`}><Flame className="w-5 h-5 text-emerald-600" /> Założenia makro</h3>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    ['Kalorie', patient.targetCalories ? `${patient.targetCalories} kcal` : '—'],
                    ['Białko', patient.targetProtein ? `${patient.targetProtein} g` : '—'],
                    ['Tłuszcz', patient.targetFat ? `${patient.targetFat} g` : '—'],
                    ['Węgle', patient.targetCarbs ? `${patient.targetCarbs} g` : '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold block">{label}</span>
                      <span className="text-sm font-bold text-slate-800">{value}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className={section}>
                <h3 className={h3}><Activity className="w-5 h-5 text-emerald-600" /> Wywiad żywieniowy</h3>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-line min-h-[160px]">
                  {patient.interviewNotes || 'Brak wpisanych notatek z wywiadu żywieniowego.'}
                </div>
              </section>
            </div>

            {/* Jadłospisy */}
            <section className={section}>
              <h3 className={h3}><UtensilsCrossed className="w-5 h-5 text-emerald-600" /> Moje jadłospisy ({myPlans.length})</h3>
              {!plan ? (
                <p className="text-sm text-slate-500">Dietetyk nie przygotował jeszcze jadłospisu.</p>
              ) : (
                <div className="space-y-5">
                  {myPlans.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {myPlans.map(p => (
                        <button key={p.id} onClick={() => setPlanId(p.id)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${p.id === plan.id ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                          {p.title}
                        </button>
                      ))}
                    </div>
                  )}
                  <div>
                    <div className="font-semibold text-slate-900">{plan.title}</div>
                    <div className="text-xs text-slate-500">
                      {formatDatePL(plan.startDate)} – {formatDatePL(plan.endDate)} • {plan.totalDays} dni
                      {plan.targetCalories ? ` • ${plan.targetCalories} kcal` : ''}
                      {plan.targetProtein ? ` • B ${plan.targetProtein} g` : ''}
                      {plan.targetFat ? ` • T ${plan.targetFat} g` : ''}
                      {plan.targetCarbs ? ` • W ${plan.targetCarbs} g` : ''}
                    </div>
                    {plan.notes && <p className="text-sm text-slate-600 mt-2 leading-relaxed">{plan.notes}</p>}
                  </div>
                  {plan.days.map(day => {
                    const totals = calculateDayTotals(day);
                    return (
                      <div key={day.id}>
                        <h4 className="font-semibold text-emerald-800 bg-emerald-50 rounded-lg px-3 py-1.5 text-sm flex flex-wrap justify-between gap-2">
                          <span>{day.dayName || `Dzień ${day.dayNumber}`}{day.date ? ` • ${formatDatePL(day.date)}` : ''}</span>
                          <span className="font-medium">{Math.round(totals.calories)} kcal • B {totals.protein} g • T {totals.fat} g • W {totals.carbs} g</span>
                        </h4>
                        <div className="mt-2 space-y-3">
                          {day.meals.map(meal => (
                            <div key={meal.id} className="border border-slate-100 rounded-xl p-3">
                              <div className="flex justify-between text-sm">
                                <span className="font-medium text-slate-900">{meal.name}{meal.time ? ` • ${meal.time}` : ''}</span>
                                <span className="text-slate-500">{Math.round(meal.items.reduce((s, i) => s + i.calories, 0))} kcal</span>
                              </div>
                              {meal.items.length === 0 ? <p className="text-xs text-slate-400 mt-1">—</p> : (
                                <ul className="mt-1.5 space-y-1 text-sm text-slate-700">
                                  {meal.items.map(item => (
                                    <li key={item.id} className="flex justify-between gap-2">
                                      <span>{item.productName}{item.note ? <span className="text-slate-400"> ({item.note})</span> : null}</span>
                                      <span className="text-slate-500 whitespace-nowrap">{item.grams} g • {Math.round(item.calories)} kcal</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {meal.recipe && <p className="text-xs text-slate-500 mt-2 leading-relaxed">{meal.recipe}</p>}
                            </div>
                          ))}
                        </div>
                        {day.notes && <p className="text-xs text-slate-500 mt-2">{day.notes}</p>}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Lista zakupów z wybranego jadłospisu */}
            {plan && shopping && (
              <section className={section}>
                <h3 className={h3}><ShoppingCart className="w-5 h-5 text-emerald-600" /> Lista zakupów — {plan.title}</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  {(Object.keys(shopping) as (keyof typeof shopping)[])
                    .filter(cat => shopping[cat].length > 0)
                    .map(cat => (
                      <div key={cat}>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">{CATEGORY_LABELS[cat]}</h4>
                        <ul className="space-y-1">
                          {shopping[cat].map(item => {
                            const key = `${plan.id}_${item.productId}_${item.productName}`;
                            const done = !!kupione[key];
                            return (
                              <li key={key}>
                                <button onClick={() => setKupione(k => ({ ...k, [key]: !done }))}
                                  className="w-full flex items-center justify-between gap-2 text-sm rounded-lg px-2 py-1.5 hover:bg-slate-50 text-left">
                                  <span className={`inline-flex items-center gap-2 ${done ? 'line-through text-slate-400' : 'text-slate-700'}`}>
                                    <span className={`w-4 h-4 rounded border flex items-center justify-center ${done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300'}`}>
                                      {done && <Check className="w-3 h-3" />}
                                    </span>
                                    {item.productName}
                                  </span>
                                  <span className="text-slate-500 whitespace-nowrap">{item.totalGrams} g</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                </div>
                <p className="text-xs text-slate-400 mt-3">Odznaczanie działa tylko na tym urządzeniu (nie zapisuje się na koncie).</p>
              </section>
            )}

            {/* Pomiary */}
            <section className={section}>
              <h3 className={h3}><Scale className="w-5 h-5 text-emerald-600" /> Moje pomiary ({measurements.length})</h3>
              <WeightChart measurements={measurements} targetWeight={patient.targetWeight} />
              {latest && (
                <div className="mt-3 rounded-xl border border-slate-200 p-3">
                  <MeasurementDetails measurement={latest} defaultOpen title="Wszystkie wartości ostatniego pomiaru" />
                </div>
              )}
              {measurements.length > 0 && (
                <div className="overflow-x-auto mt-3">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold">
                      <tr>
                        <th className="px-3 py-2">Data</th><th className="px-3 py-2">Waga</th>
                        <th className="px-3 py-2">Tłuszcz %</th><th className="px-3 py-2">Mięśnie</th>
                        <th className="px-3 py-2">Woda</th><th className="px-3 py-2">Trzewny</th>
                        <th className="px-3 py-2">Talia</th><th className="px-3 py-2">Biodra</th>
                        <th className="px-3 py-2">Klatka</th><th className="px-3 py-2">Biceps</th>
                        <th className="px-3 py-2">Szczegóły</th><th className="px-3 py-2">Notatki</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[...measurements].reverse().map(m => (
                        <tr key={m.id}>
                          <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">{formatDatePL(m.date)}</td>
                          <td className="px-3 py-2 font-bold text-emerald-700 whitespace-nowrap">{formatMeasure(m.weight)} kg</td>
                          <td className="px-3 py-2">{m.bodyFatPercent !== undefined ? `${formatMeasure(m.bodyFatPercent)}%` : '-'}</td>
                          <td className="px-3 py-2">{m.muscleMassKg !== undefined ? `${formatMeasure(m.muscleMassKg)} kg` : '-'}</td>
                          <td className="px-3 py-2">{m.bodyWaterKg !== undefined ? `${formatMeasure(m.bodyWaterKg)} kg` : '-'}</td>
                          <td className="px-3 py-2">{m.visceralFatLevel !== undefined ? formatMeasure(m.visceralFatLevel) : '-'}</td>
                          <td className="px-3 py-2">{m.waist ? `${formatMeasure(m.waist)} cm` : '-'}</td>
                          <td className="px-3 py-2">{m.hips ? `${formatMeasure(m.hips)} cm` : '-'}</td>
                          <td className="px-3 py-2">{m.chest ? `${formatMeasure(m.chest)} cm` : '-'}</td>
                          <td className="px-3 py-2">{m.biceps ? `${formatMeasure(m.biceps)} cm` : '-'}</td>
                          <td className="px-3 py-2"><MeasurementDetails measurement={m} /></td>
                          <td className="px-3 py-2 text-slate-500">{m.notes || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <form onSubmit={submitMeasurement} className="mt-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="text-sm text-slate-600">Data
                    <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className={inputCls} />
                  </label>
                  <label className="text-sm text-slate-600">Waga (kg) *
                    <input inputMode="decimal" placeholder="np. 72,5" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} className={inputCls} />
                  </label>
                  <label className="text-sm text-slate-600">Talia (cm)
                    <input inputMode="decimal" value={form.waist} onChange={e => setForm({ ...form, waist: e.target.value })} className={inputCls} />
                  </label>
                  <label className="text-sm text-slate-600">Biodra (cm)
                    <input inputMode="decimal" value={form.hips} onChange={e => setForm({ ...form, hips: e.target.value })} className={inputCls} />
                  </label>
                  <label className="text-sm text-slate-600">Klatka (cm)
                    <input inputMode="decimal" value={form.chest} onChange={e => setForm({ ...form, chest: e.target.value })} className={inputCls} />
                  </label>
                  <label className="text-sm text-slate-600">Biceps (cm)
                    <input inputMode="decimal" value={form.biceps} onChange={e => setForm({ ...form, biceps: e.target.value })} className={inputCls} />
                  </label>
                  <label className="text-sm text-slate-600 col-span-2">Notatka
                    <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="opcjonalnie" className={inputCls} />
                  </label>
                </div>
                <div className="flex items-center gap-3 mt-3">
                  <button type="submit" className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">
                    <Plus className="w-4 h-4" /> Dodaj pomiar
                  </button>
                  {added && <span className="text-sm text-emerald-700">Zapisano ✓</span>}
                </div>
              </form>
            </section>

            {/* Wizyty */}
            <section className={section}>
              <h3 className={h3}><CalendarDays className="w-5 h-5 text-emerald-600" /> Moje wizyty ({myVisits.length})</h3>
              {myVisits.length === 0 ? (
                <p className="text-sm text-slate-500">Brak zarejestrowanych wizyt.</p>
              ) : (
                <ul className="space-y-2">
                  {myVisits.map(v => (
                    <li key={v.id} className="border border-slate-100 rounded-xl px-4 py-3 text-sm">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="font-medium text-slate-900">{VISIT_LABELS[v.type] ?? v.type}</span>
                        <span className="text-slate-500 whitespace-nowrap">{formatDatePL(v.date)} • {v.time} • {v.durationMinutes} min</span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-1 items-center">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          v.status === 'completed' ? 'bg-emerald-100 text-emerald-800'
                          : v.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-teal-100 text-teal-800'}`}>
                          {v.status === 'completed' ? 'Zrealizowana' : v.status === 'cancelled' ? 'Odwołana' : 'Zaplanowana'}
                        </span>
                        {v.price ? <span className="text-xs text-slate-500">{v.price} zł</span> : null}
                        {v.notes && <span className="text-xs text-slate-500">{v.notes}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};
