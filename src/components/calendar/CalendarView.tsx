import React, { useState } from 'react';
import { 
  Calendar as CalendarIcon, 
  Plus, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  ChevronLeft, 
  ChevronRight, 
  Users, 
  DollarSign, 
  Edit3, 
  Trash2,
  MapPin,
  Video
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { Visit, VisitStatus, VisitType } from '../../types';
import { formatDatePL } from '../../utils/nutrition';
import { VisitModal } from './VisitModal';

const VISIT_TYPE_LABELS: Record<VisitType, { label: string; bg: string; text: string }> = {
  first_consult: { label: 'Pierwsza konsultacja', bg: 'bg-indigo-50', text: 'text-indigo-700' },
  checkup: { label: 'Kontrola', bg: 'bg-emerald-50', text: 'text-emerald-700' },
  results_analysis: { label: 'Analiza wyników', bg: 'bg-purple-50', text: 'text-purple-700' },
  plan_handover: { label: 'Wydanie jadłospisu', bg: 'bg-amber-50', text: 'text-amber-700' },
  online_consult: { label: 'Konsultacja Online', bg: 'bg-teal-50', text: 'text-teal-700' },
};

export const CalendarView: React.FC = () => {
  const { 
    visits, 
    addVisit, 
    updateVisit, 
    deleteVisit, 
    patients, 
    setSelectedPatientId, 
    setActiveTab 
  } = useDiet();

  const [statusFilter, setStatusFilter] = useState<'all' | VisitStatus>('all');
  const [selectedPatientFilter, setSelectedPatientFilter] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<Visit | null>(null);

  // Simple Month / Year navigation
  const [currentDate, setCurrentDate] = useState(new Date());

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth(); // 0-indexed

  const monthNamesPL = [
    'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
    'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'
  ];

  // Filter visits
  const filteredVisits = visits
    .filter(v => {
      const matchStatus = statusFilter === 'all' || v.status === statusFilter;
      const matchPatient = selectedPatientFilter === 'all' || v.patientId === selectedPatientFilter;
      return matchStatus && matchPatient;
    })
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const handleStatusChange = (visitId: string, newStatus: VisitStatus) => {
    updateVisit(visitId, { status: newStatus });
  };

  const handleOpenPatient = (patientId: string) => {
    setSelectedPatientId(patientId);
    setActiveTab('patients');
  };

  return (
    <div id="calendar-module" className="space-y-6 pb-20 md:pb-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Kalendarz wizyt i konsultacji
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Zarządzaj terminami wizyt stacjonarnych i online, monitoruj realizację i historię spotkań.
          </p>
        </div>

        <button
          id="add-visit-btn"
          onClick={() => {
            setEditingVisit(null);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Zaplanuj wizytę</span>
        </button>
      </div>

      {/* Filters & Month Picker */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Month Selector */}
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevMonth}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors border border-slate-200"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-bold text-sm text-slate-800 min-w-0 flex-1 sm:min-w-[140px] text-center">
            {monthNamesPL[currentMonth]} {currentYear}
          </span>
          <button
            onClick={handleNextMonth}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors border border-slate-200"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl max-w-full">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                statusFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Wszystkie ({visits.length})
            </button>
            <button
              onClick={() => setStatusFilter('scheduled')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                statusFilter === 'scheduled' ? 'bg-white text-teal-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Zaplanowane ({visits.filter(v => v.status === 'scheduled').length})
            </button>
            <button
              onClick={() => setStatusFilter('completed')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                statusFilter === 'completed' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Zrealizowane ({visits.filter(v => v.status === 'completed').length})
            </button>
          </div>

          <select
            value={selectedPatientFilter}
            onChange={e => setSelectedPatientFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">Wszyscy pacjenci</option>
            {patients.map(p => (
              <option key={p.id} value={p.id}>
                {p.firstName} {p.lastName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Visits List / Grid */}
      {filteredVisits.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-500 shadow-xs">
          <CalendarIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-700">Brak zaplanowanych wizyt w tym widoku</p>
          <p className="text-xs text-slate-400 mt-1">Dodaj nowe spotkanie do kalendarza gabinetu</p>
          <button
            onClick={() => {
              setEditingVisit(null);
              setIsModalOpen(true);
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-xs"
          >
            Zaplanuj wizytę teraz
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVisits.map(visit => {
            const patient = patients.find(p => p.id === visit.patientId);
            const typeInfo = VISIT_TYPE_LABELS[visit.type] || { label: 'Wizyta', bg: 'bg-slate-50', text: 'text-slate-700' };

            const isCompleted = visit.status === 'completed';
            const isCancelled = visit.status === 'cancelled';

            return (
              <div
                key={visit.id}
                className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col justify-between transition-all ${
                  isCompleted
                    ? 'border-emerald-200 bg-emerald-50/15'
                    : isCancelled
                    ? 'border-slate-200 opacity-60'
                    : 'border-slate-200 hover:border-teal-300'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Bar: Date + Type badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${typeInfo.bg} ${typeInfo.text}`}>
                      {typeInfo.label}
                    </span>

                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                      isCompleted ? 'bg-emerald-100 text-emerald-800' : isCancelled ? 'bg-rose-100 text-rose-800' : 'bg-teal-100 text-teal-800'
                    }`}>
                      {isCompleted ? 'Zrealizowana' : isCancelled ? 'Odwołana' : 'Zaplanowana'}
                    </span>
                  </div>

                  {/* Patient Name */}
                  <div>
                    {patient ? (
                      <button
                        onClick={() => handleOpenPatient(patient.id)}
                        className="font-bold text-sm text-slate-900 hover:text-teal-700 text-left line-clamp-1"
                      >
                        {patient.firstName} {patient.lastName}
                      </button>
                    ) : (
                      <span className="font-bold text-sm text-slate-700">Pacjent usunięty</span>
                    )}

                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                      <div className="flex items-center gap-1 font-semibold text-slate-800">
                        <Clock className="w-3.5 h-3.5 text-teal-600" />
                        <span>{formatDatePL(visit.date)} o {visit.time}</span>
                      </div>
                      <span>({visit.durationMinutes} min)</span>
                    </div>
                  </div>

                  {/* Notes */}
                  {visit.notes && (
                    <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 line-clamp-2">
                      {visit.notes}
                    </p>
                  )}

                  {/* Price */}
                  {visit.price !== undefined && (
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <span>Cena:</span>
                      <strong className="text-slate-900 font-bold">{visit.price} PLN</strong>
                    </div>
                  )}
                </div>

                {/* Card Action Controls */}
                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1">
                    {!isCompleted && !isCancelled && (
                      <button
                        onClick={() => handleStatusChange(visit.id, 'completed')}
                        className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-[11px] border border-emerald-200 transition-colors"
                      >
                        ✓ Zrealizuj
                      </button>
                    )}

                    {isCompleted && (
                      <button
                        onClick={() => handleStatusChange(visit.id, 'scheduled')}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px]"
                      >
                        Cofnij
                      </button>
                    )}

                    {!isCancelled && !isCompleted && (
                      <button
                        onClick={() => handleStatusChange(visit.id, 'cancelled')}
                        className="px-2 py-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 text-[11px]"
                      >
                        Odwołaj
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingVisit(visit);
                        setIsModalOpen(true);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      title="Edytuj wizytę"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteVisit(visit.id)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Usuń wizytę"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Visit Modal */}
      <VisitModal
        isOpen={isModalOpen}
        initialData={editingVisit}
        onClose={() => {
          setIsModalOpen(false);
          setEditingVisit(null);
        }}
        onSubmit={vData => {
          if (editingVisit) {
            updateVisit(editingVisit.id, vData);
          } else {
            addVisit(vData);
          }
        }}
      />
    </div>
  );
};
