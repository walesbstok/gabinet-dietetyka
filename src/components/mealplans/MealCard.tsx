import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Clock, 
  ChefHat, 
  Edit3, 
  ChevronDown, 
  ChevronUp,
  Apple
} from 'lucide-react';
import { Meal, MealItem, Product } from '../../types';
import { calculateMealTotals, calculateItemMacros, CATEGORY_COLORS, CATEGORY_LABELS } from '../../utils/nutrition';
import { useDiet } from '../../context/DietContext';

interface MealCardProps {
  meal: Meal;
  mealIndex: number;
  onUpdateMeal: (updatedMeal: Meal) => void;
  onOpenAddProduct: (mealName: string, mealId: string) => void;
  onDeleteMeal?: () => void;
}

export const MealCard: React.FC<MealCardProps> = ({
  meal,
  mealIndex,
  onUpdateMeal,
  onOpenAddProduct,
  onDeleteMeal,
}) => {
  const { products } = useDiet();
  const [showRecipeInput, setShowRecipeInput] = useState(!!meal.recipe);
  const [isEditingTime, setIsEditingTime] = useState(false);

  const mealTotals = calculateMealTotals(meal);

  // Update item grammage and recalculate macros
  const handleGrammageChange = (itemId: string, newGrams: number) => {
    const validGrams = Math.max(1, newGrams || 0);
    const updatedItems = meal.items.map(item => {
      if (item.id !== itemId) return item;
      
      const product = products.find(p => p.id === item.productId);
      if (!product) {
        // Recalculate roughly from original ratio
        const ratio = validGrams / (item.grams || 1);
        return {
          ...item,
          grams: validGrams,
          calories: Math.round(item.calories * ratio),
          protein: Math.round(item.protein * ratio * 10) / 10,
          fat: Math.round(item.fat * ratio * 10) / 10,
          carbs: Math.round(item.carbs * ratio * 10) / 10,
        };
      }

      const freshMacros = calculateItemMacros(product, validGrams);
      return {
        ...item,
        grams: validGrams,
        calories: freshMacros.calories,
        protein: freshMacros.protein,
        fat: freshMacros.fat,
        carbs: freshMacros.carbs,
      };
    });

    onUpdateMeal({
      ...meal,
      items: updatedItems,
    });
  };

  const handleDeleteItem = (itemId: string) => {
    onUpdateMeal({
      ...meal,
      items: meal.items.filter(it => it.id !== itemId),
    });
  };

  const handleRecipeChange = (recipeText: string) => {
    onUpdateMeal({
      ...meal,
      recipe: recipeText,
    });
  };

  const handleTimeChange = (timeVal: string) => {
    onUpdateMeal({
      ...meal,
      time: timeVal,
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden transition-all hover:border-slate-300">
      {/* Meal Header */}
      <div className="p-3.5 sm:p-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center">
            {mealIndex + 1}
          </span>
          <div>
            <h4 className="font-bold text-sm text-slate-900">{meal.name}</h4>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              <Clock className="w-3 h-3 text-slate-400" />
              {isEditingTime ? (
                <input
                  type="time"
                  value={meal.time || '08:00'}
                  onChange={e => handleTimeChange(e.target.value)}
                  onBlur={() => setIsEditingTime(false)}
                  autoFocus
                  className="px-1.5 py-0.5 rounded border border-slate-300 text-xs bg-white"
                />
              ) : (
                <button
                  onClick={() => setIsEditingTime(true)}
                  className="hover:underline hover:text-slate-800"
                  title="Kliknij, aby zmienić godzinę"
                >
                  {meal.time || 'Ustaw godzinę'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Meal Macro Pill */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
            <span className="font-bold text-emerald-700">{mealTotals.calories} kcal</span>
            <span className="text-slate-300">•</span>
            <span className="text-blue-700 font-medium">B: {mealTotals.protein}g</span>
            <span className="text-slate-300">•</span>
            <span className="text-amber-700 font-medium">T: {mealTotals.fat}g</span>
            <span className="text-slate-300">•</span>
            <span className="text-purple-700 font-medium">W: {mealTotals.carbs}g</span>
          </div>

          <button
            onClick={() => onOpenAddProduct(meal.name, meal.id)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dodaj produkt</span>
          </button>
        </div>
      </div>

      {/* Items List */}
      <div className="p-3.5 sm:p-4 space-y-2">
        {meal.items.length === 0 ? (
          <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <Apple className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
            <p className="text-xs font-semibold text-slate-600">Brak składników w tym posiłku</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Dodaj produkty z bazy, aby obliczyć kalorie i makroskładniki</p>
            <button
              onClick={() => onOpenAddProduct(meal.name, meal.id)}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg border border-emerald-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Wybierz produkt z bazy</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            {meal.items.map(item => {
              const catColor = CATEGORY_COLORS[item.category] || { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' };

              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/70 hover:bg-slate-50 border border-slate-200/70 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-slate-900 truncate">{item.productName}</span>
                      <span className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${catColor.bg} ${catColor.text} ${catColor.border}`}>
                        {CATEGORY_LABELS[item.category]?.split(' ')[0]}
                      </span>
                    </div>
                    {item.note && (
                      <p className="text-[10px] text-slate-500 italic mt-0.5">
                        "{item.note}"
                      </p>
                    )}
                  </div>

                  {/* Grammage editor + Macro display */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="1"
                        step="5"
                        value={item.grams}
                        onChange={e => handleGrammageChange(item.id, Number(e.target.value))}
                        className="w-16 px-2 py-1 rounded-lg border border-slate-300 font-bold text-xs text-slate-900 bg-white text-right focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="text-xs text-slate-500 font-medium">g</span>
                    </div>

                    <div className="text-[11px] text-slate-600 font-medium flex items-center gap-1.5 bg-white px-2 py-1 rounded-lg border border-slate-200">
                      <span className="font-bold text-emerald-700">{item.calories} kcal</span>
                      <span className="text-slate-300">|</span>
                      <span>B: {item.protein}g</span>
                      <span>T: {item.fat}g</span>
                      <span>W: {item.carbs}g</span>
                    </div>

                    <button
                      onClick={() => handleDeleteItem(item.id)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Usuń składnik"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recipe / Preparation section */}
        <div className="pt-2">
          {!showRecipeInput && !meal.recipe ? (
            <button
              onClick={() => setShowRecipeInput(true)}
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              <ChefHat className="w-3.5 h-3.5" />
              <span>Dodaj przepis / sposób przygotowania</span>
            </button>
          ) : (
            <div className="space-y-1 bg-amber-50/40 p-3 rounded-xl border border-amber-200/60">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                  <ChefHat className="w-3.5 h-3.5 text-amber-700" />
                  <span>Sposób przygotowania posiłku dla pacjenta:</span>
                </label>
                {!meal.recipe && (
                  <button
                    onClick={() => setShowRecipeInput(false)}
                    className="text-[10px] text-slate-400 hover:text-slate-600"
                  >
                    Ukryj pole
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                placeholder="np. Płatki zalej wrzątkiem lub mlekiem. Dodaj pokrojonego banana i orzechy. Posyp cynamonem..."
                value={meal.recipe || ''}
                onChange={e => handleRecipeChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-amber-300 text-xs bg-white focus:ring-2 focus:ring-amber-500 text-slate-800"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
