import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';

interface AuthContextType {
  /** true, dopóki nie wiemy, czy jest sesja i profil */
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  /** błąd pobrania profilu (np. nieuruchomiony schema.sql) */
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  /** Zwraca komunikat błędu albo informację o konieczności potwierdzenia e-maila. */
  signUp: (
    email: string,
    password: string,
    imie: string,
    rola: 'pacjent' | 'dietetyk',
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const fetchProfile = useCallback(async (userId: string) => {
    if (!supabase) return;
    let { data, error } = await supabase
      .from('profiles')
      .select('id, email, rola, status, imie, nazwisko, telefon, tytul, opis, avatar, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      // Baza sprzed supabase/profile.sql (brak kolumn profilu) — pobierz podstawę,
      // żeby aplikacja działała do czasu wklejenia SQL.
      ({ data, error } = await supabase
        .from('profiles')
        .select('id, email, rola, status, imie, created_at')
        .eq('id', userId)
        .maybeSingle());
    }
    if (error) {
      setProfile(null);
      setProfileError(
        `Nie udało się pobrać profilu (${error.message}). ` +
          'Sprawdź, czy w Supabase uruchomiono supabase/schema.sql.',
      );
      return;
    }
    setProfileError(null);
    // data === null: trigger nie utworzył profilu (np. konto założone przed
    // uruchomieniem schema.sql) — App pokaże ekran z instrukcją.
    setProfile((data as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled) return;
      setSession(data.session);
      if (data.session) await fetchProfile(data.session.user.id);
      if (!cancelled) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        await fetchProfile(newSession.user.id);
      } else {
        setProfile(null);
        setProfileError(null);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = async (email: string, password: string): Promise<string | null> => {
    if (!supabase) return 'Baza nie jest podłączona.';
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    return error ? tlumaczBladAuth(error.message) : null;
  };

  const signUp = async (
    email: string,
    password: string,
    imie: string,
    rola: 'pacjent' | 'dietetyk',
  ) => {
    if (!supabase) return { error: 'Baza nie jest podłączona.', needsEmailConfirmation: false };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      // Trigger handle_new_user czyta te metadane i tworzy profil:
      // pacjent i dietetyk -> pending (zatwierdza admin lub aktywny dietetyk).
      options: { data: { imie: imie.trim(), rola } },
    });
    if (error) return { error: tlumaczBladAuth(error.message), needsEmailConfirmation: false };
    // Brak sesji po rejestracji = włączone potwierdzanie adresu e-mail.
    return { error: null, needsEmailConfirmation: !data.session };
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (session) await fetchProfile(session.user.id);
  };

  return (
    <AuthContext.Provider
      value={{ loading, session, profile, profileError, signIn, signUp, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};

function tlumaczBladAuth(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Nieprawidłowy e-mail lub hasło.';
  if (m.includes('email not confirmed'))
    return 'Adres e-mail nie został jeszcze potwierdzony — sprawdź skrzynkę pocztową.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'Konto z tym adresem e-mail już istnieje. Zaloguj się.';
  if (m.includes('password')) return 'Hasło jest za słabe (min. 6 znaków).';
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Za dużo prób. Odczekaj chwilę i spróbuj ponownie.';
  return message;
}
