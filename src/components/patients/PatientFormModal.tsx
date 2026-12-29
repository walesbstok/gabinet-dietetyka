import React, { useState, useEffect } from 'react';
import { X, UserPlus, Check, AlertCircle } from 'lucide-react';
import { Patient, PatientGoal, PatientStatus, Gender } from '../../types';
import { calculateAge } from '../../utils/nutrition';

interface PatientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (patientData: Omit<Patient, 'id' | 'createdAt'>) => void;
  initialData?: Patient | null;
}

const COMMON_ALLERGIES = [
  'Laktoza',
  'Gluten',
  'Orzechy',
  'Orzeszki ziemne',
  'Ryby',
  'Owoce morza',
  'Jaja',
  'Soja',
  'Fruktoza',
  'Histamina',
  'Wegetarianizm',
  'Weganizm',
];

export const PatientFormModal: React.FC<PatientFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [status, setStatus] = useState<PatientStatus>('active');
  const [age, setAge] = useState<number>(30);
  const [birthDate, setBirthDate] = useState('');
  const [externalId, setExternalId] = useState('');
  const [gender, setGender] = useState<Gender>('K');
  const [height, setHeight] = useState<number>(170);
  const [startingWeight, setStartingWeight] = useState<number>(70);
  const [targetWeight, setTargetWeight] = useState<number>(65);
  const [goal, setGoal] = useState<PatientGoal>('reduction');
  const [medicalCondition, setMedicalCondition] = useState('');
  const [allergies, setAllergies] = useState<string[]>([]);
  const [allergiesNote, setAllergiesNote] = useState('');
  const [interviewNotes, setInterviewNotes] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [customTagInput, setCustomTagInput] = useState('');
  const [targetCalories, setTargetCalories] = useState<number>(1800);
  const [targetProtein, setTargetProtein] = useState<number>(90);
  const [targetFat, setTargetFat] = useState<number>(60);
  const [targetCarbs, setTargetCarbs] = useState<number>(220);

  useEffect(() => {
    if (initialData) {
      setFirstName(initialData.firstName);
      setLastName(initialData.lastName);
      setStatus(initialData.status);
      setAge(initialData.age);
      setBirthDate(initialData.birthDate || '');
      setExternalId(initialData.externalId || '');
      setGender(initialData.gender);
      setHeight(initialData.height);
      setStartingWeight(initialData.startingWeight);
      setTargetWeight(initialData.targetWeight || initialData.startingWeight);
      setGoal(initialData.goal || 'reduction');
      setMedicalCondition(initialData.medicalCondition || '');
      setAllergies(initialData.allergies || []);
      setAllergiesNote(initialData.allergiesNote || '');
      setInterviewNotes(initialData.interviewNotes || '');
      setPhone(initialData.phone || '');
      setEmail(initialData.email || '');
      setTargetCalories(initialData.targetCalories || 1800);
      setTargetProtein(initialData.targetProtein || 90);
      setTargetFat(initialData.targetFat || 60);
      setTargetCarbs(initialData.targetCarbs || 220);
    } else {
      // Reset form
      setFirstName('');
      setLastName('');
      setStatus('active');
      setAge(30);
      setBirthDate('');
      setExternalId('');
      setGender('K');
      setHeight(170);
      setStartingWeight(75);
      setTargetWeight(68);
      setGoal('reduction');
      setMedicalCondition('');
      setAllergies([]);
      setAllergiesNote('');
      setInterviewNotes('');
      setPhone('');
      setEmail('');
      setTargetCalories(1800);
      setTargetProtein(95);
      setTargetFat(60);
      setTargetCarbs(220);
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const toggleAllergyTag = (tag: string) => {
    setAllergies(prev => 
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const trimmed = customTagInput.trim();
    if (trimmed && !allergies.includes(trimmed)) {
      setAllergies(prev => [...prev, trimmed]);
      setCustomTagInput('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;

    onSubmit({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      status,
      externalId: externalId.trim() || undefined,
      externalSource: externalId.trim() ? (initialData?.externalSource || 'gmon') : undefined,
      externalNumber: initialData?.externalNumber,
      birthDate: birthDate || undefined,
      needsCompletion: initialData?.needsCompletion && (!firstName.trim() || !lastName.trim() || !birthDate) ? true : undefined,
      age: calculateAge(birthDate) ?? (Number(age) || 30),
      gender,
      height: Number(height) || 170,
      startingWeight: Number(startingWeight) || 70,
      targetWeight: targetWeight ? Number(targetWeight) : undefined,
      goal,
      medicalCondition: medicalCondition.trim(),
      allergies,
      allergiesNote: allergiesNote.trim(),
      interviewNotes: interviewNotes.trim(),
      phone: phone.trim(),
      email: email.trim(),
      targetCalories: Number(targetCalories) || 1800,
      targetProtein: Number(targetProtein) || 90,
      targetFat: Number(targetFat) || 60,
      targetCarbs: Number(targetCarbs) || 220,
    });

    onClose();
  };

  return (
    <div 
      id="patient-form-modal-backdrop"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div 
        id="patient-form-modal"
        className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                {initialData ? 'Edycja karty pacjenta' : 'Nowy pacjent w gabinecie'}
              </h3>
              <p className="text-xs text-slate-500">
                Wypełnij dane wywiadu żywieniowego i cele pacjenta
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-6 text-slate-800">
          {/* Section 1: Basic Identity */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 pb-1 border-b border-slate-100">
              1. Dane personalne i kontaktowe
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Imię *
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={e => setFirstName(e.target.value)}
                  placeholder="np. Anna"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nazwisko *
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  placeholder="np. Kowalska"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Numer klienta (GMON, opcjonalnie)
                </label>
                <input
                  type="text"
                  value={externalId}
                  onChange={e => setExternalId(e.target.value)}
                  placeholder="np. 1234 albo A9999"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Data urodzenia (opcjonalnie)
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={e => setBirthDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Płeć
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGender('K')}
                    className={`py-2 px-3 rounded-xl border text-sm font-semibold transition-colors ${
                      gender === 'K'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Kobieta
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('M')}
                    className={`py-2 px-3 rounded-xl border text-sm font-semibold transition-colors ${
                      gender === 'M'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Mężczyzna
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Wiek (lata){birthDate ? ' — z daty urodzenia' : ''}
                </label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  disabled={!!birthDate}
                  value={calculateAge(birthDate) ?? age}
                  onChange={e => setAge(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status pacjenta
                </label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as PatientStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                >
                  <option value="active">Aktywny (w toku)</option>
                  <option value="completed">Zakończony</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telefon (opcjonalnie)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+48 600 000 000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  E-mail (opcjonalnie)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="pacjent@poczta.pl"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Anthropometry & Target */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 pb-1 border-b border-slate-100">
              2. Pomiary antropometryczne i cel dietoterapii
            </h4>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Wzrost (cm) *
                </label>
                <input
                  type="number"
                  required
                  min="50"
                  max="250"
                  value={height}
                  onChange={e => setHeight(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Waga startowa (kg) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  min="20"
                  max="300"
                  value={startingWeight}
                  onChange={e => setStartingWeight(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Waga docelowa (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="20"
                  max="300"
                  value={targetWeight}
                  onChange={e => setTargetWeight(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-emerald-700 focus:ring-2 focus:ring-emerald-500 bg-emerald-50/40"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Główny cel dietoterapii
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'reduction', label: 'Redukcja masy' },
                  { id: 'maintenance', label: 'Utrzymanie wagi' },
                  { id: 'mass', label: 'Budowa masy' },
                  { id: 'medical', label: 'Dieta medyczna' },
                ].map(g => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGoal(g.id as PatientGoal)}
                    className={`py-2 px-2 text-xs font-semibold rounded-xl border text-center transition-all ${
                      goal === g.id
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-0.5">Cel Kalorie</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={targetCalories}
                    onChange={e => setTargetCalories(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-900 bg-white"
                  />
                  <span className="text-[10px] text-slate-400">kcal</span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-0.5">Białko</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={targetProtein}
                    onChange={e => setTargetProtein(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-900 bg-white"
                  />
                  <span className="text-[10px] text-slate-400">g</span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-0.5">Tłuszcze</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={targetFat}
                    onChange={e => setTargetFat(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-900 bg-white"
                  />
                  <span className="text-[10px] text-slate-400">g</span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-0.5">Węglowodany</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={targetCarbs}
                    onChange={e => setTargetCarbs(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-900 bg-white"
                  />
                  <span className="text-[10px] text-slate-400">g</span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Allergies and Health notes */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 pb-1 border-b border-slate-100">
              3. Wykluczenia, alergie i wywiad
            </h4>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Alergie, nietolerancje i preferencje (kliknij, aby dodać tag):
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {COMMON_ALLERGIES.map(tag => {
                  const isSelected = allergies.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleAllergyTag(tag)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 border ${
                        isSelected
                          ? 'bg-rose-100 border-rose-300 text-rose-800'
                          : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-rose-600" />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom tag addition */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={e => setCustomTagInput(e.target.value)}
                  onKeyDown={handleAddCustomTag}
                  placeholder="Inny składnik / wykluczenie (wpisz i naciśnij Enter)"
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTag}
                  className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-medium"
                >
                  Dodaj tag
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jednostki chorobowe / Stan zdrowia (np. Insulinooporność, Hashimoto, Nadciśnienie)
              </label>
              <input
                type="text"
                value={medicalCondition}
                onChange={e => setMedicalCondition(e.target.value)}
                placeholder="np. Insulinooporność, stłuszczenie wątroby"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Szczegółowe notatki z wywiadu żywieniowego (nawyki, tryb pracy, preferencje)
              </label>
              <textarea
                rows={3}
                value={interviewNotes}
                onChange={e => setInterviewNotes(e.target.value)}
                placeholder="np. Praca siedząca 8-16. Zjada późne kolacje. Pije dużo kawy bez cukru. Preferuje dania na 2 dni..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white leading-relaxed"
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium text-sm hover:bg-slate-50 transition-colors"
            >
              Anuluj
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors shadow-sm"
            >
              {initialData ? 'Zapisz zmiany w karcie' : 'Zapisz nowego pacjenta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
