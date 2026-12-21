import React, { useState } from 'react';
import { X, Copy, ArrowRight } from 'lucide-react';
import { MealPlan } from '../../types';

interface DayCopyModalProps {
  isOpen: boolean;
  onClose: () => void;
  mealPlan: MealPlan;
  currentDayNumber: number;
  onCopyDay: (sourceDayNumber: number, targetDayNumber: number) => void;
}

export const DayCopyModal: React.FC<DayCopyModalProps> = ({
  isOpen,
  onClose,
  mealPlan,
  currentDayNumber,
  onCopyDay,
}) => {
  const [sourceDay, setSourceDay] = useState<number>(currentDayNumber);
  const [targetDay, setTargetDay] = useState<number>(currentDayNumber < mealPlan.totalDays ? currentDayNumber + 1 : 1);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sourceDay === targetDay) return;
    onCopyDay(sourceDay, targetDay);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <Copy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Kopiowanie posiłków między dniami</h3>
              <p className="text-xs text-slate-500">Powiel zestaw posiłków i gramatury</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kopiuj z (źródło):</label>
              <select
                value={sourceDay}
                onChange={e => setSourceDay(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-teal-500 bg-white"
              >
                {mealPlan.days.map(d => (
                  <option key={d.dayNumber} value={d.dayNumber}>
                    {d.dayName || `Dzień ${d.dayNumber}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Wklej do (cel):</label>
              <select
                value={targetDay}
                onChange={e => setTargetDay(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-teal-500 bg-white"
              >
                {mealPlan.days.map(d => (
                  <option key={d.dayNumber} value={d.dayNumber} disabled={d.dayNumber === sourceDay}>
                    {d.dayName || `Dzień ${d.dayNumber}`} {d.dayNumber === sourceDay ? '(ten sam)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <span className="font-bold block mb-0.5">Uwaga:</span>
            Wszystkie istniejące posiłki w <strong>Dniu {targetDay}</strong> zostaną zastąpione posiłkami z <strong>Dnia {sourceDay}</strong>.
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={sourceDay === targetDay}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Skopiuj dzień</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
