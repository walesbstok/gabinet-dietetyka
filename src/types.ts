export type PatientStatus = 'active' | 'completed';
export type PatientGoal = 'reduction' | 'maintenance' | 'mass' | 'medical';
export type Gender = 'K' | 'M';

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  createdAt: string; // ISO date string (YYYY-MM-DD)
  status: PatientStatus;
  /** ID klienta z systemu zewnętrznego (np. GMON) — tekst, np. "1234" albo "A9999" */
  externalId?: string;
  /** źródło externalId, np. 'gmon' */
  externalSource?: string;
  /** drugi numer zewnętrzny z pliku (Nr pacjenta) — tylko informacyjnie */
  externalNumber?: string;
  /** data urodzenia YYYY-MM-DD; wiek liczony z niej na bieżąco */
  birthDate?: string;
  /** karta z importu niepełna (brak imienia/nazwiska/celu) — do uzupełnienia */
  needsCompletion?: boolean;
  /** wiek w latach — zapas dla starych kart bez daty urodzenia */
  age: number;
  gender: Gender;
  height: number; // cm
  startingWeight: number; // kg
  targetWeight?: number; // kg
  goal?: PatientGoal;
  medicalCondition?: string; // np. insulinooporność, Hashimoto
  allergies: string[]; // tagi: np. Laktoza, Gluten, Orzechy
  allergiesNote?: string; // dodatkowe notatki do wykluczeń
  interviewNotes: string; // notatki z wywiadu żywieniowego
  phone?: string;
  email?: string;
  targetCalories?: number;
  targetProtein?: number;
  targetFat?: number;
  targetCarbs?: number;
}

export interface MeasurementSegment {
  fatPercent?: number;
  fatKg?: number;
  fatFreeMassKg?: number;
  muscleMassKg?: number;
  impedanceOhm?: number;
}

export interface MeasurementSegments {
  rightLeg?: MeasurementSegment;
  leftLeg?: MeasurementSegment;
  rightArm?: MeasurementSegment;
  leftArm?: MeasurementSegment;
  trunk?: MeasurementSegment;
}

export interface Measurement {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  /** dokładny czas pomiaru ISO (data+godzina) — deduplikacja importu */
  measuredAt?: string;
  weight: number; // kg
  waist?: number; // cm (talia)
  hips?: number; // cm (biodra)
  chest?: number; // cm (klatka piersiowa)
  biceps?: number; // cm
  notes?: string;
  // Skład ciała (Tanita) — wszystkie pola opcjonalne, stare pomiary ich nie mają
  heightCm?: number;
  clothingKg?: number;
  bmi?: number;
  ageAtMeasurement?: number;
  bodyFatPercent?: number;
  bodyFatKg?: number;
  muscleMassKg?: number;
  visceralFatLevel?: number;
  boneMassKg?: number;
  fatFreeMassKg?: number;
  bodyWaterKg?: number;
  /** BMR z urządzenia w kJ (wartość źródłowa z pliku GMON) */
  bmrKj?: number;
  /** BMR przeliczone na kcal */
  bmrKcal?: number;
  metabolicAge?: number;
  physiqueRating?: number;
  impedanceOhm?: number;
  phaseAngleDeg?: number;
  segments?: MeasurementSegments;
  /** źródło pomiaru, np. 'gmon-tanita' */
  source?: string;
  deviceModel?: string;
}

export type ProductCategory = 
  | 'nabial' 
  | 'mieso_ryby' 
  | 'warzywa_owoce' 
  | 'pieczywo_zboza' 
  | 'tluszcze_orzechy' 
  | 'nasiona_straczki' 
  | 'napoje_inne';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  calories: number; // kcal / 100g
  protein: number; // g / 100g
  fat: number; // g / 100g
  carbs: number; // g / 100g
  fiber?: number; // g / 100g
  unit?: string; // np. "100g", "1 szt (ok. 60g)"
  isCustom?: boolean;
}

export interface MealItem {
  id: string;
  productId: string;
  productName: string;
  category: ProductCategory;
  grams: number; // gramatura
  calories: number; // przeliczone dla gramatury
  protein: number;
  fat: number;
  carbs: number;
  note?: string; // np. "pokroić w kostkę"
}

export type MealType = 'breakfast' | 'second_breakfast' | 'lunch' | 'snack' | 'dinner' | 'custom';

export interface Meal {
  id: string;
  name: string; // "Śniadanie", "II Śniadanie", "Obiad", "Podwieczorek", "Kolacja"
  time?: string; // np. "08:00"
  items: MealItem[];
  recipe?: string; // sposób przygotowania / wskazówki
}

export interface MealPlanDay {
  id: string;
  dayNumber: number; // 1, 2, 3 ...
  dayName?: string; // np. "Dzień 1 (Poniedziałek)"
  date?: string; // YYYY-MM-DD
  meals: Meal[];
  notes?: string;
}

export interface MealPlan {
  id: string;
  patientId: string;
  title: string; // np. "Dieta redukcyjna 1800 kcal - Tydzień 1"
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  totalDays: number;
  days: MealPlanDay[];
  notes?: string;
  createdAt: string;
  targetCalories?: number;
  targetProtein?: number;
  targetFat?: number;
  targetCarbs?: number;
}

export type VisitType = 'first_consult' | 'checkup' | 'results_analysis' | 'plan_handover' | 'online_consult';
export type VisitStatus = 'scheduled' | 'completed' | 'cancelled';

export interface Visit {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMinutes: number;
  type: VisitType;
  status: VisitStatus;
  notes?: string;
  price?: number;
}

export interface ShoppingItem {
  productId: string;
  productName: string;
  category: ProductCategory;
  totalGrams: number;
  countOccurrences: number;
  checked: boolean;
}

export interface MacroTotals {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
}

export type ActiveTab = 'dashboard' | 'patients' | 'meal_plans' | 'products' | 'calendar' | 'shopping' | 'admin' | 'profil' | 'import';

// Konto / rola (tabela public.profiles w Supabase)
export type Rola = 'admin' | 'dietetyk' | 'pacjent';
export type StatusKonta = 'active' | 'pending';

export interface Profile {
  id: string;
  email: string;
  rola: Rola;
  status: StatusKonta;
  imie: string | null;
  nazwisko?: string | null;
  telefon?: string | null;
  /** tytuł/specjalizacja (dietetyk/admin) */
  tytul?: string | null;
  /** krótki opis (dietetyk/admin) */
  opis?: string | null;
  /** zdjęcie profilowe: skompresowany data URI (max 256 px) */
  avatar?: string | null;
  created_at?: string;
}
