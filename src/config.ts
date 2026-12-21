// Jedyne miejsce konfiguracji Supabase.
// Wartości pochodzą ze zmiennych środowiskowych Vite (plik .env lokalnie,
// sekrety/variables w GitHub Actions przy publikacji). Klucz "anon" jest
// publiczny z założenia — o dostępie do danych decydują polityki RLS
// (supabase/schema.sql). Nigdy nie umieszczaj tu klucza service_role.

const PLACEHOLDER_URL = 'https://yrodztxjikridwdyslqk.supabase.co';
const PLACEHOLDER_KEY = 'sb_publishable_0LtqST3eomuXKbOgAIEIPw_psgAy3yo';

export const SUPABASE_URL: string =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || PLACEHOLDER_URL;

export const SUPABASE_ANON_KEY: string =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || PLACEHOLDER_KEY;

/** Czy konfiguracja wygląda na prawdziwą (a nie placeholder / brak). */
export const isSupabaseConfigured = (): boolean =>
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 20;
