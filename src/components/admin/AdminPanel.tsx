import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, Check, Ban } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import type { Profile, Rola, StatusKonta } from '../../types';
import { etykietaRoli } from '../../lib/roles';

/**
 * Panel administratora: lista kont, zatwierdzanie dietetyków,
 * zmiana roli i statusu. Dostęp tylko dla roli admin (RLS i tak
 * nie pozwoli innym zobaczyć/cudzych profili).
 */
export const AdminPanel: React.FC = () => {
  const { profile: me } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('profiles')
      .select('id, email, rola, status, imie, created_at')
      .order('created_at', { ascending: true });
    if (err) setError(err.message);
    else {
      setError(null);
      setProfiles((data as Profile[]) ?? []);
    }
    setLoading(false);
  }, []);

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

  const pending = profiles.filter(p => p.status === 'pending');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600" /> Panel administratora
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

      {pending.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <h3 className="font-semibold text-amber-900 mb-2">
            Oczekujący na zatwierdzenie ({pending.length})
          </h3>
          <div className="space-y-2">
            {pending.map(p => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-amber-100 px-4 py-3"
              >
                <div>
                  <div className="font-medium text-slate-900">{p.imie || '—'}</div>
                  <div className="text-xs text-slate-500">
                    {p.email} • {etykietaRoli(p.rola)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => update(p.id, { status: 'active' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
                  >
                    <Check className="w-4 h-4" /> Zatwierdź
                  </button>
                  <button
                    onClick={() => update(p.id, { rola: 'pacjent', status: 'active' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-50"
                    title="Odrzuć jako dietetyka — konto zostanie zwykłym kontem pacjenta"
                  >
                    <Ban className="w-4 h-4" /> To nie dietetyk
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
                    <div className="font-medium text-slate-900">
                      {p.imie || '—'}
                      {p.id === me?.id && <span className="text-emerald-600 text-xs"> (Ty)</span>}
                    </div>
                    <div className="text-xs text-slate-500">{p.email}</div>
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
      <p className="text-xs text-slate-500 leading-relaxed">
        Uwaga: własnej roli/statusu nie zmienisz tutaj (zabezpieczenie przed zablokowaniem sobie
        dostępu). Pacjent widzi tylko kartę powiązaną z jego adresem e-mail; dietetyk — tylko
        swoich pacjentów. Administrator widzi wszystko i ma też widoki dietetyka.
      </p>
    </div>
  );
};
