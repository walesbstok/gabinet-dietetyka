import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from '../config';

/**
 * Klient Supabase albo null, gdy baza nie jest skonfigurowana
 * (brak .env / placeholdery). Aplikacja pokazuje wtedy ekran
 * „Baza niepodłączona” zamiast się wysypywać.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
