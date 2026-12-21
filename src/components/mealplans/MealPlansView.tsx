import React, { useState } from 'react';
import { 
  UtensilsCrossed, 
  Plus, 
  Search, 
  ChevronRight, 
  Trash2, 
  FileText, 
  Calendar, 
  Users, 
  Flame,
  Clock,
  Sparkles
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { MealPlan } from '../../types';
import { formatDatePL, calculatePlanDailyAverage } from '../../utils/nutrition';
import { MealPlanEditor } from './MealPlanEditor';

export const MealPlansView: React.FC = () => {
  const { 
    mealPlans, 
    deleteMealPlan, 
    selectedMealPlanId, 
    setSelectedMealPlanId, 
    patients, 
    createNewMealPlanForPatient 
  } = useDiet();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatientFilter, setSelectedPatientFilter] = useState<string>('all');
  const [isNewPlanModalOpen, setIsNewPlanModalOpen] = useState(false);
  const [newPlanPatientId, setNewPlanPatientId] = useState(patients[0]?.id || '');
  const [newPlanDays, setNewPlanDays] = useState(7);

  // If a plan is selected for editing, show the editor
  if (selectedMealPlanId) {
    return (
      <MealPlanEditor
        planId={selectedMealPlanId}
        onBack={() => setSelectedMealPlanId(null)}
      />
    );
  }

  const filteredPlans = mealPlans.filter(p => {
    const patient = patients.find(pat => pat.id === p.patientId);
    const patientName = patient ? `${patient.firstName} ${patient.lastName}` : '';
    const matchSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase()) || patientName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchPatient = selectedPatientFilter === 'all' || p.patientId === selectedPatientFilter;
    return matchSearch && matchPatient;
  });

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanPatientId) return;
    const newId = createNewMealPlanForPatient(newPlanPatientId, Number(newPlanDays));
    setIsNewPlanModalOpen(false);
  };

  return (
    <div id="meal-plans-module" className="space-y-6 pb-20 md:pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Kreator i baza jadłospisów
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Układaj wielodniowe plany żywieniowe z automatycznym bilansowaniem kalorii, makroskładników i generowaniem listy zakupów.
          </p>
        </div>

        <button
          id="create-new-plan-btn"
          onClick={() => {
            if (patients.length > 0) setNewPlanPatientId(patients[0].id);
            setIsNewPlanModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Nowy jadłospis</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="search-meal-plans-input"
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Szukaj jadłospisu po tytule lub nazwisku pacjenta..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50/50"
          />
        </div>

        <select
          value={selectedPatientFilter}
          onChange={e => setSelectedPatientFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-white focus:ring-2 focus:ring-emerald-500"
        >
          <option value="all">Wszyscy pacjenci ({patients.length})</option>
          {patients.map(p => (
            <option key={p.id} value={p.id}>
              {p.firstName} {p.lastName}
            </option>
          ))}
        </select>
      </div>

      {/* Meal Plans Grid */}
      {filteredPlans.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-500 shadow-xs">
          <UtensilsCrossed className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-700">Brak jadłospisów spełniających kryteria</p>
          <p className="text-xs text-slate-400 mt-1">Utwórz pierwszy plan żywieniowy dla swojego pacjenta</p>
          <button
            onClick={() => setIsNewPlanModalOpen(true)}
            className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shadow-xs"
          >
            Stwórz jadłospis teraz
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPlans.map(plan => {
            const patient = patients.find(p => p.id === plan.patientId);
            const averages = calculatePlanDailyAverage(plan);

            return (
              <div
                key={plan.id}
                onClick={() => setSelectedMealPlanId(plan.id)}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-base text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1">
                      {plan.title}
                    </h3>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                      {plan.targetCalories || 1800} kcal
                    </span>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{patient ? `${patient.firstName} ${patient.lastName}` : 'Pacjent ogólny'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{plan.days.length} dni ({formatDatePL(plan.startDate)} - {formatDatePL(plan.endDate)})</span>
                    </div>
                  </div>

                  {/* Macro summary pills */}
                  <div className="grid grid-cols-3 gap-1.5 pt-2 text-center text-[11px] bg-slate-50 p-2 rounded-xl border border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">BIAŁKO</span>
                      <span className="font-bold text-blue-700">{averages.protein}g</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">TŁUSZCZ</span>
                      <span className="font-bold text-amber-700">{averages.fat}g</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">WĘGLE</span>
                      <span className="font-bold text-purple-700">{averages.carbs}g</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      deleteMealPlan(plan.id);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Usuń jadłospis"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-1 text-xs font-bold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
                    <span>Otwórz w kreatorze</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Meal Plan Setup Modal */}
      {isNewPlanModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                  <UtensilsCrossed className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Nowy jadłospis</h3>
                  <p className="text-xs text-slate-500">Wybierz pacjenta i długość cyklu diety</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleCreatePlan} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Dla którego pacjenta? *</label>
                <select
                  required
                  value={newPlanPatientId}
                  onChange={e => setNewPlanPatientId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 bg-white"
                >
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.firstName} {p.lastName} ({p.targetCalories || 1800} kcal)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Liczba dni w jadłospisie</label>
                <select
                  value={newPlanDays}
                  onChange={e => setNewPlanDays(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 bg-white"
                >
                  <option value={3}>3 dni</option>
                  <option value={5}>5 dni (dni robocze)</option>
                  <option value={7}>7 dni (pełny tydzień)</option>
                  <option value={14}>14 dni (2 tygodnie)</option>
                </select>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900">
                Kreator automatycznie wygeneruje 5 pełnych posiłków (Śniadanie, II Śniadanie, Obiad, Podwieczorek, Kolacja) na każdy dzień, gotowych do wypełnienia produktami z bazy.
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewPlanModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                >
                  Utwórz i otwórz kreator
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
