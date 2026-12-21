// Czysta logika ról — bez zależności od Reacta/Supabase, testowalna w Node
// (tests/roles.test.mjs). Ta sama logika jest egzekwowana po stronie bazy
// przez RLS; tutaj decyduje tylko o tym, który widok pokazać.

export type Rola = 'admin' | 'dietetyk' | 'pacjent';
export type StatusKonta = 'active' | 'pending';

export interface ProfileLike {
  rola: Rola;
  status: StatusKonta;
}

/** Który ekran główny pokazać po zalogowaniu. */
export type WidokGlowny = 'gabinet' | 'pacjent' | 'oczekiwanie' | 'brak-profilu';

export function widokDlaProfilu(profile: ProfileLike | null | undefined): WidokGlowny {
  if (!profile) return 'brak-profilu';
  // Pacjent i dietetyk ze statusem pending czekają na zatwierdzenie.
  if (profile.status !== 'active') return 'oczekiwanie';
  if (profile.rola === 'pacjent') return 'pacjent';
  // admin = główny dietetyk: widzi gabinet (plus panel admina).
  return 'gabinet';
}

export const jestAdminem = (p: ProfileLike | null | undefined): boolean =>
  !!p && p.rola === 'admin' && p.status === 'active';

export const jestAktywnymDietetykiem = (p: ProfileLike | null | undefined): boolean =>
  !!p && (p.rola === 'dietetyk' || p.rola === 'admin') && p.status === 'active';

export const mozeZatwierdzacKonta = jestAktywnymDietetykiem;

export const jestPacjentem = (p: ProfileLike | null | undefined): boolean =>
  !!p && p.rola === 'pacjent' && p.status === 'active';

/**
 * Status nadawany przy rejestracji (lustro triggera w schema.sql):
 * pacjent i dietetyk czekają na zatwierdzenie przez administratora
 * lub aktywnego dietetyka. Roli admin nie da się wybrać przy rejestracji.
 */
export function statusPoRejestracji(wybranaRola: string): { rola: Rola; status: StatusKonta } {
  if (wybranaRola === 'dietetyk') return { rola: 'dietetyk', status: 'pending' };
  return { rola: 'pacjent', status: 'pending' };
}

export const etykietaRoli = (rola: Rola): string =>
  rola === 'admin' ? 'Administrator (główny dietetyk)' : rola === 'dietetyk' ? 'Dietetyk' : 'Pacjent';
