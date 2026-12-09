import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { ALL_SERVICES, type ServiceId } from '../types/accountark';
import { formatBytes, formatDateTime } from './ArkLogo';
import { EcosystemMap } from './EcosystemMap';

interface DashboardViewProps {
  onSelectService: (service: ServiceId) => void;
  onNavigateTab: (tab: 'archive' | 'simulation' | 'recovery' | 'settings') => void;
  demoRecoveryCodeNotice?: string | null;
}

export function DashboardView({
  onSelectService,
  onNavigateTab,
  demoRecoveryCodeNotice,
}: DashboardViewProps) {
  const {
    profile,
    decryptedItems,
    backupRuns,
    survivalScore,
    googleTokenAvailable,
    accountLossSimulated,
    toggleAccountLossSimulation,
    runManualBackup,
    backupProgress,
    encryptionEnv,
    sessionMode,
  } = useVault();

  const [showBreakdown, setShowBreakdown] = useState(false);

  const totalBytes = decryptedItems.reduce((sum, item) => sum + item.sizeBytes, 0);
  const lastBackupLabel = profile?.lastBackupAt
    ? formatDateTime(profile.lastBackupAt)
    : 'Not yet backed up';
  const nextBackupLabel = profile?.dailyBackupEnabled
    ? profile?.nextBackupAt
      ? formatDateTime(profile.nextBackupAt)
      : 'Scheduled every 24h'
    : 'Manual only';

  // Health alerts derived from real vault state
  const alerts: Array<{
    id: string;
    severity: 'warning' | 'info' | 'critical';
    title: string;
    detail: string;
    actionLabel?: string;
    onAction?: () => void;
  }> = [];

  if (accountLossSimulated) {
    alerts.push({
      id: 'sim-loss',
      severity: 'critical',
      title: 'Google access lost. Your AccountArk remains available.',
      detail:
        'Live Google connectors are disabled in simulation mode. Your independent encrypted vault remains searchable and downloadable.',
      actionLabel: 'Open Recovery Centre',
      onAction: () => onNavigateTab('recovery'),
    });
  }

  if (!profile?.recoveryCodeConfirmed && sessionMode !== 'demo') {
    alerts.push({
      id: 'recovery-unconfirmed',
      severity: 'warning',
      title: 'Recovery code confirmation pending',
      detail: 'Generate and download your one-time recovery code in Settings to protect emergency access.',
      actionLabel: 'Go to Settings',
      onAction: () => onNavigateTab('settings'),
    });
  }

  if (!profile?.googleConnected && !accountLossSimulated && sessionMode !== 'demo') {
    alerts.push({
      id: 'google-unlinked',
      severity: 'info',
      title: 'Google Account not linked — Demo connectors active',
      detail:
        'Connect your Google Account in Settings to archive live Gmail, Drive, Contacts, and Calendar metadata.',
      actionLabel: 'Connect Google',
      onAction: () => onNavigateTab('settings'),
    });
  }

  if (!encryptionEnv.masterKeyConfigured) {
    alerts.push({
      id: 'ephemeral-key',
      severity: 'info',
      title: 'Preview encryption session active',
      detail:
        'AES-256-GCM encryption is running with an ephemeral server master key. Set ENCRYPTION_MASTER_KEY in Secrets for persistent cross-restart decryption.',
    });
  }

  return (
    <div className="space-y-8">
      {/* Header Row + Primary Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Vault Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {profile?.email} · {sessionMode === 'demo' ? 'Isolated Demo Vault' : sessionMode === 'recovery' ? 'Recovery Mode Session' : 'Independent AccountArk Vault'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={backupProgress.running || accountLossSimulated}
            onClick={() => void runManualBackup()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${backupProgress.running ? 'animate-spin' : ''}`} />
            {backupProgress.running ? 'Backing up…' : 'Back up now'}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !accountLossSimulated;
              toggleAccountLossSimulation(next);
              if (next) onNavigateTab('simulation');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              accountLossSimulated
                ? 'bg-rose-700 text-white border-rose-700 hover:bg-rose-800'
                : 'bg-white dark:bg-[#111A2E] text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
            }`}
          >
            <WifiOff className="h-4 w-4" />
            {accountLossSimulated ? 'End loss simulation' : 'Simulate account loss'}
          </button>
        </div>
      </div>

      {/* Demo Recovery Code Notice (shown once in demo session so user can test Recovery Mode!) */}
      {demoRecoveryCodeNotice && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/40 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Demo Recovery Code Ready
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Use email <span className="font-mono">{profile?.email}</span> and code{' '}
              <span className="font-mono font-semibold text-blue-900 dark:text-blue-300 select-all">
                {demoRecoveryCodeNotice}
              </span>{' '}
              to test Recovery Mode anytime during this session.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('recovery')}
            className="px-3.5 py-2 text-xs font-semibold text-blue-900 dark:text-blue-200 bg-white dark:bg-[#111A2E] border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Recovery Centre
          </button>
        </div>
      )}

      {/* Active Backup Progress Panel */}
      {backupProgress.running && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-[#111A2E] p-5">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Encrypting and saving backup payload…
            </h2>
            <span className="text-xs font-mono text-blue-700 dark:text-blue-400 tabular-nums">
              {backupProgress.completedServices.length} / {backupProgress.totalServices.length} services
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {backupProgress.totalServices.map((svcId) => {
              const svc = ALL_SERVICES.find((s) => s.id === svcId)!;
              const done = backupProgress.completedServices.includes(svcId);
              const active = backupProgress.currentService === svcId;
              return (
                <div
                  key={svcId}
                  className={`rounded-lg border px-3 py-2 text-xs flex items-center justify-between ${
                    done
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                      : active
                        ? 'border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1628] text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="font-medium truncate">{svc.name}</span>
                  <span>{done ? 'Sealed' : active ? 'Syncing…' : 'Queued'}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Health Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2.5">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-xl border px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                alert.severity === 'critical'
                  ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100'
                  : alert.severity === 'warning'
                    ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] text-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3">
                {alert.severity === 'critical' ? (
                  <ShieldAlert className="h-4 w-4 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
                ) : alert.severity === 'warning' ? (
                  <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5 sm:mt-0" />
                )}
                <div>
                  <p className="text-sm font-semibold">{alert.title}</p>
                  <p className="text-xs opacity-85">{alert.detail}</p>
                </div>
              </div>
              {alert.actionLabel && alert.onAction && (
                <button
                  type="button"
                  onClick={alert.onAction}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-current/20 bg-white/80 dark:bg-[#0E1628] hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {alert.actionLabel}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Survival Score + KPI Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Account Survival Score Card */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Account Survival Score</p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  {survivalScore.totalScore}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400 font-mono">/ 100</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowBreakdown((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] dark:hover:text-blue-300 cursor-pointer"
            >
              {showBreakdown ? 'Hide breakdown' : 'Score breakdown'}
              {showBreakdown ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="mt-4 h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2563EB] transition-all duration-300"
              style={{ width: `${survivalScore.totalScore}%` }}
            />
          </div>

          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
            Transparent score across backup freshness, service breadth, recovery setup, encryption,
            independent auth, integrity, and retention.
          </p>

          {showBreakdown && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              {survivalScore.factors.map((f) => (
                <div key={f.id} className="text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{f.label}</span>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {f.points} / {f.maxPoints}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{f.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5 Key Vault Metrics */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 grid grid-cols-2 sm:grid-cols-3 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Last successful backup</p>
            <p className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {lastBackupLabel}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {backupRuns.length} run{backupRuns.length === 1 ? '' : 's'} logged
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Next planned backup</p>
            <p className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {nextBackupLabel}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {profile?.dailyBackupEnabled ? 'Daily incremental' : 'On-demand'}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total protected items</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {decryptedItems.length}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Across 8 Google nodes</p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Protected data size</p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {formatBytes(totalBytes)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Normalized encrypted JSON</p>
          </div>

          <div className="col-span-2 sm:col-span-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Encryption status</p>
            <p className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-[#2563EB] dark:text-blue-400" />
              AES-256-GCM Active
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Per-user HKDF-SHA256 derived keys · Unique 96-bit IV per record
            </p>
          </div>
        </div>
      </div>

      {/* Main Visual: Interactive Google Ecosystem Map */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Google Ecosystem Backup Map
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Click any service node to inspect its encrypted records inside your Private Archive.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('archive')}
            className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] dark:hover:text-blue-300 self-start sm:self-auto cursor-pointer"
          >
            Search all archived items &rarr;
          </button>
        </div>

        <EcosystemMap
          items={decryptedItems}
          selectedServices={profile?.selectedServices || ALL_SERVICES.map((s) => s.id)}
          googleConnected={Boolean(profile?.googleConnected)}
          googleTokenAvailable={googleTokenAvailable}
          connectedGoogleEmail={profile?.connectedGoogleEmail}
          lastBackupAt={profile?.lastBackupAt}
          accountLossSimulated={accountLossSimulated}
          isDemoSession={sessionMode === 'demo'}
          onSelectService={onSelectService}
        />
      </section>

      {/* Recent Backup Runs Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Recent Backup Runs</h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {backupRuns.length} total
          </span>
        </div>
        {backupRuns.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No backups recorded yet. Click “Back up now” to seal your first encrypted snapshot.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F9F8F5] dark:bg-[#162138] border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Timestamp</th>
                  <th className="px-6 py-3 font-medium">Mode</th>
                  <th className="px-6 py-3 font-medium">Services</th>
                  <th className="px-6 py-3 font-medium text-right">Items</th>
                  <th className="px-6 py-3 font-medium text-right">Size</th>
                  <th className="px-6 py-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {backupRuns.slice(0, 6).map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3 text-slate-900 dark:text-slate-100 font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatDateTime(run.createdAtIso)}
                    </td>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-300 capitalize">{run.mode}</td>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-300 text-xs">
                      {run.servicesBackedUp.length} services
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {run.itemCount}
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatBytes(run.totalSizeBytes)}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {run.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
