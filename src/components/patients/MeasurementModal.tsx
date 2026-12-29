import React, { useEffect, useState } from 'react';
import { X, Scale } from 'lucide-react';
import { Measurement } from '../../types';

interface MeasurementModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: string;
  patientName: string;
  lastWeight?: number;
  initialData?: Measurement | null;
  onSubmit: (measurement: Omit<Measurement, 'id'>) => void;
}

const TANITA_FIELDS: { key: keyof Measurement; label: string; step?: string }[] = [
  { key: 'bodyFatPercent', label: 'Tkanka tłuszczowa (%)', step: '0.1' },
  { key: 'bodyFatKg', label: 'Tkanka tłuszczowa (kg)', step: '0.1' },
  { key: 'muscleMassKg', label: 'Masa mięśniowa (kg)', step: '0.1' },
  { key: 'fatFreeMassKg', label: 'Masa beztłuszczowa (kg)', step: '0.1' },
  { key: 'bodyWaterKg', label: 'Woda w organizmie (kg)', step: '0.1' },
  { key: 'boneMassKg', label: 'Masa kostna (kg)', step: '0.1' },
  { key: 'visceralFatLevel', label: 'Tłuszcz trzewny (poziom)', step: '1' },
  { key: 'bmrKcal', label: 'BMR (kcal)', step: '1' },
  { key: 'metabolicAge', label: 'Wiek metaboliczny', step: '1' },
  { key: 'physiqueRating', label: 'Ocena budowy ciała', step: '1' },
  { key: 'heightCm', label: 'Wzrost (cm)', step: '0.5' },
  { key: 'bmi', label: 'BMI', step: '0.1' },
  { key: 'impedanceOhm', label: 'Impedancja (Ω)', step: '0.1' },
  { key: 'phaseAngleDeg', label: 'Kąt fazowy (°)', step: '0.1' },
];

export const MeasurementModal: React.FC<MeasurementModalProps> = ({
  isOpen,
  onClose,
  patientId,
  patientName,
  lastWeight,
  initialData,
  onSubmit,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(todayStr);
  const [weight, setWeight] = useState<number>(lastWeight || 70);
  const [waist, setWaist] = useState('');
  const [hips, setHips] = useState('');
  const [chest, setChest] = useState('');
  const [biceps, setBiceps] = useState('');
  const [notes, setNotes] = useState('');
  const [tanita, setTanita] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setDate(initialData.date);
      setWeight(initialData.weight);
      setWaist(initialData.waist?.toString() ?? '');
      setHips(initialData.hips?.toString() ?? '');
      setChest(initialData.chest?.toString() ?? '');
      setBiceps(initialData.biceps?.toString() ?? '');
      setNotes(initialData.notes ?? '');
      setTanita(Object.fromEntries(
        TANITA_FIELDS.map(f => [f.key, initialData[f.key]?.toString() ?? '']),
      ));
    } else {
      setDate(todayStr);
      setWeight(lastWeight || 70);
      setWaist(''); setHips(''); setChest(''); setBiceps(''); setNotes('');
      setTanita({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const num = (v: string) => {
    const n = parseFloat(v.replace(',', '.'));
    return Number.isFinite(n) ? n : undefined;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!weight || weight <= 0) return;
    const extra: Partial<Measurement> = {};
    for (const f of TANITA_FIELDS) {
      const v = num(tanita[f.key] ?? '');
      if (v !== undefined) (extra as Record<string, unknown>)[f.key] = v;
    }
    if (extra.bmrKcal !== undefined && initialData?.bmrKj === undefined) {
      extra.bmrKj = Math.round(extra.bmrKcal * 4.184);
    }
    onSubmit({
      ...(initialData ?? {}),
      patientId,
      date,
      measuredAt: initialData?.measuredAt ?? `${date}T00:00:00`,
      weight: Number(weight),
      waist: num(waist),
      hips: num(hips),
      chest: num(chest),
      biceps: num(biceps),
      notes: notes.trim() || undefined,
      ...extra,
    } as Omit<Measurement, 'id'>);
    onClose();
  };

  const inputCls = 'w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 bg-white';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                {initialData ? 'Edycja pomiaru' : 'Nowy pomiar antropometryczny'}
              </h3>
              <p className="text-xs text-slate-500">{patientName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Data pomiaru *</label>
              <input type="date" required value={date} onChange={e => setDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Waga (kg) *</label>
              <input
                type="number" step="0.1" required min="10" max="400" value={weight}
                onChange={e => setWeight(Number(e.target.value))}
                className={`${inputCls} font-bold text-emerald-700`}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Obwody w cm (opcjonalnie)</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                ['Talia', waist, setWaist], ['Biodra', hips, setHips],
                ['Klatka', chest, setChest], ['Biceps', biceps, setBiceps],
              ].map(([label, value, setter]) => (
                <div key={label as string}>
                  <input
                    type="number" step="0.5" placeholder={`${label} (cm)`}
                    value={value as string}
                    onChange={e => (setter as (v: string) => void)(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">{label as string}</span>
                </div>
              ))}
            </div>
          </div>

          <details className="rounded-xl border border-slate-200 bg-slate-50/60 p-3" open={!!initialData?.bodyFatPercent}>
            <summary className="text-xs font-bold text-slate-700 cursor-pointer">
              Skład ciała (Tanita) — opcjonalnie
            </summary>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {TANITA_FIELDS.map(f => (
                <div key={f.key}>
                  <label className="block text-[11px] font-medium text-slate-500 mb-0.5">{f.label}</label>
                  <input
                    type="number" step={f.step} min="0"
                    value={tanita[f.key] ?? ''}
                    onChange={e => setTanita(t => ({ ...t, [f.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                  />
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              Segmenty ciała (nogi/ręce/tułów) zapisują się z importu pliku GMON.
            </p>
          </details>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notatki z wizyty kontrolnej</label>
            <textarea
              rows={2}
              placeholder="np. Samopoczucie bardzo dobre, obrzęki ustąpiły..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className={`${inputCls} text-xs`}
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              Anuluj
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs">
              {initialData ? 'Zapisz zmiany' : 'Zapisz pomiar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
