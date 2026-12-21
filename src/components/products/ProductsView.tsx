import React, { useState } from 'react';
import { 
  Apple, 
  Plus, 
  Search, 
  Filter, 
  Edit3, 
  Trash2, 
  Flame, 
  Sparkles, 
  Check, 
  Tag 
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { Product, ProductCategory } from '../../types';
import { CATEGORY_LABELS, CATEGORY_COLORS } from '../../utils/nutrition';
import { ProductFormModal } from './ProductFormModal';
import { useAuth } from '../../context/AuthContext';
import { jestAdminem } from '../../lib/roles';

export const ProductsView: React.FC = () => {
  const { products, addProduct, updateProduct, deleteProduct } = useDiet();
  const { profile } = useAuth();
  // Produkty wspólne (seed) edytuje tylko admin; własne — ich właściciel.
  const canEdit = (prod: Product) => !!prod.isCustom || jestAdminem(profile);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>('all');
  const [onlyCustom, setOnlyCustom] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === 'all' || p.category === selectedCategory;
    const matchesCustom = !onlyCustom || !!p.isCustom;
    return matchesSearch && matchesCat && matchesCustom;
  });

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingProduct(null);
    setIsModalOpen(true);
  };

  return (
    <div id="products-module" className="space-y-6 pb-20 md:pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Baza produktów i wartości odżywczych
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Przeszukuj oficjalną bazę produktów oraz dodawaj własne pozycje do bilansowania jadłospisów.
          </p>
        </div>

        <button
          id="add-custom-product-btn"
          onClick={handleAddNew}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Dodaj własny produkt</span>
        </button>
      </div>

      {/* Search and Category Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="search-products-input"
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Wyszukaj produkt (np. kurczak, banan, oliwa, jajko, twaróg)..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50/50"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-100 select-none">
              <input
                type="checkbox"
                checked={onlyCustom}
                onChange={e => setOnlyCustom(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
              />
              <span>Tylko moje produkty ({products.filter(p => p.isCustom).length})</span>
            </label>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition-colors ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white font-bold'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Wszystkie ({products.length})
          </button>
          {Object.entries(CATEGORY_LABELS).map(([catKey, label]) => {
            const count = products.filter(p => p.category === catKey).length;
            const isSel = selectedCategory === catKey;
            return (
              <button
                key={catKey}
                onClick={() => setSelectedCategory(catKey as ProductCategory)}
                className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  isSel
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{label.split(' ')[0]}</span>
                <span className={`text-[10px] px-1 rounded ${isSel ? 'bg-emerald-700 text-emerald-100' : 'bg-slate-200 text-slate-500'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Apple className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">Nie znaleziono produktów</p>
            <p className="text-xs text-slate-400 mt-1">Zmień frazę wyszukiwania lub dodaj nowy produkt do bazy</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Produkt / Kategoria</th>
                  <th className="px-4 py-3.5">Kalorie / 100g</th>
                  <th className="px-4 py-3.5">Białko (B)</th>
                  <th className="px-4 py-3.5">Tłuszcz (T)</th>
                  <th className="px-4 py-3.5">Węglowodany (W)</th>
                  <th className="px-4 py-3.5">Błonnik</th>
                  <th className="px-5 py-3.5 text-right">Akcje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal">
                {filteredProducts.map(prod => {
                  const catColor = CATEGORY_COLORS[prod.category] || { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' };

                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{prod.name}</span>
                          {prod.isCustom && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200">
                              Własny
                            </span>
                          )}
                        </div>
                        <div className="mt-1">
                          <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${catColor.bg} ${catColor.text} ${catColor.border}`}>
                            {CATEGORY_LABELS[prod.category]}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-bold text-emerald-700">
                        {prod.calories} kcal
                      </td>

                      <td className="px-4 py-3.5 font-semibold text-blue-700">
                        {prod.protein} g
                      </td>

                      <td className="px-4 py-3.5 font-semibold text-amber-700">
                        {prod.fat} g
                      </td>

                      <td className="px-4 py-3.5 font-semibold text-purple-700">
                        {prod.carbs} g
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {prod.fiber !== undefined ? `${prod.fiber} g` : '-'}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {canEdit(prod) && (
                          <button
                            onClick={() => handleEdit(prod)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="Edytuj produkt"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          )}

                          {canEdit(prod) && (
                            <button
                              onClick={() => setProductToDelete(prod)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Usuń własny produkt"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Product Form Modal */}
      <ProductFormModal
        isOpen={isModalOpen}
        initialData={editingProduct}
        onClose={() => {
          setIsModalOpen(false);
          setEditingProduct(null);
        }}
        onSubmit={pData => {
          if (editingProduct) {
            updateProduct(editingProduct.id, pData);
          } else {
            addProduct(pData);
          }
        }}
      />

      {/* Delete Confirmation Modal */}
      {productToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-2">Usunąć produkt?</h3>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              Czy na pewno chcesz usunąć własny produkt <strong>{productToDelete.name}</strong> z bazy?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setProductToDelete(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs"
              >
                Anuluj
              </button>
              <button
                onClick={() => {
                  deleteProduct(productToDelete.id);
                  setProductToDelete(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-xs"
              >
                Usuń
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
