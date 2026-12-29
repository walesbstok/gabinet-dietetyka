import React, { useState } from 'react';
import { DietProvider, useDiet } from './context/DietContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { isSupabaseConfigured } from './config';
import { widokDlaProfilu, mozeZatwierdzacKonta } from './lib/roles';
import {
  AuthScreen,
  NoDatabaseScreen,
  NoProfileScreen,
  PendingScreen,
} from './components/auth/AuthScreens';
import { Navigation } from './components/layout/Navigation';
import { DashboardView } from './components/dashboard/DashboardView';
import { PatientsView } from './components/patients/PatientsView';
import { MealPlansView } from './components/mealplans/MealPlansView';
import { ProductsView } from './components/products/ProductsView';
import { CalendarView } from './components/calendar/CalendarView';
import { ShoppingListView } from './components/shopping/ShoppingListView';
import { AdminPanel } from './components/admin/AdminPanel';
import { PatientView } from './components/patient/PatientView';
import { MyProfile } from './components/profile/MyProfile';
import { ImportView } from './components/import/ImportView';
import { InstallPrompt } from './components/pwa/InstallPrompt';
import { PatientFormModal } from './components/patients/PatientFormModal';
import { VisitModal } from './components/calendar/VisitModal';
import { AlertTriangle, X } from 'lucide-react';

/** Widok gabinetu: dietetyk aktywny oraz admin (główny dietetyk). */
const GabinetContent: React.FC = () => {
  const { activeTab, addPatient, addVisit, loading, syncError, clearSyncError } = useDiet();
  const { profile } = useAuth();
  const [isNewPatientModalOpen, setIsNewPatientModalOpen] = useState(false);
  const [isNewVisitModalOpen, setIsNewVisitModalOpen] = useState(false);

  const renderActiveView = () => {
    switch (activeTab) {
      case 'patients':
        return <PatientsView />;
      case 'meal_plans':
        return <MealPlansView />;
      case 'products':
        return <ProductsView />;
      case 'calendar':
        return <CalendarView />;
      case 'shopping':
        return <ShoppingListView />;
      case 'profil':
        return <MyProfile />;
      case 'import':
        return <ImportView />;
      case 'admin':
        return mozeZatwierdzacKonta(profile) ? <AdminPanel /> : <DashboardView
          onNewPatientClick={() => setIsNewPatientModalOpen(true)}
          onNewVisitClick={() => setIsNewVisitModalOpen(true)}
        />;
      default:
        return (
          <DashboardView
            onNewPatientClick={() => setIsNewPatientModalOpen(true)}
            onNewVisitClick={() => setIsNewVisitModalOpen(true)}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/90 text-slate-800 flex flex-col md:flex-row antialiased">
      <Navigation />
      <main className="flex-1 flex flex-col min-w-0 overflow-x-hidden pb-24 md:pb-0">
        {syncError && (
          <div className="bg-red-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{syncError}</span>
            <button onClick={clearSyncError} aria-label="Zamknij">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
          {loading ? (
            <p className="text-slate-500 text-sm">Ładowanie danych z bazy…</p>
          ) : (
            renderActiveView()
          )}
        </div>
      </main>

      <PatientFormModal
        isOpen={isNewPatientModalOpen}
        onClose={() => setIsNewPatientModalOpen(false)}
        onSubmit={patientData => {
          addPatient(patientData);
        }}
      />
      <VisitModal
        isOpen={isNewVisitModalOpen}
        onClose={() => setIsNewVisitModalOpen(false)}
        onSubmit={visitData => {
          addVisit(visitData);
        }}
      />
    </div>
  );
};

const AppGate: React.FC = () => {
  const { loading, session, profile } = useAuth();

  if (!isSupabaseConfigured()) return <NoDatabaseScreen />;
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-500 text-sm">
        Ładowanie…
      </div>
    );
  }
  if (!session) return <AuthScreen />;

  // Okienko instalacji PWA sprawdzane po zalogowaniu (raz na sesję).
  return (
    <>
      <InstallPrompt />
      {renderZalogowany()}
    </>
  );

  function renderZalogowany() {
  switch (widokDlaProfilu(profile)) {
    case 'brak-profilu':
      return <NoProfileScreen />;
    case 'oczekiwanie':
      return <PendingScreen />;
    case 'pacjent':
      return (
        <DietProvider profile={profile!}>
          <PatientView />
        </DietProvider>
      );
    default:
      return (
        <DietProvider profile={profile!}>
          <GabinetContent />
        </DietProvider>
      );
  }
  }
};

export default function App() {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
}
