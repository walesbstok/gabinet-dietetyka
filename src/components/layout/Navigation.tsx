import React, { useState } from 'react';
import { 
  Users, 
  UtensilsCrossed, 
  Apple, 
  Calendar as CalendarIcon, 
  ShoppingCart, 
  Home, 
  Plus, 
  Menu, 
  X, 
  ShieldCheck,
  FileUp,
  UserRound,
  LogOut
} from 'lucide-react';
import { useDiet } from '../../context/DietContext';
import { ActiveTab } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { jestAdminem, mozeZatwierdzacKonta, etykietaRoli } from '../../lib/roles';
import { Avatar, pelnaNazwa } from '../profile/Avatar';

export const Navigation: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab, 
    setSelectedPatientId, 
    setSelectedMealPlanId, 
    patients,
    visits
  } = useDiet();
  const { profile, signOut } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activePatientsCount = patients.filter(p => p.status === 'active').length;
  
  const todayStr = new Date().toISOString().split('T')[0];
  const todayVisitsCount = visits.filter(v => v.date === todayStr && v.status === 'scheduled').length;

  const navItems: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number | string }[] = [
    { id: 'dashboard', label: 'Pulpit', icon: Home },
    { id: 'patients', label: 'Pacjenci', icon: Users, badge: activePatientsCount },
    { id: 'meal_plans', label: 'Kreator jadłospisu', icon: UtensilsCrossed },
    { id: 'products', label: 'Baza produktów', icon: Apple },
    { id: 'calendar', label: 'Kalendarz wizyt', icon: CalendarIcon, badge: todayVisitsCount > 0 ? todayVisitsCount : undefined },
    { id: 'shopping', label: 'Lista zakupów', icon: ShoppingCart },
    { id: 'import', label: 'Import GMON/Tanita', icon: FileUp },
    { id: 'profil', label: 'Mój profil', icon: UserRound },
    ...(mozeZatwierdzacKonta(profile)
      ? [{ id: 'admin' as ActiveTab, label: jestAdminem(profile) ? 'Panel admina' : 'Zatwierdzanie kont', icon: ShieldCheck }]
      : []),
  ];

  const handleNavClick = (tabId: ActiveTab) => {
    setActiveTab(tabId);
    if (tabId === 'patients') setSelectedPatientId(null);
    if (tabId === 'meal_plans') setSelectedMealPlanId(null);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside 
        id="desktop-sidebar"
        className="hidden md:flex flex-col w-64 bg-slate-900 text-slate-100 border-r border-slate-800 shrink-0 select-none min-h-screen sticky top-0"
      >
        {/* Brand */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-md shadow-emerald-950/40 text-white">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-white leading-tight">Dietetyk Gabinet</h1>
              <p className="text-xs text-emerald-400 font-medium">System gabinetowy</p>
            </div>
          </div>
        </div>

        {/* Quick patient counter banner */}
        <div className="mx-4 mt-4 px-3.5 py-2.5 rounded-lg bg-slate-800/80 border border-slate-700/60 text-xs text-slate-300 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Aktywni pacjenci:
          </span>
          <span className="font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/50">
            {activePatientsCount}
          </span>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 p-3 space-y-1 mt-2">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-item-${item.id}`}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-950/30'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                      isActive
                        ? 'bg-white text-emerald-700'
                        : 'bg-slate-800 text-slate-300 border border-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zalogowany użytkownik */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/90 text-xs text-slate-400 space-y-2">
          <button onClick={() => handleNavClick('profil')} className="w-full flex items-center gap-2.5 text-left rounded-lg px-1 py-1 hover:bg-slate-800/60">
            <Avatar profile={profile} size={36} />
            <span className="min-w-0">
              <span className="block text-slate-200 font-medium truncate">{pelnaNazwa(profile)}</span>
              <span className="block">{profile ? etykietaRoli(profile.rola) : ''}{profile?.tytul ? ` • ${profile.tytul}` : ''}</span>
            </span>
          </button>
          <button
            onClick={signOut}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-slate-100 transition-colors border border-slate-700/50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Wyloguj</span>
          </button>
        </div>
      </aside>

      {/* Top Mobile Bar */}
      <header 
        id="mobile-header"
        className="md:hidden flex items-center justify-between px-4 py-3 bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white">
            <UtensilsCrossed className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-sm leading-none text-white">Gabinet Dietetyka</div>
            <div className="text-[10px] text-emerald-400 leading-tight">Konto dietetyka</div>
          </div>
        </div>

        <button
          id="mobile-menu-toggle"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="w-11 h-11 flex items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:text-white"
          aria-label="Menu"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-slate-950/80 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-slate-900 border-t border-slate-800 rounded-t-2xl p-5 space-y-3 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="font-semibold text-white">Menu główne</div>
              <button 
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-1">
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-left ${
                      isActive ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-5 h-5" />
                      <span>{item.label}</span>
                    </div>
                    {item.badge !== undefined && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-800">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-400 mb-2">
              <Avatar profile={profile} size={28} />
              <span>{pelnaNazwa(profile)}{profile ? ` • ${etykietaRoli(profile.rola)}` : ''}</span>
            </div>
            <button
              onClick={signOut}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
            >
              <LogOut className="w-4 h-4" />
              <span>Wyloguj</span>
            </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation Bar for Mobile (Thumb-friendly 1-hand access) */}
      <div 
        id="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-slate-900/95 backdrop-blur border-t border-slate-800 px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] flex items-stretch justify-around shadow-lg"
      >
        {navItems.filter(i => ['dashboard','patients','calendar','profil'].includes(i.id)).map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`flex-1 min-w-[52px] min-h-[52px] flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-emerald-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1 -right-2 w-4 h-4 text-[9px] bg-emerald-500 text-white rounded-full flex items-center justify-center font-bold">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="mt-1 truncate max-w-[60px]">{item.id === 'profil' ? 'Profil' : item.label.split(' ')[0]}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex-1 min-w-[52px] min-h-[52px] flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[10px] font-medium text-slate-400 hover:text-slate-200"
        >
          <Menu className="w-5 h-5" />
          <span className="mt-1">Więcej</span>
        </button>
      </div>

    </>
  );
};
