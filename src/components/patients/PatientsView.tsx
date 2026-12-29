import React, { useState } from 'react';
import { 
  Users, 
  UserPlus, 
  Search, 
  Filter, 
  ChevronRight, 
  ArrowLeft, 
  Edit3, 
  Trash2, 
  Scale, 
  UtensilsCrossed, 
  Calendar as CalendarIcon, 
  AlertTriangle, 
  Flame, 
  Activity, 
  Plus, 
  Phone, 
  Mail, 
  Check, 
  Clock,
  Sparkles
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { Patient, PatientGoal, PatientStatus } from '../../types';
import { calculateBMI, calculateBMR, calculateCPM, formatDatePL, patientAge } from '../../utils/nutrition';
import { formatMeasure } from '../../lib/formatMeasure.js';
import { WeightChart } from './WeightChart';
import { PatientFormModal } from './PatientFormModal';
import { MeasurementModal } from './MeasurementModal';
import { MeasurementDetails } from './MeasurementDetails';

export const PatientsView: React.FC = () => {
  const { 
    patients, 
    addPatient, 
    updatePatient, 
    deletePatient, 
    selectedPatientId, 
    setSelectedPatientId,
    getPatientMeasurements,
    addMeasurement,
    updateMeasurement,
    deleteMeasurement,
    getPatientMealPlans,
    createNewMealPlanForPatient,
    setSelectedMealPlanId,
    setActiveTab,
    visits
  } = useDiet();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PatientStatus>('all');
  const [goalFilter, setGoalFilter] = useState<'all' | PatientGoal>('all');
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'measurements' | 'meal_plans' | 'visits'>('profile');

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [isMeasurementModalOpen, setIsMeasurementModalOpen] = useState(false);
  const [editingMeasurement, setEditingMeasurement] = useState<any>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const selectedPatient = patients.find(p => p.id === selectedPatientId);
  const patientMeasurements = selectedPatient ? getPatientMeasurements(selectedPatient.id) : [];
  const patientMealPlans = selectedPatient ? getPatientMealPlans(selectedPatient.id) : [];
  const patientVisits = selectedPatient ? visits.filter(v => v.patientId === selectedPatient.id) : [];

  // Filter patients
  const filteredPatients = patients.filter(p => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q || `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) || (p.externalId ?? '').toLowerCase().includes(q) || (p.externalNumber ?? '').toLowerCase() === q;
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchesGoal = goalFilter === 'all' || p.goal === goalFilter;
    return matchesSearch && matchesStatus && matchesGoal;
  });

  const latestMeasurement = patientMeasurements[patientMeasurements.length - 1];
  const currentWeight = latestMeasurement ? latestMeasurement.weight : selectedPatient?.startingWeight || 0;

  const bmiData = selectedPatient ? calculateBMI(currentWeight, selectedPatient.height) : null;
  const bmrValue = selectedPatient ? calculateBMR(currentWeight, selectedPatient.height, patientAge(selectedPatient), selectedPatient.gender) : 0;
  const cpmValue = bmrValue ? calculateCPM(bmrValue, 1.4) : 0;

  const goalLabels: Record<PatientGoal, string> = {
    reduction: 'Redukcja masy',
    maintenance: 'Utrzymanie wagi',
    mass: 'Budowa masy',
    medical: 'Dieta medyczna',
  };

  const handleEditPatient = (patient: Patient) => {
    setEditingPatient(patient);
    setIsFormModalOpen(true);
  };

  const handleCreatePlanForPatient = (patientId: string) => {
    createNewMealPlanForPatient(patientId, 7);
  };

  const handleOpenPlan = (planId: string) => {
    setSelectedMealPlanId(planId);
    setActiveTab('meal_plans');
  };

  return (
    <div id="patients-module" className="space-y-6 pb-20 md:pb-8">
      {/* If No Patient is Selected -> List View */}
      {!selectedPatient ? (
        <div className="space-y-4">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Kartoteka pacjentów
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Zarządzaj bazą pacjentów, wywiadami i historią postępów dietoterapii.
              </p>
            </div>

            <button
              id="add-patient-btn-list"
              onClick={() => {
                setEditingPatient(null);
                setIsFormModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors shadow-xs"
            >
              <UserPlus className="w-4 h-4" />
              <span>Dodaj nowego pacjenta</span>
            </button>
          </div>

          {/* Search & Filters Bar */}
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="search-patients-input"
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Szukaj po imieniu, nazwisku lub numerze klienta..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50/50"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                id="filter-patient-status"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-white focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">Wszyscy (aktywni i zakończeni)</option>
                <option value="active">Tylko aktywni</option>
                <option value="completed">Tylko zakończona opieka</option>
              </select>

              <select
                id="filter-patient-goal"
                value={goalFilter}
                onChange={e => setGoalFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-white focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">Wszystkie cele</option>
                <option value="reduction">Redukcja masy</option>
                <option value="maintenance">Utrzymanie wagi</option>
                <option value="mass">Budowa masy</option>
                <option value="medical">Dieta medyczna</option>
              </select>
            </div>
          </div>

          {/* Patients List (Responsive: Cards on Mobile, Table on Desktop) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            {filteredPatients.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="font-semibold text-slate-700">Brak pacjentów spełniających kryteria</p>
                <p className="text-xs text-slate-400 mt-1">Zmień filtry lub dodaj nowego pacjenta</p>
              </div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3.5">Pacjent</th>
                        <th className="px-4 py-3.5">Cel i parametry</th>
                        <th className="px-4 py-3.5">Alergie i wykluczenia</th>
                        <th className="px-4 py-3.5">Data dodania</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Akcja</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-normal">
                      {filteredPatients.map(p => {
                        const mList = getPatientMeasurements(p.id);
                        const curW = mList.length > 0 ? mList[mList.length - 1].weight : p.startingWeight;
                        const bmi = calculateBMI(curW, p.height);

                        return (
                          <tr
                            key={p.id}
                            id={`patient-row-${p.id}`}
                            onClick={() => setSelectedPatientId(p.id)}
                            className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                          >
                            <td className="px-5 py-4">
                              <div className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                                {p.firstName} {p.lastName}
                              </div>
                              <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                                <span>{p.gender === 'K' ? 'Kobieta' : 'Mężczyzna'}, {patientAge(p)} lat{p.externalId ? ` • nr klienta ${p.externalId}` : ''}{p.needsCompletion ? ' • do uzupełnienia' : ''}</span>
                                {p.phone && <span>• {p.phone}</span>}
                              </div>
                            </td>

                            <td className="px-4 py-4">
                              <div className="inline-block text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {p.goal ? goalLabels[p.goal] : 'Cel do uzupełnienia'}
                              </div>
                              <div className="text-xs text-slate-600 mt-1">
                                <span className="font-semibold text-slate-900">{formatMeasure(curW)} kg</span>
                                <span className="text-slate-400"> ({formatMeasure(p.height)} cm)</span>
                                <span className={`ml-2 text-[11px] font-medium ${bmi.color.split(' ')[0]}`}>
                                  BMI {formatMeasure(bmi.bmi)}
                                </span>
                              </div>
                            </td>

                            <td className="px-4 py-4">
                              {p.allergies && p.allergies.length > 0 ? (
                                <div className="flex flex-wrap gap-1 max-w-[200px]">
                                  {p.allergies.map(a => (
                                    <span key={a} className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                      {a}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">Brak zgłoszonych</span>
                              )}
                            </td>

                            <td className="px-4 py-4 text-xs text-slate-500">
                              {formatDatePL(p.createdAt)}
                            </td>

                            <td className="px-4 py-4">
                              <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                                p.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${p.status === 'active' ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                                {p.status === 'active' ? 'Aktywny' : 'Zakończony'}
                              </span>
                            </td>

                            <td className="px-5 py-4 text-right">
                              <button
                                onClick={e => {
                                  e.stopPropagation();
                                  setSelectedPatientId(p.id);
                                }}
                                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg border border-emerald-200 transition-colors"
                              >
                                <span>Otwórz kartę</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View (Optimized for 1-hand touch) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {filteredPatients.map(p => {
                    const mList = getPatientMeasurements(p.id);
                    const curW = mList.length > 0 ? mList[mList.length - 1].weight : p.startingWeight;

                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedPatientId(p.id)}
                        className="p-4 active:bg-slate-50 transition-colors flex items-center justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-base">
                              {p.firstName} {p.lastName}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              p.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {p.status === 'active' ? 'Aktywny' : 'Zakończony'}
                            </span>
                          </div>

                          <div className="text-xs text-slate-600 flex items-center gap-2">
                            <span className="font-semibold text-emerald-700">{p.goal ? goalLabels[p.goal] : 'Cel do uzupełnienia'}</span>
                            <span>•</span>
                            <span>{formatMeasure(curW)} kg ({formatMeasure(p.height)} cm)</span>
                          </div>

                          {p.allergies && p.allergies.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {p.allergies.map(a => (
                                <span key={a} className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                  {a}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 ml-2" />
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Detailed Patient Card View */
        <div id="patient-card-view" className="space-y-6">
          {/* Back button & Patient Header */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <button
                id="back-to-patients-list"
                onClick={() => setSelectedPatientId(null)}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 py-1.5 px-2.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Wróć do listy pacjentów</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  id="edit-patient-btn"
                  onClick={() => handleEditPatient(selectedPatient)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl border border-slate-200 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                  <span>Edytuj dane</span>
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-1.5 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                  title="Usuń pacjenta"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold text-xl flex items-center justify-center shadow-xs">
                  {selectedPatient.firstName[0]}{selectedPatient.lastName[0]}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                      {selectedPatient.firstName} {selectedPatient.lastName}
                    </h2>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      selectedPatient.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {selectedPatient.status === 'active' ? 'Aktywny' : 'Zakończony'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>{selectedPatient.gender === 'K' ? 'Kobieta' : 'Mężczyzna'}, {patientAge(selectedPatient)} lat{selectedPatient.birthDate ? ` (ur. ${formatDatePL(selectedPatient.birthDate)})` : ''}{selectedPatient.externalId ? ` • nr klienta ${selectedPatient.externalId}` : ''}</span>
                    <span>•</span>
                    <span>W gabinecie od: {formatDatePL(selectedPatient.createdAt)}</span>
                    {selectedPatient.phone && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1 text-slate-700 font-medium">
                          <Phone className="w-3 h-3 text-slate-400" /> {selectedPatient.phone}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="create-meal-plan-for-patient-btn"
                  onClick={() => handleCreatePlanForPatient(selectedPatient.id)}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs"
                >
                  <UtensilsCrossed className="w-4 h-4" />
                  <span>Stwórz jadłospis</span>
                </button>

                <button
                  id="add-measurement-quick-btn"
                  onClick={() => setIsMeasurementModalOpen(true)}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs border border-slate-200"
                >
                  <Scale className="w-4 h-4 text-emerald-600" />
                  <span>Dodaj pomiar</span>
                </button>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/60">
                <span className="text-[11px] font-medium text-slate-500 block">Aktualna waga</span>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {formatMeasure(currentWeight)} kg
                  {selectedPatient.targetWeight && (
                    <span className="text-xs font-normal text-slate-400 ml-1">/ cel {formatMeasure(selectedPatient.targetWeight)} kg</span>
                  )}
                </div>
              </div>

              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/60">
                <span className="text-[11px] font-medium text-slate-500 block">Wskaźnik BMI</span>
                <div className="text-lg font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                  <span>{formatMeasure(bmiData?.bmi)}</span>
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${bmiData?.color}`}>
                    {bmiData?.label}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/60">
                <span className="text-[11px] font-medium text-slate-500 block">Zapotrzebowanie PPM / CPM</span>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  {formatMeasure(bmrValue)} / <span className="text-emerald-700">{formatMeasure(cpmValue)} kcal</span>
                </div>
              </div>

              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/60">
                <span className="text-[11px] font-medium text-slate-500 block">Cel kaloryczny diety</span>
                <div className="text-lg font-bold text-emerald-700 mt-0.5">
                  {selectedPatient.targetCalories || 1800} kcal
                </div>
              </div>
            </div>
          </div>

          {/* Subtabs for Patient Details */}
          <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-sm font-semibold">
            {[
              { id: 'profile', label: 'Profil i wywiad', icon: Users },
              { id: 'measurements', label: `Pomiary i wykres (${patientMeasurements.length})`, icon: Scale },
              { id: 'meal_plans', label: `Jadłospisy (${patientMealPlans.length})`, icon: UtensilsCrossed },
              { id: 'visits', label: `Wizyty (${patientVisits.length})`, icon: CalendarIcon },
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveSubTab(tab.id as any)}
                  className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border-emerald-600 text-emerald-800 font-bold'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: Profile & Nutritional Interview */}
          {activeSubTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Box: Medical & Allergies */}
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
                <div>
                  <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    Wykluczenia pokarmowe i stan zdrowia
                  </h3>
                  
                  <div className="mt-3 space-y-3">
                    <div>
                      <span className="text-xs font-semibold text-slate-500 block mb-1.5">Zgłoszone alergie / nietolerancje:</span>
                      {selectedPatient.allergies && selectedPatient.allergies.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedPatient.allergies.map(a => (
                            <span key={a} className="text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 border border-rose-200">
                              {a}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Brak zgłoszonych alergii i nietolerancji.</p>
                      )}
                    </div>

                    {selectedPatient.allergiesNote && (
                      <div className="p-3 bg-rose-50/60 rounded-xl border border-rose-200 text-xs text-rose-900 leading-relaxed">
                        <span className="font-bold block mb-0.5">Wskazówki dietetyczne do wykluczeń:</span>
                        {selectedPatient.allergiesNote}
                      </div>
                    )}

                    <div className="pt-2">
                      <span className="text-xs font-semibold text-slate-500 block mb-1">Jednostki chorobowe / Stan zdrowia:</span>
                      <p className="text-xs font-medium text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-200">
                        {selectedPatient.medicalCondition || 'Brak wpisanych jednostek chorobowych.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
                    <Flame className="w-4 h-4 text-emerald-600" />
                    Bilanse makroskładników (założenia)
                  </h3>
                  <div className="grid grid-cols-4 gap-2 mt-3 text-center">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Kalorie</span>
                      <div className="text-sm font-bold text-emerald-700">{selectedPatient.targetCalories || 1800} kcal</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Białko</span>
                      <div className="text-sm font-bold text-slate-800">{selectedPatient.targetProtein || 90} g</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Tłuszcz</span>
                      <div className="text-sm font-bold text-slate-800">{selectedPatient.targetFat || 60} g</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Węgle</span>
                      <div className="text-sm font-bold text-slate-800">{selectedPatient.targetCarbs || 220} g</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Box: Interview Notes */}
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600" />
                  Notatki z wywiadu żywieniowego
                </h3>

                <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 text-xs text-slate-800 leading-relaxed min-h-[160px] whitespace-pre-line">
                  {selectedPatient.interviewNotes || 'Brak wpisanych notatek z wywiadu żywieniowego.'}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => handleEditPatient(selectedPatient)}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Zmień treść wywiadu</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Measurements & Weight Chart */}
          {activeSubTab === 'measurements' && (
            <div className="space-y-6">
              {latestMeasurement && (latestMeasurement.bodyFatPercent !== undefined || latestMeasurement.muscleMassKg !== undefined) && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    ['Tkanka tłuszczowa', latestMeasurement.bodyFatPercent !== undefined ? `${formatMeasure(latestMeasurement.bodyFatPercent)}%` : '—'],
                    ['Masa mięśniowa', latestMeasurement.muscleMassKg !== undefined ? `${formatMeasure(latestMeasurement.muscleMassKg)} kg` : '—'],
                    ['Woda', latestMeasurement.bodyWaterKg !== undefined ? `${formatMeasure(latestMeasurement.bodyWaterKg)} kg` : '—'],
                    ['Tłuszcz trzewny', latestMeasurement.visceralFatLevel !== undefined ? formatMeasure(latestMeasurement.visceralFatLevel) : '—'],
                    ['Wiek metaboliczny', latestMeasurement.metabolicAge !== undefined ? `${formatMeasure(latestMeasurement.metabolicAge)} lat` : '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-white p-3 rounded-2xl border border-slate-200/80">
                      <span className="text-[11px] font-medium text-slate-500 block">{label}</span>
                      <div className="text-base font-bold text-slate-900 mt-0.5">{value}</div>
                      <span className="text-[10px] text-slate-400">ostatni pomiar {formatDatePL(latestMeasurement.date)}</span>
                    </div>
                  ))}
                </div>
              )}
              {latestMeasurement && (
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
                  <MeasurementDetails measurement={latestMeasurement} defaultOpen title="Wszystkie wartości ostatniego pomiaru" />
                </div>
              )}
              {/* Chart container */}
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-base text-slate-900">Wykres wagi w czasie</h3>
                    <p className="text-xs text-slate-500">Monitoruj spadek lub przyrost masy ciała pacjenta</p>
                  </div>
                  <button
                    onClick={() => setIsMeasurementModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Dodaj nowy pomiar</span>
                  </button>
                </div>

                <WeightChart
                  measurements={patientMeasurements}
                  targetWeight={selectedPatient.targetWeight}
                />
              </div>

              {/* Measurements Table */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 bg-slate-50 font-bold text-sm text-slate-800">
                  Historia pomiarów gabinetowych
                </div>

                {patientMeasurements.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    Brak zapisanych pomiarów. Dodaj pierwszy pomiar.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">Data</th>
                          <th className="px-4 py-3">Waga (kg)</th>
                          <th className="px-4 py-3">Tłuszcz %</th>
                          <th className="px-4 py-3">Mięśnie (kg)</th>
                          <th className="px-4 py-3">Woda (kg)</th>
                          <th className="px-4 py-3">Trzewny</th>
                          <th className="px-4 py-3">Wiek metab.</th>
                          <th className="px-4 py-3">Obwód talii</th>
                          <th className="px-4 py-3">Obwód bioder</th>
                          <th className="px-4 py-3">Klatka</th>
                          <th className="px-4 py-3">Biceps</th>
                          <th className="px-4 py-3">Szczegóły</th>
                          <th className="px-4 py-3">Notatki</th>
                          <th className="px-4 py-3 text-right">Akcja</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {patientMeasurements.map(m => (
                          <tr key={m.id} className="hover:bg-slate-50/60">
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {formatDatePL(m.date)}
                            </td>
                            <td className="px-4 py-3 font-bold text-emerald-700 text-sm">
                              {formatMeasure(m.weight)} kg
                            </td>
                            <td className="px-4 py-3">{m.bodyFatPercent !== undefined ? `${formatMeasure(m.bodyFatPercent)}%` : '-'}</td>
                            <td className="px-4 py-3">{m.muscleMassKg !== undefined ? formatMeasure(m.muscleMassKg) : '-'}</td>
                            <td className="px-4 py-3">{m.bodyWaterKg !== undefined ? formatMeasure(m.bodyWaterKg) : '-'}</td>
                            <td className="px-4 py-3">{m.visceralFatLevel !== undefined ? formatMeasure(m.visceralFatLevel) : '-'}</td>
                            <td className="px-4 py-3">{m.metabolicAge !== undefined ? formatMeasure(m.metabolicAge) : '-'}</td>
                            <td className="px-4 py-3">
                              {m.waist ? `${formatMeasure(m.waist)} cm` : '-'}
                            </td>
                            <td className="px-4 py-3">
                              {m.hips ? `${formatMeasure(m.hips)} cm` : '-'}
                            </td>
                            <td className="px-4 py-3">{m.chest ? `${formatMeasure(m.chest)} cm` : '-'}</td>
                            <td className="px-4 py-3">{m.biceps ? `${formatMeasure(m.biceps)} cm` : '-'}</td>
                            <td className="px-4 py-3"><MeasurementDetails measurement={m} /></td>
                            <td className="px-4 py-3 text-slate-500 max-w-xs truncate">
                              {m.notes || '-'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => { setEditingMeasurement(m); setIsMeasurementModalOpen(true); }}
                                className="p-1 rounded-md text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 mr-1"
                                title="Edytuj pomiar"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => deleteMeasurement(m.id)}
                                className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Usuń pomiar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Meal Plans */}
          {activeSubTab === 'meal_plans' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Jadłospisy przypisane do pacjenta</h3>
                  <p className="text-xs text-slate-500">Twórz i edytuj diety z automatycznym bilansowaniem makro</p>
                </div>
                <button
                  onClick={() => handleCreatePlanForPatient(selectedPatient.id)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Stwórz nowy jadłospis (7 dni)</span>
                </button>
              </div>

              {patientMealPlans.length === 0 ? (
                <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/80 text-slate-500">
                  <UtensilsCrossed className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold text-slate-700 text-sm">Pacjent nie ma jeszcze ułożonego jadłospisu</p>
                  <p className="text-xs text-slate-400 mt-0.5">Użyj przycisku powyżej, aby przygotować plan żywieniowy</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {patientMealPlans.map(plan => (
                    <div
                      key={plan.id}
                      className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-bold text-base text-slate-900 line-clamp-1">{plan.title}</h4>
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                            {plan.targetCalories || 1800} kcal
                          </span>
                        </div>

                        <div className="text-xs text-slate-500 mt-2 space-y-1">
                          <div>Czas trwania: <span className="font-semibold text-slate-700">{plan.totalDays} dni</span> ({formatDatePL(plan.startDate)} - {formatDatePL(plan.endDate)})</div>
                          <div>Utworzono: {formatDatePL(plan.createdAt)}</div>
                          {plan.notes && (
                            <p className="text-slate-600 line-clamp-2 mt-2 italic bg-slate-50 p-2 rounded-lg border border-slate-100">
                              "{plan.notes}"
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          {plan.days?.length || 0} dni z posiłkami
                        </span>
                        <button
                          onClick={() => handleOpenPlan(plan.id)}
                          className="flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg border border-emerald-200 transition-colors"
                        >
                          <span>Edytuj w kreatorze</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Visits */}
          {activeSubTab === 'visits' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50 font-bold text-sm text-slate-800">
                Wizyty i harmonogram konsultacji
              </div>

              {patientVisits.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  Brak zarejestrowanych wizyt dla tego pacjenta.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {patientVisits.map(v => (
                    <div key={v.id} className="p-4 flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{formatDatePL(v.date)} o {v.time}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            v.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-teal-100 text-teal-800'
                          }`}>
                            {v.status === 'completed' ? 'Zrealizowana' : 'Zaplanowana'}
                          </span>
                        </div>
                        {v.notes && <p className="text-xs text-slate-500 mt-1">{v.notes}</p>}
                      </div>
                      <div className="text-xs font-semibold text-slate-700">
                        {v.durationMinutes} min • {v.price ? `${v.price} zł` : 'W pakiecie'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Patient Form Modal (Create / Edit) */}
      <PatientFormModal
        isOpen={isFormModalOpen}
        initialData={editingPatient}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingPatient(null);
        }}
        onSubmit={patientData => {
          if (editingPatient) {
            updatePatient(editingPatient.id, patientData);
          } else {
            const newId = addPatient(patientData);
            setSelectedPatientId(newId);
          }
        }}
      />

      {/* Measurement Modal */}
      {selectedPatient && (
        <MeasurementModal
          isOpen={isMeasurementModalOpen}
          patientId={selectedPatient.id}
          patientName={`${selectedPatient.firstName} ${selectedPatient.lastName}`}
          lastWeight={currentWeight}
          initialData={editingMeasurement}
          onClose={() => { setIsMeasurementModalOpen(false); setEditingMeasurement(null); }}
          onSubmit={m => editingMeasurement ? updateMeasurement(editingMeasurement.id, m) : addMeasurement(m)}
        />
      )}

      {/* Delete Patient Confirmation Modal */}
      {showDeleteConfirm && selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900 mb-2">Usunąć pacjenta?</h3>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              Czy na pewno chcesz usunąć pacjenta <strong>{selectedPatient.firstName} {selectedPatient.lastName}</strong>? Spowoduje to usunięcie wszystkich powiązanych pomiarów i jadłospisów.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs"
              >
                Anuluj
              </button>
              <button
                onClick={() => {
                  deletePatient(selectedPatient.id);
                  setShowDeleteConfirm(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-xs"
              >
                Usuń trwale
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
