import React, { useState } from 'react';
import { 
  Plus, 
  Copy, 
  Flame, 
  AlertCircle, 
  CheckCircle2, 
  UtensilsCrossed, 
  FileText,
  Calendar
} from 'lucide-react';
import { MealPlan, MealPlanDay, Meal, MealItem } from '../../types';
import { calculateDayTotals } from '../../utils/nutrition';
import { MealCard } from './MealCard';
import { AddProductModal } from './AddProductModal';
import { DayCopyModal } from './DayCopyModal';

interface DayViewProps {
  day: MealPlanDay;
  mealPlan: MealPlan;
  onUpdateDay: (updatedDay: MealPlanDay) => void;
  onCopyDay: (sourceDayNumber: number, targetDayNumber: number) => void;
}

export const DayView: React.FC<DayViewProps> = ({
  day,
  mealPlan,
  onUpdateDay,
  onCopyDay,
}) => {
  const [activeMealForAdd, setActiveMealForAdd] = useState<{ id: string; name: string } | null>(null);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);

  const dayTotals = calculateDayTotals(day);
  const targetCal = mealPlan.targetCalories || 1800;
  const targetP = mealPlan.targetProtein || 90;
  const targetF = mealPlan.targetFat || 60;
  const targetC = mealPlan.targetCarbs || 220;

  const calDiff = dayTotals.calories - targetCal;
  const calPercent = Math.min(150, Math.round((dayTotals.calories / targetCal) * 100));

  const handleUpdateMeal = (mealIndex: number, updatedMeal: Meal) => {
    const newMeals = [...day.meals];
    newMeals[mealIndex] = updatedMeal;
    onUpdateDay({
      ...day,
      meals: newMeals,
    });
  };

  const handleAddProductToMeal = (itemData: Omit<MealItem, 'id'>) => {
    if (!activeMealForAdd) return;

    const newItem: MealItem = {
      ...itemData,
      id: `it_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };

    const newMeals = day.meals.map(m => {
      if (m.id === activeMealForAdd.id) {
        return {
          ...m,
          items: [...m.items, newItem],
        };
      }
      return m;
    });

    onUpdateDay({
      ...day,
      meals: newMeals,
    });
  };

  const handleAddCustomMeal = () => {
    const newMeal: Meal = {
      id: `m_custom_${Date.now()}`,
      name: `Dodatkowy posiłek ${day.meals.length + 1}`,
      time: '19:00',
      items: [],
      recipe: '',
    };
    onUpdateDay({
      ...day,
      meals: [...day.meals, newMeal],
    });
  };

  return (
    <div className="space-y-6">
      {/* Day Top Bar with Daily Macro Balances & Targets */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-lg text-slate-900">{day.dayName || `Dzień ${day.dayNumber}`}</h3>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                {day.meals.length} posiłki
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Bilans dobowy dla tego dnia w porównaniu z celem pacjenta
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCopyModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold border border-teal-200 transition-colors shadow-2xs"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Kopiuj posiłki z / do innego dnia</span>
            </button>
          </div>
        </div>

        {/* Macro Gauge Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          {/* Calories */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500 uppercase">Kalorie</span>
              <Flame className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-emerald-800">{dayTotals.calories}</span>
              <span className="text-xs text-slate-400">/ {targetCal} kcal</span>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  Math.abs(calDiff) <= 100 ? 'bg-emerald-500' : calDiff > 100 ? 'bg-rose-500' : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, calPercent)}%` }}
              ></div>
            </div>
            <div className="text-[10px] font-semibold mt-1 text-slate-500">
              {calDiff === 0 ? 'Dokładnie cel' : calDiff > 0 ? `+${calDiff} kcal ponad cel` : `${calDiff} kcal do celu`}
            </div>
          </div>

          {/* Protein */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-500 uppercase block">Białko</span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-blue-700">{dayTotals.protein} g</span>
              <span className="text-xs text-slate-400">/ {targetP} g</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-2 font-medium">
              {Math.round((dayTotals.protein / targetP) * 100)}% realizacji celu
            </div>
          </div>

          {/* Fat */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-500 uppercase block">Tłuszcz</span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-amber-700">{dayTotals.fat} g</span>
              <span className="text-xs text-slate-400">/ {targetF} g</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-2 font-medium">
              {Math.round((dayTotals.fat / targetF) * 100)}% realizacji celu
            </div>
          </div>

          {/* Carbs */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-500 uppercase block">Węglowodany</span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-purple-700">{dayTotals.carbs} g</span>
              <span className="text-xs text-slate-400">/ {targetC} g</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-2 font-medium">
              {Math.round((dayTotals.carbs / targetC) * 100)}% realizacji celu
            </div>
          </div>
        </div>
      </div>

      {/* Meals Container */}
      <div className="space-y-4">
        {day.meals.map((meal, idx) => (
          <MealCard
            key={meal.id}
            meal={meal}
            mealIndex={idx}
            onUpdateMeal={updated => handleUpdateMeal(idx, updated)}
            onOpenAddProduct={(mName, mId) => setActiveMealForAdd({ name: mName, id: mId })}
          />
        ))}

        {/* Add custom meal button */}
        <div className="text-center pt-2">
          <button
            onClick={handleAddCustomMeal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors border border-slate-200"
          >
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>Dodaj kolejny posiłek do tego dnia</span>
          </button>
        </div>
      </div>

      {/* Add Product Modal */}
      {activeMealForAdd && (
        <AddProductModal
          isOpen={!!activeMealForAdd}
          mealName={activeMealForAdd.name}
          onClose={() => setActiveMealForAdd(null)}
          onAddProduct={handleAddProductToMeal}
        />
      )}

      {/* Day Copy Modal */}
      <DayCopyModal
        isOpen={isCopyModalOpen}
        mealPlan={mealPlan}
        currentDayNumber={day.dayNumber}
        onClose={() => setIsCopyModalOpen(false)}
        onCopyDay={onCopyDay}
      />
    </div>
  );
};
