import React, { useState } from 'react';
import { 
  ShoppingCart, 
  Check, 
  Copy, 
  Printer, 
  Sparkles, 
  Filter, 
  CheckSquare, 
  Square,
  ArrowRight,
  UtensilsCrossed
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { ProductCategory, ShoppingItem } from '../../types';
import { generateShoppingListFromPlan, CATEGORY_LABELS, CATEGORY_COLORS } from '../../utils/nutrition';

export const ShoppingListView: React.FC = () => {
  const { mealPlans, patients, selectedMealPlanId, setSelectedMealPlanId, setActiveTab } = useDiet();

  const [activePlanId, setActivePlanId] = useState<string>(
    selectedMealPlanId || (mealPlans[0]?.id || '')
  );

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [copiedNotification, setCopiedNotification] = useState(false);

  const currentPlan = mealPlans.find(p => p.id === activePlanId) || mealPlans[0];
  const patient = currentPlan ? patients.find(p => p.id === currentPlan.patientId) : null;

  const groupedItems = currentPlan ? generateShoppingListFromPlan(currentPlan) : null;

  const toggleCheck = (itemKey: string) => {
    setCheckedItems(prev => ({
      ...prev,
      [itemKey]: !prev[itemKey],
    }));
  };

  const handleCopyText = () => {
    if (!groupedItems || !currentPlan) return;

    let text = `🛒 LISTA ZAKUPÓW - ${currentPlan.title}\n`;
    if (patient) text += `Pacjent: ${patient.firstName} ${patient.lastName}\n`;
    text += `Okres: ${currentPlan.totalDays} dni\n\n`;

    Object.entries(groupedItems).forEach(([catKey, items]) => {
      if (items.length === 0) return;
      text += `📍 ${CATEGORY_LABELS[catKey as ProductCategory]}:\n`;
      items.forEach(it => {
        const amountStr = it.totalGrams >= 1000 ? `${(it.totalGrams / 1000).toFixed(2)} kg` : `${it.totalGrams} g`;
        text += `  - [ ] ${it.productName}: ${amountStr}\n`;
      });
      text += `\n`;
    });

    navigator.clipboard.writeText(text);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const totalItemsCount = groupedItems
    ? Object.values(groupedItems).reduce((sum, list) => sum + list.length, 0)
    : 0;

  const checkedCount = Object.values(checkedItems).filter(Boolean).length;

  return (
    <div id="shopping-list-module" className="space-y-6 pb-20 md:pb-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Automatyczna lista zakupów
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Wygenerowana na podstawie zaplanowanych posiłków i gramatur, logicznie pogrupowana działami.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyText}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold border border-slate-200 transition-colors"
          >
            {copiedNotification ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
            <span>{copiedNotification ? 'Skopiowano do schowka!' : 'Kopiuj tekst'}</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Drukuj listę</span>
          </button>
        </div>
      </div>

      {/* Plan Selector & Progress */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Wybierz jadłospis:</label>
          <select
            value={activePlanId}
            onChange={e => setActivePlanId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-emerald-500 max-w-sm"
          >
            {mealPlans.map(p => {
              const pat = patients.find(patItem => patItem.id === p.patientId);
              return (
                <option key={p.id} value={p.id}>
                  {p.title} {pat ? `(${pat.firstName} ${pat.lastName})` : ''}
                </option>
              );
            })}
          </select>
        </div>

        {totalItemsCount > 0 && (
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span>Skompletowano: <strong className="text-emerald-700 font-bold">{checkedCount}</strong> / {totalItemsCount} pozycji</span>
            <button
              onClick={() => setCheckedItems({})}
              className="text-[11px] font-semibold text-slate-400 hover:text-slate-700 underline"
            >
              Odznacz wszystkie
            </button>
          </div>
        )}
      </div>

      {/* Shopping Categories List */}
      {!currentPlan || !groupedItems || totalItemsCount === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-500 shadow-xs">
          <ShoppingCart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-700">Brak produktów na liście zakupów</p>
          <p className="text-xs text-slate-400 mt-1">Upewnij się, że wybrany jadłospis zawiera posiłki z dodanymi produktami</p>
          <button
            onClick={() => setActiveTab('meal_plans')}
            className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs"
          >
            Przejdź do kreatora jadłospisów
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Object.entries(groupedItems).map(([catKey, items]) => {
            if (items.length === 0) return null;
            const catColor = CATEGORY_COLORS[catKey as ProductCategory] || { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' };

            return (
              <div
                key={catKey}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                    <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${catColor.text.replace('text-', 'bg-')}`}></span>
                      {CATEGORY_LABELS[catKey as ProductCategory]}
                    </h3>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {items.length}
                    </span>
                  </div>

                  <ul className="space-y-2">
                    {items.map(it => {
                      const itemKey = `${it.productId}_${it.productName}`;
                      const isChecked = !!checkedItems[itemKey];

                      return (
                        <li
                          key={itemKey}
                          onClick={() => toggleCheck(itemKey)}
                          className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 select-none ${
                            isChecked
                              ? 'bg-slate-50 border-slate-200/60 opacity-60'
                              : 'bg-slate-50/50 hover:bg-slate-50 border-slate-200/80'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span className={`text-xs font-medium truncate ${isChecked ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                              {it.productName}
                            </span>
                          </div>

                          <span className={`text-xs font-bold shrink-0 ${isChecked ? 'text-slate-400' : 'text-emerald-700'}`}>
                            {it.totalGrams >= 1000 ? `${(it.totalGrams / 1000).toFixed(2)} kg` : `${it.totalGrams} g`}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
