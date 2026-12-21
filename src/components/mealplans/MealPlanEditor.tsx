import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Download, 
  ShoppingCart, 
  Plus, 
  Copy, 
  Trash2, 
  FileText, 
  Flame, 
  Save, 
  ChevronRight,
  Sparkles,
  Calendar,
  Users
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { MealPlan, MealPlanDay } from '../../types';
import { calculatePlanDailyAverage, formatDatePL } from '../../utils/nutrition';
import { DayView } from './DayView';
import { ExportPdfModal } from '../export/ExportPdfModal';

interface MealPlanEditorProps {
  planId: string;
  onBack: () => void;
}

export const MealPlanEditor: React.FC<MealPlanEditorProps> = ({ planId, onBack }) => {
  const { 
    mealPlans, 
    updateMealPlan, 
    deleteMealPlan, 
    patients, 
    duplicateDayInPlan,
    setSelectedPatientId,
    setActiveTab
  } = useDiet();

  const plan = mealPlans.find(p => p.id === planId);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [isEditingMeta, setIsEditingMeta] = useState(false);

  if (!plan) {
    return (
      <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-500">
        <p>Jadłospis nie został znaleziony lub został usunięty.</p>
        <button onClick={onBack} className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold">
          Wróć do listy
        </button>
      </div>
    );
  }

  const patient = patients.find(p => p.id === plan.patientId);
  const dailyAverage = calculatePlanDailyAverage(plan);
  const currentDay = plan.days.find(d => d.dayNumber === selectedDayNumber) || plan.days[0];

  const handleUpdateDay = (updatedDay: MealPlanDay) => {
    const newDays = plan.days.map(d => d.id === updatedDay.id ? updatedDay : d);
    updateMealPlan(plan.id, { days: newDays });
  };

  const handleAddDay = () => {
    const nextNum = (plan.days.length || 0) + 1;
    const newDay: MealPlanDay = {
      id: `day_${Date.now()}_${nextNum}`,
      dayNumber: nextNum,
      dayName: `Dzień ${nextNum}`,
      meals: [
        { id: `m_${Date.now()}_1`, name: 'Śniadanie', time: '08:00', items: [], recipe: '' },
        { id: `m_${Date.now()}_2`, name: 'II Śniadanie', time: '11:30', items: [], recipe: '' },
        { id: `m_${Date.now()}_3`, name: 'Obiad', time: '14:30', items: [], recipe: '' },
        { id: `m_${Date.now()}_4`, name: 'Podwieczorek', time: '17:30', items: [], recipe: '' },
        { id: `m_${Date.now()}_5`, name: 'Kolacja', time: '20:00', items: [], recipe: '' },
      ],
    };
    updateMealPlan(plan.id, {
      totalDays: nextNum,
      days: [...plan.days, newDay],
    });
    setSelectedDayNumber(nextNum);
  };

  const handleCopyDay = (source: number, target: number) => {
    duplicateDayInPlan(plan.id, source, target);
  };

  const handleOpenShoppingList = () => {
    setActiveTab('shopping');
  };

  const handleOpenPatientCard = () => {
    if (patient) {
      setSelectedPatientId(patient.id);
      setActiveTab('patients');
    }
  };

  return (
    <div id="meal-plan-editor" className="space-y-6 pb-20 md:pb-8">
      {/* Top Header Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 py-1.5 px-2.5 rounded-lg hover:bg-slate-100 transition-colors w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Wróć do listy jadłospisów</span>
          </button>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleOpenShoppingList}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold border border-slate-200 transition-colors"
            >
              <ShoppingCart className="w-3.5 h-3.5 text-emerald-600" />
              <span>Lista zakupów</span>
            </button>

            <button
              id="export-pdf-plan-btn"
              onClick={() => setIsPdfModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Eksportuj jadłospis (PDF)</span>
            </button>
          </div>
        </div>

        {/* Plan Title & Patient details */}
        <div className="pt-2 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={plan.title}
                onChange={e => updateMealPlan(plan.id, { title: e.target.value })}
                className="text-lg sm:text-xl font-bold text-slate-900 bg-transparent hover:bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 rounded-lg px-1.5 py-0.5 border-transparent focus:border-slate-300 w-full max-w-xl"
              />
            </div>

            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
              {patient ? (
                <button
                  onClick={handleOpenPatientCard}
                  className="font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Pacjent: {patient.firstName} {patient.lastName}</span>
                </button>
              ) : (
                <span>Brak przypisanego pacjenta</span>
              )}
              <span>•</span>
              <span>Dni diety: <strong className="text-slate-800">{plan.days.length}</strong></span>
              <span>•</span>
              <span>Okres: {formatDatePL(plan.startDate)} - {formatDatePL(plan.endDate)}</span>
            </div>
          </div>

          {/* Average daily macros vs target */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex items-center gap-4 text-xs shrink-0">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Średnia dobowa planu</span>
              <div className="font-bold text-slate-900 text-sm mt-0.5">
                <span className="text-emerald-700">{dailyAverage.calories} kcal</span>
                <span className="text-slate-400 font-normal text-xs"> / cel {plan.targetCalories || 1800}</span>
              </div>
            </div>
            <div className="text-[11px] text-slate-600 space-y-0.5 border-l border-slate-200 pl-3">
              <div>B: <strong className="text-blue-700">{dailyAverage.protein}g</strong> ({plan.targetProtein || 90}g)</div>
              <div>T: <strong className="text-amber-700">{dailyAverage.fat}g</strong> ({plan.targetFat || 60}g)</div>
              <div>W: <strong className="text-purple-700">{dailyAverage.carbs}g</strong> ({plan.targetCarbs || 220}g)</div>
            </div>
          </div>
        </div>
      </div>

      {/* Days Tabs Strip */}
      <div className="bg-white p-2.5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-1.5 overflow-x-auto">
        {plan.days.map(d => {
          const isSelected = d.dayNumber === selectedDayNumber;
          return (
            <button
              key={d.id}
              onClick={() => setSelectedDayNumber(d.dayNumber)}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all flex items-center gap-2 ${
                isSelected
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{d.dayName || `Dzień ${d.dayNumber}`}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-slate-800 text-emerald-300' : 'bg-slate-200 text-slate-600'}`}>
                {d.meals.length}
              </span>
            </button>
          );
        })}

        <button
          onClick={handleAddDay}
          className="px-3.5 py-2.5 rounded-xl font-semibold text-xs whitespace-nowrap text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center gap-1 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Dodaj kolejny dzień</span>
        </button>
      </div>

      {/* Active Day Content */}
      {currentDay && (
        <DayView
          key={currentDay.id}
          day={currentDay}
          mealPlan={plan}
          onUpdateDay={handleUpdateDay}
          onCopyDay={handleCopyDay}
        />
      )}

      {/* PDF Export Modal */}
      <ExportPdfModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        mealPlan={plan}
        patient={patient}
      />
    </div>
  );
};
