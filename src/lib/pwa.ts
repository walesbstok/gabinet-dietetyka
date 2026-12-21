// Logika okienka instalacji PWA (czysta funkcja — testy w tests/pwa.test.mjs).
// Sprawdzane po zalogowaniu, raz na sesję. „Później” odkłada o 24 h,
// „Nie pokazuj więcej” wyłącza na stałe (localStorage), mimo braku instalacji.

export type TrybInstalacji = 'prompt' | 'ios' | null;

export interface DecyzjaInstalacji {
  pokaz: boolean;
  tryb: TrybInstalacji;
  powod: 'zainstalowana' | 'nie-pokazuj' | 'pozniej' | 'brak-promptu' | null;
}

export const DOBA_MS = 24 * 60 * 60 * 1000;

export function decyzjaInstalacji(o: {
  zainstalowana: boolean;
  niePokazuj: boolean;
  ostatniePokazanie: number;
  teraz: number;
  maPrompt: boolean;
  ios: boolean;
}): DecyzjaInstalacji {
  if (o.zainstalowana) return { pokaz: false, tryb: null, powod: 'zainstalowana' };
  if (o.niePokazuj) return { pokaz: false, tryb: null, powod: 'nie-pokazuj' };
  if (o.ostatniePokazanie && o.teraz - o.ostatniePokazanie < DOBA_MS) {
    return { pokaz: false, tryb: null, powod: 'pozniej' };
  }
  if (o.maPrompt) return { pokaz: true, tryb: 'prompt', powod: null };
  if (o.ios) return { pokaz: true, tryb: 'ios', powod: null };
  return { pokaz: false, tryb: null, powod: 'brak-promptu' };
}

export const KLUCZ_NIE_POKAZUJ = 'gabinet-pwa-nie-pokazuj';
export const KLUCZ_OSTATNIE = 'gabinet-pwa-ostatnie-pokazanie';
export const KLUCZ_SESJA = 'gabinet-pwa-sprawdzono-sesja';

export function czyZainstalowana(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function czyIOS(): boolean {
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
