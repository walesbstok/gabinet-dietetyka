import React, { useState } from 'react';
import { UtensilsCrossed, Scale, CalendarDays, LogOut, Info, Plus } from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { useAuth } from '../../context/AuthContext';
import { WeightChart } from '../patients/WeightChart';
import { formatDatePL } from '../../utils/nutrition';

const VISIT_LABELS: Record<string, string> = {
  first_consult: 'Pierwsza konsultacja',
  checkup: 'Wizyta kontrolna',
  results_analysis: 'Analiza wyników',
  plan_handover: 'Przekazanie jadłospisu',
  online_consult: 'Konsultacja online',
};

/**
 * Widok pacjenta: tylko odczyt własnej karty (jadłospis, pomiary, wizyty)
 * + dodawanie pomiaru wagi. RLS pilnuje, że pacjent widzi wyłącznie
 * wiersze powiązane z jego kontem.
 */
export const PatientView: React.FC = () => {
  const { profile, signOut } = useAuth();
  const { loading, patients, mealPlans, visits, getPatientMeasurements, addMeasurement } =
    useDiet();
  const [weight, setWeight] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [added, setAdded] = useState(false);

  const patient = patients[0];
  const myPlans = patient ? mealPlans.filter(p => p.patientId === patient.id) : [];
  const myVisits = patient
    ? visits.filter(v => v.patientId === patient.id && v.status !== 'cancelled')
    : [];
  const measurements = patient ? getPatientMeasurements(patient.id) : [];
  const latestPlan = myPlans[0];

  const submitWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weight.replace(',', '.'));
    if (!patient || !w || w <= 0) return;
    addMeasurement({ patientId: patient.id, date, weight: w, notes: 'Pomiar własny pacjenta' });
    setWeight('');
    setAdded(true);
    setTimeout(() => setAdded(false), 3000);
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center">
            <UtensilsCrossed className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-sm leading-none">Gabinet Dietetyka</div>
            <div className="text-[10px] text-emerald-400 leading-tight">
              {profile?.imie || profile?.email} • konto pacjenta
            </div>
          </div>
        </div>
        <button
          onClick={signOut}
          className="inline-flex items-center gap-1.5 text-sm text-slate-300 hover:text-white px-3 py-2 rounded-lg bg-slate-800"
        >
          <LogOut className="w-4 h-4" /> Wyloguj
        </button>
      </header>

      <main className="max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
        {loading ? (
          <p className="text-slate-500 text-sm">Ładowanie Twoich danych…</p>
        ) : !patient ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex items-center gap-2 font-semibold text-slate-900 mb-2">
              <Info className="w-5 h-5 text-amber-600" /> Konto nie jest jeszcze powiązane z kartą
              pacjenta
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Twój dietetyk musi najpierw dodać kartę pacjenta z adresem e-mail{' '}
              <strong>{profile?.email}</strong> (tym samym, którego użyłeś przy rejestracji).
              Gdy to zrobi, po ponownym zalogowaniu zobaczysz tu swój jadłospis, pomiary i wizyty.
              Jeśli dietetyk wpisał inny adres — poproś go o poprawkę albo załóż konto na właściwy
              adres.
            </p>
          </div>
        ) : (
          <>
            <section className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 text-lg">
                Cześć, {patient.firstName}!
              </h2>
              <p className="text-sm text-slate-500">
                {patient.targetCalories
                  ? `Twój cel: ${patient.targetCalories} kcal dziennie`
                  : 'Twój plan żywieniowy'}
                {patient.targetWeight ? ` • waga docelowa ${patient.targetWeight} kg` : ''}
              </p>
            </section>

            {/* Jadłospis */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                <UtensilsCrossed className="w-5 h-5 text-emerald-600" /> Mój jadłospis
              </h3>
              {!latestPlan ? (
                <p className="text-sm text-slate-500">
                  Dietetyk nie przygotował jeszcze jadłospisu.
                </p>
              ) : (
                <div className="space-y-5">
                  <div>
                    <div className="font-semibold text-slate-900">{latestPlan.title}</div>
                    <div className="text-xs text-slate-500">
                      {formatDatePL(latestPlan.startDate)} – {formatDatePL(latestPlan.endDate)}
                    </div>
                    {latestPlan.notes && (
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                        {latestPlan.notes}
                      </p>
                    )}
                  </div>
                  {latestPlan.days.map(day => (
                    <div key={day.id}>
                      <h4 className="font-semibold text-emerald-800 bg-emerald-50 rounded-lg px-3 py-1.5 text-sm">
                        {day.dayName || `Dzień ${day.dayNumber}`}
                      </h4>
                      <div className="mt-2 space-y-3">
                        {day.meals.map(meal => (
                          <div key={meal.id} className="border border-slate-100 rounded-xl p-3">
                            <div className="flex justify-between text-sm">
                              <span className="font-medium text-slate-900">
                                {meal.name}
                                {meal.time ? ` • ${meal.time}` : ''}
                              </span>
                              <span className="text-slate-500">
                                {Math.round(meal.items.reduce((s, i) => s + i.calories, 0))} kcal
                              </span>
                            </div>
                            {meal.items.length === 0 ? (
                              <p className="text-xs text-slate-400 mt-1">—</p>
                            ) : (
                              <ul className="mt-1.5 space-y-1 text-sm text-slate-700">
                                {meal.items.map(item => (
                                  <li key={item.id} className="flex justify-between gap-2">
                                    <span>
                                      {item.productName}
                                      {item.note ? (
                                        <span className="text-slate-400"> ({item.note})</span>
                                      ) : null}
                                    </span>
                                    <span className="text-slate-500 whitespace-nowrap">
                                      {item.grams} g • {Math.round(item.calories)} kcal
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {meal.recipe && (
                              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                                {meal.recipe}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                      {day.notes && <p className="text-xs text-slate-500 mt-2">{day.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Pomiary */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                <Scale className="w-5 h-5 text-emerald-600" /> Moje pomiary wagi
              </h3>
              <WeightChart measurements={measurements} targetWeight={patient.targetWeight} />
              {measurements.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-slate-700">
                  {[...measurements].reverse().slice(0, 8).map(m => (
                    <li key={m.id} className="flex justify-between border-b border-slate-50 py-1">
                      <span>{formatDatePL(m.date)}</span>
                      <span className="font-medium">{m.weight} kg</span>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={submitWeight} className="mt-4 flex flex-wrap gap-2 items-end">
                <label className="text-sm text-slate-600">
                  Data
                  <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="block mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm text-slate-600">
                  Waga (kg)
                  <input
                    inputMode="decimal"
                    placeholder="np. 72,5"
                    value={weight}
                    onChange={e => setWeight(e.target.value)}
                    className="block mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm w-32"
                  />
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                >
                  <Plus className="w-4 h-4" /> Dodaj pomiar
                </button>
                {added && <span className="text-sm text-emerald-700">Zapisano ✓</span>}
              </form>
            </section>

            {/* Wizyty */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                <CalendarDays className="w-5 h-5 text-emerald-600" /> Moje wizyty
              </h3>
              {myVisits.length === 0 ? (
                <p className="text-sm text-slate-500">Brak zaplanowanych wizyt.</p>
              ) : (
                <ul className="space-y-2">
                  {myVisits.map(v => (
                    <li
                      key={v.id}
                      className="flex justify-between gap-2 border border-slate-100 rounded-xl px-4 py-3 text-sm"
                    >
                      <span className="font-medium text-slate-900">
                        {VISIT_LABELS[v.type] ?? v.type}
                      </span>
                      <span className="text-slate-500 whitespace-nowrap">
                        {formatDatePL(v.date)} • {v.time}
                        {v.status === 'completed' ? ' • odbyta' : ''}
                      </span>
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
