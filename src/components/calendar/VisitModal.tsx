import { patientAge } from '../../utils/nutrition';
import React, { useState, useEffect } from 'react';
import { X, Calendar as CalendarIcon, Clock, User, DollarSign } from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { Visit, VisitType, VisitStatus } from '../../types';

interface VisitModalProps {
  isOpen: boolean;
  initialData?: Visit | null;
  onClose: () => void;
  onSubmit: (visitData: Omit<Visit, 'id'>) => void;
}

export const VisitModal: React.FC<VisitModalProps> = ({
  isOpen,
  initialData,
  onClose,
  onSubmit,
}) => {
  const { patients } = useDiet();

  const todayStr = new Date().toISOString().split('T')[0];
  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [type, setType] = useState<VisitType>('checkup');
  const [status, setStatus] = useState<VisitStatus>('scheduled');
  const [price, setPrice] = useState<string>('150');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (initialData) {
      setPatientId(initialData.patientId);
      setDate(initialData.date);
      setTime(initialData.time);
      setDurationMinutes(initialData.durationMinutes);
      setType(initialData.type);
      setStatus(initialData.status);
      setPrice(initialData.price !== undefined ? String(initialData.price) : '');
      setNotes(initialData.notes || '');
    } else {
      if (patients.length > 0) setPatientId(patients[0].id);
      setDate(todayStr);
      setTime('10:00');
      setDurationMinutes(45);
      setType('checkup');
      setStatus('scheduled');
      setPrice('150');
      setNotes('');
    }
  }, [initialData, isOpen, patients]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId || !date || !time) return;

    onSubmit({
      patientId,
      date,
      time,
      durationMinutes: Number(durationMinutes),
      type,
      status,
      price: price ? Number(price) : undefined,
      notes: notes.trim() || undefined,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <CalendarIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                {initialData ? 'Edytuj wizytę w gabinecie' : 'Zaplanuj nową wizytę'}
              </h3>
              <p className="text-xs text-slate-500">Harmonogram spotkań i konsultacji dietetycznych</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pacjent *</label>
            <select
              required
              value={patientId}
              onChange={e => setPatientId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-teal-500 bg-white font-medium"
            >
              {patients.map(p => (
                <option key={p.id} value={p.id}>
                  {p.firstName} {p.lastName} ({p.gender === 'K' ? 'Kobieta' : 'Mężczyzna'}, {patientAge(p)} lat)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Data wizyty *</label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-teal-500 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Godzina *</label>
              <input
                type="time"
                required
                value={time}
                onChange={e => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-teal-500 bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Rodzaj wizyty</label>
              <select
                value={type}
                onChange={e => setType(e.target.value as VisitType)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-teal-500 bg-white"
              >
                <option value="first_consult">Pierwsza konsultacja</option>
                <option value="checkup">Wizyta kontrolna</option>
                <option value="results_analysis">Analiza wyników badań</option>
                <option value="plan_handover">Wydanie jadłospisu</option>
                <option value="online_consult">Konsultacja online</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Czas trwania</label>
              <select
                value={durationMinutes}
                onChange={e => setDurationMinutes(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-teal-500 bg-white"
              >
                <option value={30}>30 minut</option>
                <option value={45}>45 minut</option>
                <option value={60}>60 minut</option>
                <option value={90}>90 minut</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Koszt (zł)</label>
              <input
                type="number"
                min="0"
                placeholder="150"
                value={price}
                onChange={e => setPrice(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-teal-500 bg-white"
              />
            </div>
          </div>

          {initialData && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status wizyty</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as VisitStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-teal-500 bg-white"
              >
                <option value="scheduled">Zaplanowana (oczekuje)</option>
                <option value="completed">Zrealizowana</option>
                <option value="cancelled">Odwołana</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Cel wizyty / Dodatkowe notatki</label>
            <textarea
              rows={2}
              placeholder="np. Omówienie postępów, pomiary antropometryczne i modyfikacja kaloryczności..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-teal-500 bg-white"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Anuluj
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs"
            >
              {initialData ? 'Zapisz zmiany' : 'Zaplanuj wizytę'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
