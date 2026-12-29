import { Meal, MealItem, MealPlan, MealPlanDay, MacroTotals, Patient, Product, ProductCategory, ShoppingItem } from '../types';

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  nabial: 'Nabiał i jajka',
  mieso_ryby: 'Mięso, ryby i owoce morza',
  warzywa_owoce: 'Warzywa i owoce',
  pieczywo_zboza: 'Pieczywo, kasze, makarony i zboża',
  tluszcze_orzechy: 'Tłuszcze, orzechy i nasiona',
  nasiona_straczki: 'Strączki i przetwory roślinne',
  napoje_inne: 'Przyprawy, dodatki i inne',
};

export const CATEGORY_COLORS: Record<ProductCategory, { bg: string; text: string; border: string }> = {
  nabial: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  mieso_ryby: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  warzywa_owoce: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  pieczywo_zboza: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  tluszcze_orzechy: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  nasiona_straczki: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
  napoje_inne: { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-300' },
};

/**
 * Calculates macro totals from a list of meal items
 */
export function calculateItemMacros(product: Product, grams: number): Omit<MealItem, 'id' | 'productId' | 'productName' | 'category' | 'grams' | 'note'> {
  const factor = (grams || 0) / 100;
  return {
    calories: Math.round(product.calories * factor),
    protein: Math.round(product.protein * factor * 10) / 10,
    fat: Math.round(product.fat * factor * 10) / 10,
    carbs: Math.round(product.carbs * factor * 10) / 10,
  };
}

/**
 * Sums macros for a single meal
 */
export function calculateMealTotals(meal: Meal): MacroTotals {
  return (meal.items || []).reduce(
    (acc, item) => ({
      calories: acc.calories + (item.calories || 0),
      protein: Math.round((acc.protein + (item.protein || 0)) * 10) / 10,
      fat: Math.round((acc.fat + (item.fat || 0)) * 10) / 10,
      carbs: Math.round((acc.carbs + (item.carbs || 0)) * 10) / 10,
    }),
    { calories: 0, protein: 0, fat: 0, carbs: 0 }
  );
}

/**
 * Sums macros for a single day
 */
export function calculateDayTotals(day: MealPlanDay): MacroTotals {
  return (day.meals || []).reduce(
    (acc, meal) => {
      const mealTotals = calculateMealTotals(meal);
      return {
        calories: acc.calories + mealTotals.calories,
        protein: Math.round((acc.protein + mealTotals.protein) * 10) / 10,
        fat: Math.round((acc.fat + mealTotals.fat) * 10) / 10,
        carbs: Math.round((acc.carbs + mealTotals.carbs) * 10) / 10,
      };
    },
    { calories: 0, protein: 0, fat: 0, carbs: 0 }
  );
}

/**
 * Calculates average daily macros for an entire meal plan
 */
export function calculatePlanDailyAverage(plan: MealPlan): MacroTotals {
  if (!plan.days || plan.days.length === 0) {
    return { calories: 0, protein: 0, fat: 0, carbs: 0 };
  }

  const totals = plan.days.reduce(
    (acc, day) => {
      const dayTotals = calculateDayTotals(day);
      return {
        calories: acc.calories + dayTotals.calories,
        protein: acc.protein + dayTotals.protein,
        fat: acc.fat + dayTotals.fat,
        carbs: acc.carbs + dayTotals.carbs,
      };
    },
    { calories: 0, protein: 0, fat: 0, carbs: 0 }
  );

  const daysCount = plan.days.length;
  return {
    calories: Math.round(totals.calories / daysCount),
    protein: Math.round((totals.protein / daysCount) * 10) / 10,
    fat: Math.round((totals.fat / daysCount) * 10) / 10,
    carbs: Math.round((totals.carbs / daysCount) * 10) / 10,
  };
}

/**
 * Aggregates all meal items across all days in a meal plan to build a smart shopping list
 */
export function generateShoppingListFromPlan(plan: MealPlan): Record<ProductCategory, ShoppingItem[]> {
  const map: Record<string, ShoppingItem> = {};

  (plan.days || []).forEach(day => {
    (day.meals || []).forEach(meal => {
      (meal.items || []).forEach(item => {
        const key = `${item.productId}_${item.productName}`;
        if (!map[key]) {
          map[key] = {
            productId: item.productId,
            productName: item.productName,
            category: item.category || 'napoje_inne',
            totalGrams: 0,
            countOccurrences: 0,
            checked: false,
          };
        }
        map[key].totalGrams += item.grams || 0;
        map[key].countOccurrences += 1;
      });
    });
  });

  // Group by category
  const grouped: Record<ProductCategory, ShoppingItem[]> = {
    nabial: [],
    mieso_ryby: [],
    warzywa_owoce: [],
    pieczywo_zboza: [],
    tluszcze_orzechy: [],
    nasiona_straczki: [],
    napoje_inne: [],
  };

  Object.values(map).forEach(item => {
    const cat = item.category in grouped ? item.category : 'napoje_inne';
    grouped[cat].push(item);
  });

  // Sort items alphabetically within each category
  Object.keys(grouped).forEach(cat => {
    grouped[cat as ProductCategory].sort((a, b) => a.productName.localeCompare(b.productName, 'pl'));
  });

  return grouped;
}

/**
 * Antropometric calculators
 */
export function calculateBMI(weightKg: number, heightCm: number): { bmi: number; label: string; color: string } {
  if (!weightKg || !heightCm || heightCm <= 0) return { bmi: 0, label: '-', color: 'text-slate-600' };
  const heightM = heightCm / 100;
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;

  let label = 'Prawidłowa masa ciała';
  let color = 'text-emerald-700 bg-emerald-50';

  if (bmi < 18.5) {
    label = 'Niedowaga';
    color = 'text-amber-700 bg-amber-50';
  } else if (bmi >= 25 && bmi < 30) {
    label = 'Nadwaga';
    color = 'text-orange-700 bg-orange-50';
  } else if (bmi >= 30 && bmi < 35) {
    label = 'Otyłość I stopnia';
    color = 'text-rose-700 bg-rose-50';
  } else if (bmi >= 35) {
    label = 'Otyłość II/III stopnia';
    color = 'text-rose-800 bg-rose-100 font-semibold';
  }

  return { bmi, label, color };
}

/**
 * Calculates Basal Metabolic Rate (BMR/PPM) using Mifflin-St Jeor equation
 */
export function calculateBMR(weightKg: number, heightCm: number, ageYears: number, gender: 'K' | 'M'): number {
  if (!weightKg || !heightCm || !ageYears) return 0;
  // Mifflin-St Jeor Formula
  // M: 10 * w + 6.25 * h - 5 * a + 5
  // K: 10 * w + 6.25 * h - 5 * a - 161
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  const bmr = gender === 'M' ? base + 5 : base - 161;
  return Math.round(bmr);
}

/**
 * Calculates Total Metabolic Rate (TDEE/CPM) with activity factor
 */
export function calculateCPM(bmr: number, pal: number = 1.4): number {
  return Math.round(bmr * pal);
}

/**
 * Format date nicely in Polish
 */
export function formatDatePL(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const [year, month, day] = dateStr.split('-');
    if (!year || !month || !day) return dateStr;
    return `${day}.${month}.${year}`;
  } catch {
    return dateStr;
  }
}

/** Wiek z daty urodzenia (pełne lata) na dzień `at` (domyślnie dziś). */
export function calculateAge(birthDate?: string, at: Date = new Date()): number | null {
  if (!birthDate) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthDate);
  if (!m) return null;
  const birth = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(birth.getTime()) || birth > at) return null;
  let age = at.getFullYear() - birth.getFullYear();
  const monthDiff = at.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && at.getDate() < birth.getDate())) age -= 1;
  return age >= 0 && age <= 130 ? age : null;
}

/** Wiek pacjenta: z daty urodzenia, a dla starych kart z pola age. */
export function patientAge(patient: Pick<Patient, 'birthDate' | 'age'>, at: Date = new Date()): number {
  return calculateAge(patient.birthDate, at) ?? patient.age ?? 0;
}
