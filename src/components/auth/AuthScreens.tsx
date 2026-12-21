import React, { useState } from 'react';
import { UtensilsCrossed, DatabaseZap, Hourglass, UserRound, Stethoscope, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
    <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white">
          <UtensilsCrossed className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-bold text-lg text-slate-900 leading-tight">Gabinet Dietetyka</h1>
          <p className="text-xs text-emerald-600 font-medium">Jadłospisy • pacjenci • pomiary</p>
        </div>
      </div>
      {children}
    </div>
  </div>
);

const inputCls =
  'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';
const btnCls =
  'w-full py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors';

/** Baza Supabase nie jest skonfigurowana (brak .env / placeholdery). */
export const NoDatabaseScreen: React.FC = () => (
  <Shell>
    <div className="flex items-center gap-2 text-amber-700 font-semibold mb-3">
      <DatabaseZap className="w-5 h-5" /> Baza niepodłączona
    </div>
    <p className="text-sm text-slate-600 leading-relaxed mb-4">
      Aplikacja nie ma jeszcze podłączonej bazy Supabase, więc logowanie i dane są niedostępne.
      Administratorze — wykonaj kroki z pliku <code className="bg-slate-100 px-1 rounded">README.md</code>:
    </p>
    <ol className="text-sm text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
      <li>Załóż darmowy projekt na supabase.com.</li>
      <li>
        W SQL Editor uruchom cały plik{' '}
        <code className="bg-slate-100 px-1 rounded">supabase/schema.sql</code>.
      </li>
      <li>
        Uzupełnij <code className="bg-slate-100 px-1 rounded">.env</code> (URL projektu i klucz
        anon) i zbuduj aplikację ponownie.
      </li>
    </ol>
  </Shell>
);

/** Pacjent/dietetyk po rejestracji czeka na zatwierdzenie konta. */
export const PendingScreen: React.FC = () => {
  const { profile, session, signOut, refreshProfile } = useAuth();
  const emailPotwierdzony = Boolean(session?.user?.email_confirmed_at);
  return (
    <Shell>
      <div className="flex items-center gap-2 text-amber-700 font-semibold mb-3">
        <Hourglass className="w-5 h-5" />{' '}
        {emailPotwierdzony ? 'Konto oczekuje na zatwierdzenie' : 'Najpierw potwierdź adres e-mail'}
      </div>
      <p className="text-sm text-slate-600 leading-relaxed mb-4">
        {emailPotwierdzony ? (
          <>
            Adres e-mail konta {profile?.rola === 'dietetyk' ? 'dietetyka' : 'pacjenta'}{' '}
            <strong>{profile?.email}</strong> jest potwierdzony. Konto czeka teraz na zatwierdzenie
            przez administratora lub dietetyka gabinetu — dopiero po zatwierdzeniu uzyskasz dostęp
            {profile?.rola === 'pacjent' ? ' i utworzy się Twoja kartoteka' : ''}. Po zatwierdzeniu
            odśwież status lub zaloguj się ponownie.
          </>
        ) : (
          <>
            Konto <strong>{profile?.email}</strong> zostało utworzone, ale adres e-mail nie jest
            jeszcze potwierdzony. Kliknij link w wiadomości, którą wysłaliśmy na ten adres.
            Dopiero po potwierdzeniu e-maila konto pojawi się administratorowi do zatwierdzenia.
          </>
        )}
      </p>
      <div className="space-y-2">
        <button onClick={refreshProfile} className={btnCls}>
          <span className="inline-flex items-center gap-2">
            <RefreshCw className="w-4 h-4" /> Sprawdź status ponownie
          </span>
        </button>
        <button
          onClick={signOut}
          className="w-full py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium text-sm hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-2">
            <LogOut className="w-4 h-4" /> Wyloguj
          </span>
        </button>
      </div>
    </Shell>
  );
};

/** Zalogowany, ale brak wiersza w profiles (np. konto sprzed schema.sql). */
export const NoProfileScreen: React.FC = () => {
  const { session, profileError, signOut, refreshProfile } = useAuth();
  return (
    <Shell>
      <div className="font-semibold text-slate-900 mb-3">Brak profilu konta</div>
      <p className="text-sm text-slate-600 leading-relaxed mb-4">
        Jesteś zalogowany jako <strong>{session?.user.email}</strong>, ale w bazie nie ma profilu
        tego konta. Zwykle oznacza to, że konto powstało przed uruchomieniem{' '}
        <code className="bg-slate-100 px-1 rounded">supabase/schema.sql</code> — uruchom go
        (ponownie) w SQL Editorze Supabase, a potem odśwież.
      </p>
      {profileError && <p className="text-sm text-red-600 mb-4">{profileError}</p>}
      <div className="space-y-2">
        <button onClick={refreshProfile} className={btnCls}>
          Odśwież
        </button>
        <button
          onClick={signOut}
          className="w-full py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium text-sm hover:bg-slate-50"
        >
          Wyloguj
        </button>
      </div>
    </Shell>
  );
};

export const AuthScreen: React.FC = () => {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [rola, setRola] = useState<'pacjent' | 'dietetyk'>('pacjent');
  const [imie, setImie] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    if (mode === 'login') {
      const err = await signIn(email, password);
      if (err) setError(err);
    } else {
      const { error: err, needsEmailConfirmation } = await signUp(email, password, imie, rola);
      if (err) {
        setError(err);
      } else if (needsEmailConfirmation) {
        setInfo(
          'Konto utworzone. Potwierdź adres e-mail, klikając link wysłany na Twoją skrzynkę, a potem zaloguj się. Konto będzie dodatkowo wymagało zatwierdzenia przez administratora lub dietetyka gabinetu.',
        );
        setMode('login');
      } else {
        setInfo('Konto utworzone — czeka na zatwierdzenie przez administratora lub dietetyka.');
      }
    }
    setBusy(false);
  };

  return (
    <Shell>
      <div className="grid grid-cols-2 gap-1 bg-slate-100 rounded-xl p-1 mb-5">
        {(['login', 'register'] as const).map(m => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
              mode === m ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            {m === 'login' ? 'Logowanie' : 'Rejestracja'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === 'register' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRola('pacjent')}
                className={`flex flex-col items-center gap-1 py-3 rounded-xl border text-sm font-medium ${
                  rola === 'pacjent'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 text-slate-600'
                }`}
              >
                <UserRound className="w-5 h-5" /> Jestem pacjentem
              </button>
              <button
                type="button"
                onClick={() => setRola('dietetyk')}
                className={`flex flex-col items-center gap-1 py-3 rounded-xl border text-sm font-medium ${
                  rola === 'dietetyk'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 text-slate-600'
                }`}
              >
                <Stethoscope className="w-5 h-5" /> Jestem dietetykiem
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {rola === 'pacjent'
                ? 'Użyj tego samego adresu e-mail, który podałeś dietetykowi — po zatwierdzeniu konta aplikacja połączy je z Twoją kartą pacjenta. Konto wymaga zatwierdzenia przez administratora lub dietetyka.'
                : 'Konto dietetyka wymaga zatwierdzenia przez administratora lub innego dietetyka gabinetu.'}
            </p>
            <input
              className={inputCls}
              placeholder="Imię i nazwisko"
              value={imie}
              onChange={e => setImie(e.target.value)}
              autoComplete="name"
            />
          </>
        )}
        <input
          className={inputCls}
          type="email"
          required
          placeholder="Adres e-mail"
          value={email}
          onChange={e => setEmail(e.target.value)}
          autoComplete="email"
        />
        <input
          className={inputCls}
          type="password"
          required
          minLength={6}
          placeholder="Hasło (min. 6 znaków)"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {info && <p className="text-sm text-emerald-700">{info}</p>}
        <button type="submit" disabled={busy} className={btnCls}>
          {busy ? 'Chwila…' : mode === 'login' ? 'Zaloguj się' : 'Załóż konto'}
        </button>
      </form>
    </Shell>
  );
};
