import React from 'react';
import { 
  Users, 
  UtensilsCrossed, 
  Calendar as CalendarIcon, 
  Plus, 
  ChevronRight, 
  Clock, 
  CheckCircle2, 
  TrendingDown, 
  Apple, 
  ArrowUpRight,
  FileText,
  UserPlus
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { useAuth } from '../../context/AuthContext';
import { formatDatePL, calculateBMI } from '../../utils/nutrition';
import { formatMeasure } from '../../lib/formatMeasure.js';
import { Visit } from '../../types';

export const DashboardView: React.FC<{ 
  onNewPatientClick: () => void;
  onNewVisitClick: () => void;
}> = ({ onNewPatientClick, onNewVisitClick }) => {
  const { 
    patients, 
    mealPlans, 
    visits, 
    products, 
    setActiveTab, 
    setSelectedPatientId, 
    setSelectedMealPlanId,
    updateVisitStatus,
    createNewMealPlanForPatient
  } = useDiet();
  const { profile } = useAuth();
  const powitanie = profile?.imie?.trim() || profile?.email || 'Gabinet Dietetyczny';

  const activePatients = patients.filter(p => p.status === 'active');
  const todayStr = new Date().toISOString().split('T')[0];
  
  // Sort upcoming visits
  const upcomingVisits = visits
    .filter(v => v.date >= todayStr && v.status === 'scheduled')
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5);

  const todayVisits = visits.filter(v => v.date === todayStr && v.status === 'scheduled');

  const handlePatientClick = (patientId: string) => {
    setSelectedPatientId(patientId);
    setActiveTab('patients');
  };

  const handlePlanClick = (planId: string) => {
    setSelectedMealPlanId(planId);
    setActiveTab('meal_plans');
  };

  return (
    <div id="dashboard-view" className="space-y-6 pb-20 md:pb-8">
      {/* Top Greeting and Fast Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Dzień dobry, {powitanie}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Centrum zarządzania pacjentami, jadłospisami i harmonogramem wizyt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            id="quick-add-patient-btn"
            onClick={onNewPatientClick}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm transition-colors shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>Nowy pacjent</span>
          </button>
          
          <button
            id="quick-add-visit-btn"
            onClick={onNewVisitClick}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-sm transition-colors border border-slate-200"
          >
            <CalendarIcon className="w-4 h-4 text-slate-500" />
            <span>Zaplanuj wizytę</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1 */}
        <div 
          onClick={() => setActiveTab('patients')}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Aktywni pacjenci</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900">{activePatients.length}</span>
            <span className="text-xs text-slate-500">/ {patients.length} łącznie</span>
          </div>
          <div className="mt-2 text-xs text-emerald-700 font-medium flex items-center gap-1">
            <span>Otwórz kartotekę</span>
            <ChevronRight className="w-3 h-3" />
          </div>
        </div>

        {/* Card 2 */}
        <div 
          onClick={() => setActiveTab('calendar')}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-teal-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Wizyty dzisiaj</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center group-hover:bg-teal-600 group-hover:text-white transition-colors">
              <CalendarIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900">{todayVisits.length}</span>
            <span className="text-xs text-slate-500">zaplanowane</span>
          </div>
          <div className="mt-2 text-xs text-teal-700 font-medium flex items-center gap-1">
            <span>Zobacz kalendarz</span>
            <ChevronRight className="w-3 h-3" />
          </div>
        </div>

        {/* Card 3 */}
        <div 
          onClick={() => setActiveTab('meal_plans')}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-amber-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Jadłospisy</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <UtensilsCrossed className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900">{mealPlans.length}</span>
            <span className="text-xs text-slate-500">gotowych planów</span>
          </div>
          <div className="mt-2 text-xs text-amber-700 font-medium flex items-center gap-1">
            <span>Kreator jadłospisów</span>
            <ChevronRight className="w-3 h-3" />
          </div>
        </div>

        {/* Card 4 */}
        <div 
          onClick={() => setActiveTab('products')}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-blue-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Baza produktów</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <Apple className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900">{products.length}</span>
            <span className="text-xs text-slate-500">pozycji z makro</span>
          </div>
          <div className="mt-2 text-xs text-blue-700 font-medium flex items-center gap-1">
            <span>Przeglądaj produkty</span>
            <ChevronRight className="w-3 h-3" />
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Upcoming Visits (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-base text-slate-900">Najbliższe wizyty i konsultacje</h3>
            </div>
            <button
              onClick={() => setActiveTab('calendar')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              <span>Pełny kalendarz</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingVisits.length === 0 ? (
            <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center flex-1">
              <CalendarIcon className="w-10 h-10 text-slate-300 mb-2" />
              <p className="font-medium text-sm text-slate-700">Brak zaplanowanych wizyt na najbliższe dni</p>
              <p className="text-xs text-slate-400 mt-0.5">Użyj przycisku poniżej, aby umówić pacjenta</p>
              <button
                onClick={onNewVisitClick}
                className="mt-4 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
              >
                Dodaj wizytę do kalendarza
              </button>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {upcomingVisits.map(visit => {
                const patient = patients.find(p => p.id === visit.patientId);
                const isToday = visit.date === todayStr;

                const visitTypeLabels: Record<string, string> = {
                  first_consult: 'Pierwsza konsultacja',
                  checkup: 'Wizyta kontrolna',
                  results_analysis: 'Analiza wyników badań',
                  plan_handover: 'Wydanie jadłospisu',
                  online_consult: 'Konsultacja online',
                };

                return (
                  <div
                    key={visit.id}
                    className={`p-3.5 sm:p-4 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isToday
                        ? 'bg-teal-50/40 border-teal-200/80'
                        : 'bg-slate-50/70 hover:bg-slate-50 border-slate-200/70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`shrink-0 w-12 text-center rounded-lg py-1 px-1.5 border font-semibold ${
                        isToday 
                          ? 'bg-teal-600 text-white border-teal-600' 
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}>
                        <div className="text-[10px] uppercase font-bold tracking-tight">
                          {isToday ? 'Dziś' : formatDatePL(visit.date).slice(0, 5)}
                        </div>
                        <div className="text-xs">{visit.time}</div>
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => patient && handlePatientClick(patient.id)}
                            className="font-bold text-sm text-slate-900 hover:text-emerald-700 transition-colors text-left"
                          >
                            {patient ? `${patient.firstName} ${patient.lastName}` : 'Nieznany pacjent'}
                          </button>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-medium">
                            {visitTypeLabels[visit.type] || visit.type}
                          </span>
                        </div>
                        {visit.notes && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                            {visit.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        onClick={() => updateVisitStatus(visit.id, 'completed')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold flex items-center gap-1 border border-emerald-200 transition-colors"
                        title="Oznacz jako zrealizowaną"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Zrealizowana</span>
                      </button>
                      {patient && (
                        <button
                          onClick={() => handlePatientClick(patient.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
                          title="Karta pacjenta"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Recent Patients & Quick Plans (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Patients Box */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900">Ostatni pacjenci</h3>
              </div>
              <button
                onClick={() => setActiveTab('patients')}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                Wszyscy ({patients.length})
              </button>
            </div>

            <div className="space-y-2.5">
              {patients.slice(0, 4).map(p => {
                const bmiInfo = calculateBMI(p.startingWeight, p.height);
                const goalLabels: Record<string, string> = {
                  reduction: 'Redukcja',
                  maintenance: 'Utrzymanie',
                  mass: 'Budowa masy',
                  medical: 'Dieta medyczna',
                };

                return (
                  <div
                    key={p.id}
                    onClick={() => handlePatientClick(p.id)}
                    className="p-3 rounded-xl bg-slate-50/60 hover:bg-emerald-50/40 border border-slate-200/60 hover:border-emerald-200 transition-all cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">
                          {p.firstName} {p.lastName}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 font-medium">
                          {goalLabels[p.goal]}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                        <span>{formatMeasure(p.startingWeight)} kg ({formatMeasure(p.height)} cm)</span>
                        <span>•</span>
                        <span className={`text-[11px] font-medium ${bmiInfo.color.split(' ')[0]}`}>
                          BMI {formatMeasure(bmiInfo.bmi)}
                        </span>
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Meal Plans */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-amber-600" />
                <h3 className="font-bold text-sm text-slate-900">Ostatnie jadłospisy</h3>
              </div>
              <button
                onClick={() => setActiveTab('meal_plans')}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                Przejdź do kreatora
              </button>
            </div>

            <div className="space-y-2.5">
              {mealPlans.slice(0, 3).map(plan => {
                const patient = patients.find(p => p.id === plan.patientId);
                return (
                  <div
                    key={plan.id}
                    onClick={() => handlePlanClick(plan.id)}
                    className="p-3 rounded-xl bg-slate-50/60 hover:bg-amber-50/40 border border-slate-200/60 hover:border-amber-200 transition-all cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-xs text-slate-900 line-clamp-1">{plan.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Pacjent: <span className="font-medium text-slate-700">{patient ? `${patient.firstName} ${patient.lastName}` : 'Ogólny'}</span> • {plan.totalDays} dni
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {plan.targetCalories || 1800} kcal
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
