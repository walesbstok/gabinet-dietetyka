import React, { useEffect, useRef, useState } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import {
  decyzjaInstalacji,
  czyZainstalowana,
  czyIOS,
  KLUCZ_NIE_POKAZUJ,
  KLUCZ_OSTATNIE,
  KLUCZ_SESJA,
  type TrybInstalacji,
} from '../../lib/pwa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Okienko instalacji PWA. Montowane dopiero po zalogowaniu (AppGate),
 * sprawdzane raz na sesję logowania. „Później” odkłada o 24 h;
 * zaznaczone „Nie pokazuj więcej” wyłącza okienko na stałe.
 */
export const InstallPrompt: React.FC = () => {
  const [tryb, setTryb] = useState<TrybInstalacji>(null);
  const [niePokazuj, setNiePokazuj] = useState(false);
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const oczekujeRef = useRef(false);

  useEffect(() => {
    const naPrompt = (e: Event) => {
      e.preventDefault();
      promptRef.current = e as BeforeInstallPromptEvent;
      // Chrome zgłosił prompt po sprawdzeniu przy logowaniu — pokaż teraz.
      if (oczekujeRef.current) {
        oczekujeRef.current = false;
        localStorage.setItem(KLUCZ_OSTATNIE, String(Date.now()));
        setTryb('prompt');
      }
    };
    const naInstalacje = () => {
      localStorage.setItem(KLUCZ_NIE_POKAZUJ, '1');
      setTryb(null);
    };
    window.addEventListener('beforeinstallprompt', naPrompt);
    window.addEventListener('appinstalled', naInstalacje);

    let timer: number | undefined;
    try {
      if (!sessionStorage.getItem(KLUCZ_SESJA)) {
        sessionStorage.setItem(KLUCZ_SESJA, '1');
        const d = decyzjaInstalacji({
          zainstalowana: czyZainstalowana(),
          niePokazuj: localStorage.getItem(KLUCZ_NIE_POKAZUJ) === '1',
          ostatniePokazanie: Number(localStorage.getItem(KLUCZ_OSTATNIE)) || 0,
          teraz: Date.now(),
          maPrompt: !!promptRef.current,
          ios: czyIOS(),
        });
        if (d.pokaz) {
          timer = window.setTimeout(() => {
            localStorage.setItem(KLUCZ_OSTATNIE, String(Date.now()));
            setTryb(d.tryb);
          }, 600);
        } else if (d.powod === 'brak-promptu') {
          oczekujeRef.current = true;
        }
      }
    } catch {
      /* brak storage — nie pokazujemy, żeby nie spamować */
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', naPrompt);
      window.removeEventListener('appinstalled', naInstalacje);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  if (!tryb) return null;

  const zamknij = () => {
    if (niePokazuj) localStorage.setItem(KLUCZ_NIE_POKAZUJ, '1');
    setTryb(null);
  };
  const instaluj = async () => {
    if (niePokazuj) localStorage.setItem(KLUCZ_NIE_POKAZUJ, '1');
    setTryb(null);
    const p = promptRef.current;
    if (p) {
      await p.prompt();
      const wybor = await p.userChoice.catch(() => null);
      if (wybor?.outcome === 'accepted') localStorage.setItem(KLUCZ_NIE_POKAZUJ, '1');
      promptRef.current = null;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/50 flex items-end sm:items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      onClick={zamknij}
    >
      <div
        role="dialog"
        aria-label="Instalacja aplikacji Gabinet Dietetyka"
        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={zamknij}
          aria-label="Zamknij"
          className="absolute top-2 right-2 w-11 h-11 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
        <img src="./icons/icon-192.png" alt="" className="w-16 h-16 mx-auto rounded-2xl" />
        <h2 className="text-xl font-bold text-slate-900 mt-3">Zainstaluj Gabinet Dietetyka</h2>
        {tryb === 'ios' ? (
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Dodaj aplikację do ekranu głównego: stuknij{' '}
            <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
              <Share className="w-4 h-4" /> Udostępnij
            </span>
            , a potem{' '}
            <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
              <SquarePlus className="w-4 h-4" /> „Dodaj do ekranu głównego”
            </span>
            . Gabinet otworzy się jak zwykła aplikacja, na pełnym ekranie.
          </p>
        ) : (
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Dodaj aplikację do ekranu głównego — otworzy się jak zwykła aplikacja, na pełnym
            ekranie i szybciej niż w przeglądarce.
          </p>
        )}
        <label className="flex items-center justify-center gap-2.5 mt-4 min-h-[44px] cursor-pointer text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={niePokazuj}
            onChange={(e) => setNiePokazuj(e.target.checked)}
            className="w-5 h-5 accent-emerald-600"
          />
          Nie pokazuj więcej
        </label>
        <div className="flex flex-wrap gap-2.5 mt-3">
          {tryb === 'prompt' && (
            <button
              onClick={instaluj}
              className="flex-1 min-w-[140px] min-h-[52px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              <Download className="w-5 h-5" /> Zainstaluj
            </button>
          )}
          <button
            onClick={zamknij}
            className="flex-1 min-w-[140px] min-h-[52px] rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
          >
            {tryb === 'ios' ? 'Rozumiem' : 'Później'}
          </button>
        </div>
      </div>
    </div>
  );
};
