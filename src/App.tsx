import { useState } from 'react';
import {
  Archive,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { VaultProvider, useVault } from './context/VaultContext';
import type { ServiceId } from './types/accountark';
import { AccountLossSimulationView } from './components/AccountLossSimulationView';
import { ArkLogo } from './components/ArkLogo';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { OnboardingFlow, type AuthViewTab } from './components/OnboardingFlow';
import { PrivateArchiveView } from './components/PrivateArchiveView';
import { RecoveryCentreView } from './components/RecoveryCentreView';
import { SettingsView } from './components/SettingsView';
import { ThemeToggleButton } from './components/ThemeToggleButton';
import { VaultAssistant } from './components/VaultAssistant';

type AppTab = 'dashboard' | 'archive' | 'simulation' | 'recovery' | 'settings';

function AccountArkShell() {
  const {
    authReady,
    sessionMode,
    profile,
    accountLossSimulated,
    loading,
    startDemoMode,
    signOutVault,
  } = useVault();

  const [unauthRoute, setUnauthRoute] = useState<'landing' | 'auth'>('landing');
  const [authTab, setAuthTab] = useState<AuthViewTab>('register');
  const [onboardingLocked, setOnboardingLocked] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [archiveServiceFilter, setArchiveServiceFilter] = useState<ServiceId | 'all'>('all');
  const [demoRecoveryCodeNotice, setDemoRecoveryCodeNotice] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F9F8F5] dark:bg-[#0B1120] flex items-center justify-center text-sm text-slate-600 dark:text-slate-300">
        Initializing AccountArk vault…
      </div>
    );
  }

  const handleTryDemo = async () => {
    const res = await startDemoMode();
    setDemoRecoveryCodeNotice(res.demoRecoveryCode);
    setOnboardingLocked(false);
    setActiveTab('dashboard');
    setUnauthRoute('landing');
  };

  if (sessionMode === 'none' || onboardingLocked) {
    if (unauthRoute === 'auth' || onboardingLocked) {
      return (
        <OnboardingFlow
          initialTab={authTab}
          onStartRegistration={() => setOnboardingLocked(true)}
          onBackToLanding={() => {
            setOnboardingLocked(false);
            setUnauthRoute('landing');
          }}
          onFinished={() => {
            setOnboardingLocked(false);
            setActiveTab('dashboard');
          }}
        />
      );
    }

    return (
      <LandingPage
        onCreateArk={() => {
          setAuthTab('register');
          setUnauthRoute('auth');
        }}
        onOpenSignIn={() => {
          setAuthTab('signin');
          setUnauthRoute('auth');
        }}
        onOpenRecovery={() => {
          setAuthTab('recovery');
          setUnauthRoute('auth');
        }}
        onTryDemo={handleTryDemo}
        demoLoading={loading}
      />
    );
  }

  const navItems: Array<{ id: AppTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'archive', label: 'Private Archive', icon: Archive },
    { id: 'simulation', label: 'Account-Loss Sim', icon: ShieldAlert },
    { id: 'recovery', label: 'Recovery Centre', icon: KeyRound },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleSelectServiceFromMap = (svc: ServiceId) => {
    setArchiveServiceFilter(svc);
    setActiveTab('archive');
  };

  return (
    <div className="min-h-screen bg-[#F9F8F5] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[256px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E]">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800">
          <ArkLogo className="h-7 w-7 shrink-0" />
          <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-slate-100">
            AccountArk
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="px-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {profile?.displayName || 'Vault Owner'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{profile?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggleButton />
          </div>
          <button
            type="button"
            onClick={() => {
              setDemoRecoveryCodeNotice(null);
              void signOutVault();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out of Ark
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar (strict <=15% height) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-white dark:bg-[#111A2E] border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ArkLogo className="h-6 w-6" />
          <span className="font-display font-bold text-base text-slate-900 dark:text-slate-100">AccountArk</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggleButton compact />
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            aria-label="Toggle workspace navigation"
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {mobileNavOpen && (
        <div className="lg:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  active
                    ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setDemoRecoveryCodeNotice(null);
              void signOutVault();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out of Ark</span>
          </button>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="flex-1 lg:pl-[256px]">
        {accountLossSimulated && activeTab !== 'simulation' && (
          <div className="bg-rose-700 text-white px-6 py-2.5 text-xs font-medium flex items-center justify-between gap-4">
            <span>Google access lost. Your AccountArk remains available.</span>
            <button
              type="button"
              onClick={() => setActiveTab('simulation')}
              className="underline font-semibold whitespace-nowrap cursor-pointer"
            >
              View Simulation
            </button>
          </div>
        )}

        <div className="max-w-[1140px] mx-auto px-6 py-8 pb-24">
          {activeTab === 'dashboard' && (
            <DashboardView
              onSelectService={handleSelectServiceFromMap}
              onNavigateTab={(t) => setActiveTab(t)}
              demoRecoveryCodeNotice={demoRecoveryCodeNotice}
            />
          )}

          {activeTab === 'archive' && (
            <PrivateArchiveView
              initialServiceFilter={archiveServiceFilter}
              onClearServiceFilter={() => setArchiveServiceFilter('all')}
            />
          )}

          {activeTab === 'simulation' && (
            <AccountLossSimulationView
              onOpenRecovery={() => setActiveTab('recovery')}
              onOpenArchive={() => setActiveTab('archive')}
            />
          )}

          {activeTab === 'recovery' && <RecoveryCentreView />}

          {activeTab === 'settings' && <SettingsView />}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <VaultProvider>
          <AccountArkShell />
          <VaultAssistant />
        </VaultProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
