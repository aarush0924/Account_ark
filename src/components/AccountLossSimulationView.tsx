import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Search,
  ShieldCheck,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { ALL_SERVICES } from '../types/accountark';
import { formatBytes } from './ArkLogo';
import { EcosystemMap } from './EcosystemMap';

interface AccountLossSimulationViewProps {
  onOpenRecovery: () => void;
  onOpenArchive: () => void;
}

export function AccountLossSimulationView({
  onOpenRecovery,
  onOpenArchive,
}: AccountLossSimulationViewProps) {
  const {
    profile,
    decryptedItems,
    accountLossSimulated,
    toggleAccountLossSimulation,
    exportVaultArchive,
    sessionMode,
  } = useVault();

  const [simSearch, setSimSearch] = useState('');

  const survivedServices = useMemo(
    () =>
      ALL_SERVICES.map((svc) => {
        const items = decryptedItems.filter((i) => i.sourceService === svc.id);
        return {
          ...svc,
          count: items.length,
          size: items.reduce((s, i) => s + i.sizeBytes, 0),
          survived: items.length > 0,
        };
      }),
    [decryptedItems]
  );

  const quickSearchMatches = useMemo(() => {
    const q = simSearch.trim().toLowerCase();
    if (!q) return decryptedItems.slice(0, 5);
    return decryptedItems
      .filter((i) =>
        `${i.payload.title} ${i.payload.summary} ${i.sourceService}`.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [decryptedItems, simSearch]);

  return (
    <div className="space-y-8">
      {/* Banner & Simulation Control */}
      <div
        className={`rounded-xl border p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
          accountLossSimulated
            ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E]'
        }`}
      >
        <div className="flex items-start gap-3.5">
          {accountLossSimulated ? (
            <WifiOff className="h-6 w-6 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="h-6 w-6 text-[#2563EB] dark:text-blue-400 shrink-0 mt-0.5" />
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {accountLossSimulated
                ? 'Google access lost. Your AccountArk remains available.'
                : 'Account-Loss Simulation'}
            </h1>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 max-w-2xl">
              {accountLossSimulated
                ? 'Live Google connectors are severed and unavailable. Your independent encrypted vault remains unlocked, searchable, and ready for export.'
                : 'Test what happens if your Google Account is suspended, locked, or deleted today. Verify that your archived digital life stays intact.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => toggleAccountLossSimulation(!accountLossSimulated)}
          className={`px-5 py-2.5 text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            accountLossSimulated
              ? 'bg-slate-900 dark:bg-[#2563EB] text-white hover:bg-slate-800 dark:hover:bg-[#1D4ED8]'
              : 'bg-rose-700 text-white hover:bg-rose-800'
          }`}
        >
          {accountLossSimulated ? 'Restore live simulation view' : 'Simulate account loss'}
        </button>
      </div>

      {/* Interactive Disconnected Ecosystem Map */}
      <EcosystemMap
        items={decryptedItems}
        selectedServices={profile?.selectedServices || ALL_SERVICES.map((s) => s.id)}
        googleConnected={false}
        googleTokenAvailable={false}
        connectedGoogleEmail={profile?.connectedGoogleEmail}
        lastBackupAt={profile?.lastBackupAt}
        accountLossSimulated={accountLossSimulated}
        isDemoSession={sessionMode === 'demo'}
        onSelectService={() => onOpenArchive()}
      />

      {/* Survival Audit: What Survived vs. What Was Not Backed Up */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            What survived inside AccountArk
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Encrypted AES-256-GCM records stored independently from Google authentication.
          </p>

          <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            {survivedServices
              .filter((s) => s.survived)
              .map((svc) => (
                <div key={svc.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-900 dark:text-slate-100">{svc.name}</span>
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {svc.count} items · {formatBytes(svc.size)}
                  </span>
                </div>
              ))}
            {survivedServices.every((s) => !s.survived) && (
              <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
                No items backed up yet. Run a backup before simulating account loss.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-semibold text-sm">
            <XCircle className="h-4 w-4" />
            What was not backed up or became unreachable
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Live Google connectors, unarchived categories, and unsynced changes after your last
            snapshot.
          </p>

          <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            <div className="py-2.5 flex items-center justify-between text-sm">
              <span className="text-slate-900 dark:text-slate-100">Live Google OAuth Session</span>
              <span className="text-xs font-medium text-rose-700 dark:text-rose-400">Unavailable</span>
            </div>
            <div className="py-2.5 flex items-center justify-between text-sm">
              <span className="text-slate-900 dark:text-slate-100">Unsynced items created after last backup</span>
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400">At risk</span>
            </div>
            {survivedServices
              .filter((s) => !s.survived)
              .map((svc) => (
                <div key={svc.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-slate-900 dark:text-slate-100">{svc.name}</span>
                  <span className="text-xs font-medium text-rose-700 dark:text-rose-400">Not backed up</span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Live Proof: Search Archived Data Without Google */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Verify vault searchability without Google
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Search your encrypted backup right now while live Google access is disconnected.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void exportVaultArchive()}
              disabled={decryptedItems.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-[#1D4ED8] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download Complete Archive
            </button>
            <button
              type="button"
              onClick={onOpenRecovery}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#2563EB] dark:text-blue-400 bg-white dark:bg-[#0E1628] border border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Recovery Centre
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={simSearch}
            onChange={(e) => setSimSearch(e.target.value)}
            placeholder="Try searching 'flight', 'transcript', 'lease', or 'Kyoto'…"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] pl-9 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
          {quickSearchMatches.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{item.payload.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{item.payload.summary}</p>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                {item.sourceService} · {formatBytes(item.sizeBytes)}
              </span>
            </div>
          ))}
          {quickSearchMatches.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No archived items matched that search query.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
