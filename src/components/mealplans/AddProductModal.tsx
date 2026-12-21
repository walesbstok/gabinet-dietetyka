import React, { useState, useMemo } from 'react';
import { X, Search, Plus, Apple, Check, Filter } from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { Product, ProductCategory, MealItem } from '../../types';
import { CATEGORY_LABELS, calculateItemMacros, CATEGORY_COLORS } from '../../utils/nutrition';

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  mealName: string;
  onAddProduct: (item: Omit<MealItem, 'id'>) => void;
}

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  onClose,
  mealName,
  onAddProduct,
}) => {
  const { products } = useDiet();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [grams, setGrams] = useState<number>(100);
  const [note, setNote] = useState('');

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
      const matchCat = selectedCategory === 'all' || p.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [products, search, selectedCategory]);

  if (!isOpen) return null;

  const currentMacros = selectedProduct ? calculateItemMacros(selectedProduct, grams) : null;

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || grams <= 0) return;

    const macros = calculateItemMacros(selectedProduct, grams);

    onAddProduct({
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      category: selectedProduct.category,
      grams: Number(grams),
      calories: macros.calories,
      protein: macros.protein,
      fat: macros.fat,
      carbs: macros.carbs,
      note: note.trim() || undefined,
    });

    // Reset & close
    setSelectedProduct(null);
    setGrams(100);
    setNote('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Dodaj produkt do posiłku</h3>
              <p className="text-xs text-slate-500">Posiłek: <span className="font-semibold text-emerald-700">{mealName}</span></p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* Step 1: Search & Filter */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Szukaj produktu (np. płatki owsiane, pierś z kurczaka, oliwa, banan)..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 bg-slate-50/50"
              />
            </div>

            {/* Quick Categories */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-slate-900 text-white font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Wszystkie
              </button>
              {Object.entries(CATEGORY_LABELS).map(([catKey, label]) => {
                const isSel = selectedCategory === catKey;
                return (
                  <button
                    type="button"
                    key={catKey}
                    onClick={() => setSelectedCategory(catKey as ProductCategory)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                      isSel
                        ? 'bg-emerald-600 text-white font-bold'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Product List Selection */}
          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto divide-y divide-slate-100">
            {filteredProducts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Nie znaleziono produktów spełniających kryteria.
              </div>
            ) : (
              filteredProducts.map(p => {
                const isSelected = selectedProduct?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => handleSelectProduct(p)}
                    className={`p-2.5 px-3 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-950 font-semibold'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{p.name}</span>
                        {p.isCustom && (
                          <span className="text-[9px] font-bold px-1 rounded bg-amber-100 text-amber-800">
                            Własny
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {CATEGORY_LABELS[p.category]} • {p.calories} kcal / 100g (B: {p.protein}g, T: {p.fat}g, W: {p.carbs}g)
                      </div>
                    </div>

                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Step 3: Grammage and Live Calculation */}
          {selectedProduct && (
            <form onSubmit={handleSubmit} className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-200/70 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Wybrany produkt: {selectedProduct.name}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Baza na 100g: {selectedProduct.calories} kcal | B: {selectedProduct.protein}g | T: {selectedProduct.fat}g | W: {selectedProduct.carbs}g
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Gramatura (g):</label>
                  <input
                    type="number"
                    min="1"
                    max="5000"
                    step="1"
                    required
                    value={grams}
                    onChange={e => setGrams(Number(e.target.value))}
                    className="w-24 px-3 py-1.5 rounded-lg border border-emerald-300 font-bold text-sm text-emerald-900 bg-white focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Live recalculated macros */}
              {currentMacros && (
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-emerald-200/60 text-center">
                  <div className="bg-white p-2 rounded-lg border border-emerald-100">
                    <span className="text-[10px] text-slate-500 font-semibold block">Kalorie</span>
                    <span className="text-sm font-bold text-emerald-700">{currentMacros.calories} kcal</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-emerald-100">
                    <span className="text-[10px] text-slate-500 font-semibold block">Białko</span>
                    <span className="text-sm font-bold text-blue-700">{currentMacros.protein} g</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-emerald-100">
                    <span className="text-[10px] text-slate-500 font-semibold block">Tłuszcz</span>
                    <span className="text-sm font-bold text-amber-700">{currentMacros.fat} g</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-emerald-100">
                    <span className="text-[10px] text-slate-500 font-semibold block">Węglowodany</span>
                    <span className="text-sm font-bold text-purple-700">{currentMacros.carbs} g</span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Wskazówka kulinarna dla pacjenta (opcjonalnie)
                </label>
                <input
                  type="text"
                  placeholder="np. zblendować z bananem, podsmażyć bez tłuszczu, zjeść na surowo..."
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Dodaj do posiłku</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
