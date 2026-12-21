import React, { useState, useEffect } from 'react';
import { X, Apple, Check } from 'lucide-react';
import { Product, ProductCategory } from '../../types';
import { CATEGORY_LABELS } from '../../utils/nutrition';

interface ProductFormModalProps {
  isOpen: boolean;
  initialData?: Product | null;
  onClose: () => void;
  onSubmit: (product: Omit<Product, 'id' | 'isCustom'>) => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  initialData,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('warzywa_owoce');
  const [calories, setCalories] = useState<number>(100);
  const [protein, setProtein] = useState<number>(5);
  const [fat, setFat] = useState<number>(2);
  const [carbs, setCarbs] = useState<number>(15);
  const [fiber, setFiber] = useState<string>('');
  const [unit, setUnit] = useState('100g');

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setCategory(initialData.category);
      setCalories(initialData.calories);
      setProtein(initialData.protein);
      setFat(initialData.fat);
      setCarbs(initialData.carbs);
      setFiber(initialData.fiber !== undefined ? String(initialData.fiber) : '');
      setUnit(initialData.unit || '100g');
    } else {
      setName('');
      setCategory('warzywa_owoce');
      setCalories(100);
      setProtein(5);
      setFat(2);
      setCarbs(15);
      setFiber('');
      setUnit('100g');
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onSubmit({
      name: name.trim(),
      category,
      calories: Number(calories) || 0,
      protein: Number(protein) || 0,
      fat: Number(fat) || 0,
      carbs: Number(carbs) || 0,
      fiber: fiber ? Number(fiber) : undefined,
      unit: unit.trim() || '100g',
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Apple className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                {initialData ? 'Edytuj produkt w bazie' : 'Dodaj własny produkt'}
              </h3>
              <p className="text-xs text-slate-500">Wartości odżywcze podawane w przeliczeniu na 100g</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nazwa produktu *</label>
            <input
              type="text"
              required
              placeholder="np. Twaróg półtłusty, Oliwa z oliwek..."
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategoria produktu *</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
              >
                {Object.entries(CATEGORY_LABELS).map(([catKey, label]) => (
                  <option key={catKey} value={catKey}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jednostka domyślna</label>
              <input
                type="text"
                placeholder="np. 100g, 1 sztuka (ok. 60g)"
                value={unit}
                onChange={e => setUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
            <span className="text-xs font-bold text-slate-800 block">Makroskładniki na 100g produktu:</span>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kalorie (kcal) *</label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  required
                  value={calories}
                  onChange={e => setCalories(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Białko (g) *</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={protein}
                  onChange={e => setProtein(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-bold text-blue-700 focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tłuszcz (g) *</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={fat}
                  onChange={e => setFat(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-bold text-amber-700 focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Węglowodany (g) *</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={carbs}
                  onChange={e => setCarbs(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-bold text-purple-700 focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Błonnik w g (opcjonalnie)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder="np. 3.5"
                value={fiber}
                onChange={e => setFiber(e.target.value)}
                className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Anuluj
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{initialData ? 'Zapisz zmiany' : 'Dodaj produkt'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
