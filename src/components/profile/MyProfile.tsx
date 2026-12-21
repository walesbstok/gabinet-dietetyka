import React, { useRef, useState } from 'react';
import { Camera, Trash2, UserRound } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { etykietaRoli, jestAktywnymDietetykiem } from '../../lib/roles';
import { Avatar, pelnaNazwa } from './Avatar';

/**
 * „Mój profil” dla każdej roli: imię, nazwisko, telefon, zdjęcie,
 * a dla dietetyka/admina tytuł/specjalizacja i krótki opis.
 * Zapis przez RPC update_my_profile (biała lista pól w bazie) —
 * roli, statusu ani e-maila zmienić się tu nie da.
 * Zdjęcie kompresowane w przeglądarce do max 256×256 px (JPEG),
 * zapisywane jako data URI w profiles.avatar (limit w bazie 200 tys. znaków).
 */
export const MyProfile: React.FC = () => {
  const { profile, refreshProfile } = useAuth();
  const [imie, setImie] = useState(profile?.imie ?? '');
  const [nazwisko, setNazwisko] = useState(profile?.nazwisko ?? '');
  const [telefon, setTelefon] = useState(profile?.telefon ?? '');
  const [tytul, setTytul] = useState(profile?.tytul ?? '');
  const [opis, setOpis] = useState(profile?.opis ?? '');
  // undefined = zdjęcie bez zmian; null = usuń; string = nowe zdjęcie
  const [noweZdjecie, setNoweZdjecie] = useState<string | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!profile) return null;
  const dietetyk = jestAktywnymDietetykiem(profile);
  const podglad = { ...profile, imie, nazwisko, avatar: noweZdjecie === undefined ? profile.avatar : noweZdjecie };

  const wybierzZdjecie = (file: File) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const max = 256;
      const skala = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * skala));
      canvas.height = Math.max(1, Math.round(img.height * skala));
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      let data = canvas.toDataURL('image/jpeg', 0.82);
      if (data.length > 190000) data = canvas.toDataURL('image/jpeg', 0.6);
      if (data.length > 195000) {
        setMsg({ ok: false, text: 'Zdjęcie jest za duże nawet po kompresji — wybierz inne.' });
        return;
      }
      setNoweZdjecie(data);
      setMsg(null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setMsg({ ok: false, text: 'Nie udało się wczytać zdjęcia (obsługiwane: JPG, PNG, WebP).' });
    };
    img.src = url;
  };

  const zapisz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    setMsg(null);
    const { error } = await supabase.rpc('update_my_profile', {
      p_imie: imie,
      p_nazwisko: nazwisko,
      p_telefon: telefon,
      p_tytul: dietetyk ? tytul : (profile.tytul ?? ''),
      p_opis: dietetyk ? opis : (profile.opis ?? ''),
      p_avatar: typeof noweZdjecie === 'string' ? noweZdjecie : null,
      p_usun_avatar: noweZdjecie === null,
    });
    setSaving(false);
    if (error) {
      setMsg({
        ok: false,
        text: error.message.includes('update_my_profile')
          ? 'Baza nie ma jeszcze profili — administrator musi wkleić supabase/profile.sql w Supabase.'
          : `Nie udało się zapisać: ${error.message}`,
      });
      return;
    }
    setNoweZdjecie(undefined);
    await refreshProfile();
    setMsg({ ok: true, text: 'Profil zapisany ✓' });
  };

  const inputCls =
    'block w-full mt-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500';
  const labelCls = 'text-sm text-slate-600';

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 max-w-2xl">
      <h2 className="font-bold text-slate-900 text-lg flex items-center gap-2 mb-1">
        <UserRound className="w-5 h-5 text-emerald-600" /> Mój profil
      </h2>
      <p className="text-sm text-slate-500 mb-5">
        {profile.email} • {etykietaRoli(profile.rola)}
      </p>

      <form onSubmit={zapisz} className="space-y-4">
        <div className="flex items-center gap-4">
          <Avatar profile={podglad} size={72} />
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Camera className="w-4 h-4" /> {podglad.avatar ? 'Zmień zdjęcie' : 'Dodaj zdjęcie'}
              </button>
              {podglad.avatar && (
                <button
                  type="button"
                  onClick={() => setNoweZdjecie(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" /> Usuń
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Zdjęcie zostanie automatycznie zmniejszone. Widoczne w menu
              {dietetyk ? ' i przy zatwierdzaniu kont.' : '.'}
            </p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={e => {
              const f = e.target.files?.[0];
              if (f) wybierzZdjecie(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className={labelCls}>
            Imię
            <input value={imie} onChange={e => setImie(e.target.value)} maxLength={80} className={inputCls} />
          </label>
          <label className={labelCls}>
            Nazwisko
            <input value={nazwisko} onChange={e => setNazwisko(e.target.value)} maxLength={80} className={inputCls} />
          </label>
          <label className={labelCls}>
            Telefon
            <input value={telefon} onChange={e => setTelefon(e.target.value)} maxLength={30} inputMode="tel" placeholder="np. 600 100 200" className={inputCls} />
          </label>
          {dietetyk && (
            <label className={labelCls}>
              Tytuł / specjalizacja
              <input value={tytul} onChange={e => setTytul(e.target.value)} maxLength={120} placeholder="np. mgr dietetyki klinicznej" className={inputCls} />
            </label>
          )}
        </div>
        {dietetyk && (
          <label className={`${labelCls} block`}>
            Krótki opis
            <textarea value={opis} onChange={e => setOpis(e.target.value)} maxLength={1000} rows={3} placeholder="Kilka słów o Tobie i gabinecie…" className={inputCls} />
          </label>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? 'Zapisywanie…' : 'Zapisz profil'}
          </button>
          {msg && (
            <span className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</span>
          )}
        </div>
        <p className="text-xs text-slate-400">
          Podgląd: {pelnaNazwa(podglad)}
          {dietetyk && tytul ? ` • ${tytul}` : ''}
        </p>
      </form>
    </section>
  );
};
