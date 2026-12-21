import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, Check, Ban } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import type { Profile, Rola, StatusKonta } from '../../types';
import { etykietaRoli, jestAdminem } from '../../lib/roles';
import { Avatar, pelnaNazwa } from '../profile/Avatar';

/**
 * Zatwierdzanie kont pacjentów i dietetyków: administrator widzi pełny
 * panel (lista kont, zmiana roli/statusu), aktywny dietetyk tylko listę
 * oczekujących. Zatwierdzanie idzie przez RPC approve_profile, które
 * w bazie sprawdza uprawnienia i łączy kartę pacjenta z kontem.
 */
export const AdminPanel: React.FC = () => {
  const { profile: me } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const admin = jestAdminem(me);
  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    let { data, error: err } = admin
      ? await supabase
          .from('profiles')
          .select('id, email, rola, status, imie, nazwisko, telefon, tytul, opis, avatar, created_at')
          .order('created_at', { ascending: true })
      : await supabase.rpc('list_pending_profiles');
    if (err && admin) {
      // Baza sprzed supabase/profile.sql — pobierz podstawowe kolumny.
      ({ data, error: err } = await supabase
        .from('profiles')
        .select('id, email, rola, status, imie, created_at')
        .order('created_at', { ascending: true }));
    }
    if (err) setError(err.message);
    else {
      setError(null);
      setProfiles((data as Profile[]) ?? []);
    }
    setLoading(false);
  }, [admin]);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (id: string, patch: Partial<Pick<Profile, 'rola' | 'status'>>) => {
    if (!supabase) return;
    setProfiles(prev => prev.map(p => (p.id === id ? { ...p, ...patch } : p)));
    const { error: err } = await supabase.from('profiles').update(patch).eq('id', id);
    if (err) {
      setError(err.message);
      load();
    }
  };

  const approve = async (id: string) => {
    if (!supabase) return;
    const { error: err } = await supabase.rpc('approve_profile', { profile_id: id });
    if (err) setError(err.message);
    else load();
  };

  const reject = async (id: string) => {
    if (!supabase) return;
    const { error: err } = await supabase.rpc('reject_profile', { profile_id: id });
    if (err) setError(err.message);
    else load();
  };

  const pending = profiles.filter(p => p.status === 'pending');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600" /> {admin ? 'Panel administratora' : 'Zatwierdzanie kont'}
        </h2>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-emerald-700"
        >
          <RefreshCw className="w-4 h-4" /> Odśwież
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {(admin || true) && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <h3 className="font-semibold text-amber-900 mb-2">
            Oczekujący na zatwierdzenie ({pending.length})
          </h3>
          {pending.length === 0 && (
            <p className="text-sm text-amber-800">Brak kont oczekujących na zatwierdzenie.</p>
          )}
          <div className="space-y-2">
            {pending.map(p => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-amber-100 px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar profile={p} size={44} />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900">{pelnaNazwa(p)}</div>
                    <div className="text-xs text-slate-500">
                      {p.email} • {etykietaRoli(p.rola)}{p.telefon ? ` • ${p.telefon}` : ''}{p.created_at ? ` • ${new Date(p.created_at).toLocaleDateString('pl-PL')}` : ''}
                    </div>
                    {p.tytul && <div className="text-xs text-slate-500">{p.tytul}</div>}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => approve(p.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
                  >
                    <Check className="w-4 h-4" /> Zatwierdź
                  </button>
                  {admin && p.rola === 'dietetyk' && (
                    <button
                      onClick={() => update(p.id, { rola: 'pacjent', status: 'pending' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-50"
                      title="Zmień rolę na pacjenta (konto nadal czeka na zatwierdzenie)"
                    >
                      <Ban className="w-4 h-4" /> To nie dietetyk
                    </button>
                  )}
                  {admin && (
                    <button
                      onClick={() => reject(p.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 text-red-700 text-sm hover:bg-red-50"
                      title="Odrzuć konto (usuwa profil; konto logowania zostaje bez dostępu)"
                    >
                      <Ban className="w-4 h-4" /> Odrzuć
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {admin && (
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-100">
              <th className="px-4 py-3 font-medium">Użytkownik</th>
              <th className="px-4 py-3 font-medium">Rola</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Założono</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  Ładowanie…
                </td>
              </tr>
            ) : (
              profiles.map(p => (
                <tr key={p.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar profile={p} size={36} />
                      <div>
                        <div className="font-medium text-slate-900">
                          {pelnaNazwa(p)}
                          {p.id === me?.id && <span className="text-emerald-600 text-xs"> (Ty)</span>}
                        </div>
                        <div className="text-xs text-slate-500">{p.email}{p.telefon ? ` • ${p.telefon}` : ''}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={p.rola}
                      disabled={p.id === me?.id}
                      onChange={e => update(p.id, { rola: e.target.value as Rola })}
                      className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm disabled:opacity-50"
                    >
                      <option value="admin">Administrator</option>
                      <option value="dietetyk">Dietetyk</option>
                      <option value="pacjent">Pacjent</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={p.status}
                      disabled={p.id === me?.id}
                      onChange={e => update(p.id, { status: e.target.value as StatusKonta })}
                      className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm disabled:opacity-50"
                    >
                      <option value="active">Aktywny</option>
                      <option value="pending">Oczekuje</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString('pl-PL') : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      )}
      <p className="text-xs text-slate-500 leading-relaxed">
        Konta pacjentów i dietetyków wymagają zatwierdzenia przez administratora lub aktywnego
        dietetyka (poza potwierdzeniem e-maila); własnego konta zatwierdzić nie można. Pacjent
        widzi tylko kartę powiązaną z jego adresem e-mail i dopiero po zatwierdzeniu; dietetyk —
        tylko swoich pacjentów. Administrator widzi wszystko i ma też widoki dietetyka.
      </p>
    </div>
  );
};
