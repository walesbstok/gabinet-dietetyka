import React, { useRef, useState } from 'react';
import { 
  X, 
  Download, 
  Printer, 
  FileText, 
  Check, 
  ShoppingCart, 
  UtensilsCrossed, 
  User, 
  Calendar,
  Sparkles,
  Flame
} from 'lucide-react';
import { MealPlan, Patient } from '../../types';
import { 
  calculatePlanDailyAverage, 
  calculateDayTotals, 
  calculateMealTotals, 
  generateShoppingListFromPlan, 
  CATEGORY_LABELS, 
  formatDatePL, patientAge } from '../../utils/nutrition';
import jsPDF from 'jspdf';
import { formatMeasure } from '../../lib/formatMeasure.js';
import html2canvas from 'html2canvas';

interface ExportPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  mealPlan: MealPlan;
  patient?: Patient;
}

export const ExportPdfModal: React.FC<ExportPdfModalProps> = ({
  isOpen,
  onClose,
  mealPlan,
  patient,
}) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [includeShoppingList, setIncludeShoppingList] = useState(true);
  const [includeRecipes, setIncludeRecipes] = useState(true);

  if (!isOpen) return null;

  const planAverages = calculatePlanDailyAverage(mealPlan);
  const shoppingListGrouped = generateShoppingListFromPlan(mealPlan);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!printRef.current) return;
    setIsGenerating(true);

    try {
      const element = printRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const imgWidth = 210; // A4 width in mm
      const pageHeight = 297; // A4 height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const cleanFileName = `Jadlospis_${patient ? `${patient.firstName}_${patient.lastName}` : 'Pacjent'}_${mealPlan.totalDays}dni.pdf`;
      pdf.save(cleanFileName);
    } catch (err) {
      console.error('PDF export error:', err);
      // Fallback to native print
      window.print();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 flex flex-col max-h-[95vh] my-auto">
        {/* Modal Controls Bar */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Eksport jadłospisu do PDF i wydruku</h3>
              <p className="text-xs text-slate-500">Elegancki dokument z logo, tabelami posiłków i listą zakupów</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Drukuj</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              disabled={isGenerating}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isGenerating ? 'Generowanie...' : 'Pobierz PDF'}</span>
            </button>

            <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-700 ml-1">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Export Options Bar */}
        <div className="px-5 py-2.5 bg-slate-100/70 border-b border-slate-200 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
          <span className="font-semibold text-slate-900">Opcje wydruku:</span>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeShoppingList}
              onChange={e => setIncludeShoppingList(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span>Dołącz zagregowaną listę zakupów</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeRecipes}
              onChange={e => setIncludeRecipes(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span>Dołącz przepisy i wskazówki kulinarne</span>
          </label>
        </div>

        {/* Printable Document Preview */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-200/50">
          <div
            ref={printRef}
            id="diet-printable-document"
            className="bg-white max-w-[800px] mx-auto p-8 sm:p-10 shadow-lg rounded-xl text-slate-800 space-y-8 font-sans"
          >
            {/* Header Document */}
            <div className="border-b-2 border-emerald-600 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-sm">
                    GD
                  </div>
                  <div>
                    <h1 className="text-xl font-black text-slate-900 tracking-tight">GABINET DIETETYCZNY</h1>
                    <p className="text-[11px] text-emerald-700 font-semibold uppercase tracking-wider">
                      Indywidualny Plan Żywieniowy
                    </p>
                  </div>
                </div>
              </div>

              <div className="text-right text-xs text-slate-600 space-y-0.5">
                <div className="font-bold text-slate-900">Data wydania: {formatDatePL(mealPlan.createdAt)}</div>
                <div>Okres stosowania: {formatDatePL(mealPlan.startDate)} - {formatDatePL(mealPlan.endDate)}</div>
                <div className="text-emerald-700 font-semibold">{mealPlan.totalDays} dni diety</div>
              </div>
            </div>

            {/* Patient & Diet Target Summary Box */}
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Dane pacjenta</span>
                <div className="text-base font-bold text-slate-900">
                  {patient ? `${patient.firstName} ${patient.lastName}` : 'Pacjent Gabinetu'}
                </div>
                {patient && (
                  <div className="text-slate-600 mt-1 space-y-0.5">
                    <div>Wiek: {patientAge(patient)} lat • Płeć: {patient.gender === 'K' ? 'Kobieta' : 'Mężczyzna'} • Wzrost: {formatMeasure(patient.height)} cm</div>
                    {patient.allergies && patient.allergies.length > 0 && (
                      <div className="text-rose-700 font-semibold">
                        Wykluczenia: {patient.allergies.join(', ')}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Założenia kaloryczne diety</span>
                <div className="grid grid-cols-4 gap-2 text-center mt-1">
                  <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                    <span className="text-[9px] text-slate-400 block font-bold">ENERGIA</span>
                    <span className="font-bold text-emerald-700">{mealPlan.targetCalories || 1800} kcal</span>
                  </div>
                  <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                    <span className="text-[9px] text-slate-400 block font-bold">BIAŁKO</span>
                    <span className="font-bold text-slate-800">{mealPlan.targetProtein || 90}g</span>
                  </div>
                  <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                    <span className="text-[9px] text-slate-400 block font-bold">TŁUSZCZ</span>
                    <span className="font-bold text-slate-800">{mealPlan.targetFat || 60}g</span>
                  </div>
                  <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                    <span className="text-[9px] text-slate-400 block font-bold">WĘGLE</span>
                    <span className="font-bold text-slate-800">{mealPlan.targetCarbs || 220}g</span>
                  </div>
                </div>
              </div>
            </div>

            {/* General Instructions / Notes */}
            {mealPlan.notes && (
              <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-200 text-xs text-emerald-950 leading-relaxed">
                <span className="font-bold block text-emerald-900 mb-0.5">Zalecenia ogólne od dietetyka:</span>
                {mealPlan.notes}
              </div>
            )}

            {/* Days & Meals Tables */}
            <div className="space-y-8">
              {mealPlan.days.map(day => {
                const dayTotals = calculateDayTotals(day);

                return (
                  <div key={day.id} className="border border-slate-200 rounded-xl overflow-hidden page-break-inside-avoid">
                    {/* Day Header */}
                    <div className="bg-slate-800 text-white px-4 py-2.5 flex items-center justify-between">
                      <span className="font-bold text-sm">{day.dayName || `Dzień ${day.dayNumber}`}</span>
                      <div className="text-xs text-emerald-300 font-semibold flex items-center gap-2">
                        <span>{dayTotals.calories} kcal</span>
                        <span>•</span>
                        <span>B: {dayTotals.protein}g</span>
                        <span>•</span>
                        <span>T: {dayTotals.fat}g</span>
                        <span>•</span>
                        <span>W: {dayTotals.carbs}g</span>
                      </div>
                    </div>

                    {/* Day Meals */}
                    <div className="divide-y divide-slate-100 p-3 space-y-3">
                      {day.meals.map((meal, mIdx) => {
                        const mTotals = calculateMealTotals(meal);

                        return (
                          <div key={meal.id} className="pt-2 first:pt-0 space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-[10px]">
                                  {mIdx + 1}
                                </span>
                                <span>{meal.name}</span>
                                {meal.time && <span className="text-slate-400 font-normal">({meal.time})</span>}
                              </div>
                              <span className="text-emerald-700 font-semibold">
                                {mTotals.calories} kcal (B:{mTotals.protein}g, T:{mTotals.fat}g, W:{mTotals.carbs}g)
                              </span>
                            </div>

                            {/* Products Table */}
                            {meal.items.length > 0 ? (
                              <div className="bg-slate-50/70 rounded-lg p-2 text-xs border border-slate-100">
                                <table className="w-full text-left">
                                  <thead>
                                    <tr className="text-[10px] text-slate-400 uppercase font-semibold border-b border-slate-200 pb-1">
                                      <th className="py-1">Produkt</th>
                                      <th className="py-1 text-right">Gramatura</th>
                                      <th className="py-1 text-right">Kcal</th>
                                      <th className="py-1 text-right">B / T / W</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {meal.items.map(it => (
                                      <tr key={it.id} className="text-slate-700">
                                        <td className="py-1 font-medium">
                                          {it.productName}
                                          {it.note && <span className="text-slate-400 text-[10px] block">{it.note}</span>}
                                        </td>
                                        <td className="py-1 text-right font-bold text-slate-900">{it.grams} g</td>
                                        <td className="py-1 text-right text-emerald-700 font-semibold">{it.calories}</td>
                                        <td className="py-1 text-right text-slate-500 text-[11px]">
                                          {it.protein} / {it.fat} / {it.carbs}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <p className="text-[11px] text-slate-400 italic">Brak wpisanych produktów</p>
                            )}

                            {/* Meal Recipe */}
                            {includeRecipes && meal.recipe && (
                              <div className="text-[11px] text-slate-600 bg-amber-50/50 p-2 rounded border border-amber-100 italic">
                                <span className="font-semibold text-amber-900 not-italic">Sposób przygotowania: </span>
                                {meal.recipe}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Aggregated Shopping List */}
            {includeShoppingList && (
              <div className="border-t-2 border-slate-300 pt-6 space-y-4 page-break-inside-avoid">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-emerald-700" />
                  <h3 className="font-bold text-base text-slate-900 uppercase tracking-wide">
                    Lista Zakupów na Cały Okres Diety ({mealPlan.totalDays} dni)
                  </h3>
                </div>
                <p className="text-xs text-slate-500">
                  Zsumowane gramatury wszystkich produktów potrzebnych do przygotowania posiłków:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {Object.entries(shoppingListGrouped).map(([catKey, items]) => {
                    if (items.length === 0) return null;

                    return (
                      <div key={catKey} className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs">
                        <h4 className="font-bold text-slate-900 pb-1.5 mb-2 border-b border-slate-200">
                          {CATEGORY_LABELS[catKey as any]}
                        </h4>
                        <ul className="space-y-1">
                          {items.map(it => (
                            <li key={it.productId} className="flex items-center justify-between text-slate-700">
                              <span>• {it.productName}</span>
                              <span className="font-bold text-slate-900 shrink-0 ml-2">
                                {it.totalGrams >= 1000 ? `${(it.totalGrams / 1000).toFixed(2)} kg` : `${it.totalGrams} g`}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Document Footer */}
            <div className="border-t border-slate-200 pt-4 text-center text-[10px] text-slate-400">
              Dokument wygenerowany automatycznie przez Gabinet Dietetyczny • Życzymy smacznego i sukcesów w realizacji celów!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
