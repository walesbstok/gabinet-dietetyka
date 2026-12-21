import React, { useState } from 'react';
import { X, Scale } from 'lucide-react';
import { Measurement } from '../../types';

interface MeasurementModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: string;
  patientName: string;
  lastWeight?: number;
  onSubmit: (measurement: Omit<Measurement, 'id'>) => void;
}

export const MeasurementModal: React.FC<MeasurementModalProps> = ({
  isOpen,
  onClose,
  patientId,
  patientName,
  lastWeight,
  onSubmit,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(todayStr);
  const [weight, setWeight] = useState<number>(lastWeight || 70);
  const [waist, setWaist] = useState<string>('');
  const [hips, setHips] = useState<string>('');
  const [chest, setChest] = useState<string>('');
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!weight || weight <= 0) return;

    onSubmit({
      patientId,
      date,
      weight: Number(weight),
      waist: waist ? Number(waist) : undefined,
      hips: hips ? Number(hips) : undefined,
      chest: chest ? Number(chest) : undefined,
      notes: notes.trim() || undefined,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Nowy pomiar antropometryczny</h3>
              <p className="text-xs text-slate-500">{patientName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Data pomiaru *</label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Waga (kg) *</label>
              <input
                type="number"
                step="0.1"
                required
                min="20"
                max="300"
                value={weight}
                onChange={e => setWeight(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Obwody w cm (opcjonalnie)</label>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Talia (cm)"
                  value={waist}
                  onChange={e => setWaist(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
                <span className="text-[10px] text-slate-400 block mt-0.5">Talia</span>
              </div>
              <div>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Biodra (cm)"
                  value={hips}
                  onChange={e => setHips(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
                <span className="text-[10px] text-slate-400 block mt-0.5">Biodra</span>
              </div>
              <div>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Klatka (cm)"
                  value={chest}
                  onChange={e => setChest(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
                <span className="text-[10px] text-slate-400 block mt-0.5">Klatka</span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notatki z wizyty kontrolnej</label>
            <textarea
              rows={2}
              placeholder="np. Samopoczucie bardzo dobre, obrzęki ustąpiły..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Anuluj
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
            >
              Zapisz pomiar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
