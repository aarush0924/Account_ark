import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  KeyRound,
  RefreshCw,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { ALL_SERVICES, type RetentionPeriod, type ServiceId } from '../types/accountark';
import { formatDateTime } from './ArkLogo';
import { ThemeToggleButton } from './ThemeToggleButton';

export function SettingsView() {
  const {
    profile,
    securityLogs,
    connectGoogleAccount,
    disconnectGoogleAccount,
    updateVaultSettings,
    generateRecoveryCode,
    confirmRecoveryCodeSaved,
    exportVaultArchive,
    deleteAccountArkVault,
    sessionMode,
  } = useVault();

  const [connecting, setConnecting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedNote, setSettingsSavedNote] = useState(false);
  const [newRecoveryCode, setNewRecoveryCode] = useState<string | null>(null);
  const [newRecoveryHash, setNewRecoveryHash] = useState<string | null>(null);
  const [recoverySavedNote, setRecoverySavedNote] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  if (!profile) return null;

  const handleToggleService = async (serviceId: ServiceId) => {
    const current = profile.selectedServices;
    const next = current.includes(serviceId)
      ? current.filter((s) => s !== serviceId)
      : [...current, serviceId];
    if (next.length === 0) return;
    setSavingSettings(true);
    await updateVaultSettings({ selectedServices: next });
    setSavingSettings(false);
    setSettingsSavedNote(true);
    setTimeout(() => setSettingsSavedNote(false), 2000);
  };

  const handleRetentionChange = async (retentionPeriod: RetentionPeriod) => {
    setSavingSettings(true);
    await updateVaultSettings({ retentionPeriod });
    setSavingSettings(false);
    setSettingsSavedNote(true);
    setTimeout(() => setSettingsSavedNote(false), 2000);
  };

  const handleToggleDaily = async () => {
    setSavingSettings(true);
    await updateVaultSettings({ dailyBackupEnabled: !profile.dailyBackupEnabled });
    setSavingSettings(false);
    setSettingsSavedNote(true);
    setTimeout(() => setSettingsSavedNote(false), 2000);
  };

  const handleRegenerateRecovery = async () => {
    setActionError(null);
    try {
      const res = await generateRecoveryCode();
      setNewRecoveryCode(res.plaintextCode);
      setNewRecoveryHash(res.recoveryCodeHash);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to regenerate recovery code.');
    }
  };

  const handleDownloadRegeneratedCode = async () => {
    if (!newRecoveryCode || !newRecoveryHash) return;
    const content = [
      'ACCOUNTARK ONE-TIME RECOVERY CODE (REGENERATED)',
      '===============================================',
      `AccountArk Email: ${profile.email}`,
      `Recovery Code: ${newRecoveryCode}`,
      `Generated: ${new Date().toISOString()}`,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'accountark-recovery-code.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    await confirmRecoveryCodeSaved(newRecoveryHash);
    setNewRecoveryCode(null);
    setNewRecoveryHash(null);
    setRecoverySavedNote(true);
    setTimeout(() => setRecoverySavedNote(false), 4000);
  };

  const handleConnectGoogle = async () => {
    setConnecting(true);
    setActionError(null);
    try {
      await connectGoogleAccount();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not link Google Account.'
      );
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-[920px]">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Vault Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Manage Google source connections, retention policies, recovery credentials, appearance, and
            security activity.
          </p>
        </div>
        {settingsSavedNote && (
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {savingSettings ? 'Saving…' : 'Preferences updated'}
          </span>
        )}
      </div>

      {actionError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-900 dark:text-rose-200">
          {actionError}
        </div>
      )}

      {/* Appearance & Theme */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Appearance</h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Switch between warm archival light mode and midnight dark mode. Saved locally in your browser.
          </p>
        </div>
        <ThemeToggleButton />
      </section>

      {/* Connected Google Account */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Connected Google Account</h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Your Google connection is solely a read-only data source. Disconnecting never affects
          your AccountArk login or existing encrypted vault.
        </p>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {profile.googleConnected
                ? profile.connectedGoogleEmail || 'Google Account Linked'
                : 'No Google Account connected'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {profile.googleConnected
                ? sessionMode === 'demo'
                  ? 'Demo Google profile active'
                  : 'Authorized for Gmail, Drive, Contacts, and Calendar read-only sync'
                : 'Connect Google to pull live Workspace metadata'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {sessionMode !== 'demo' && (
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnectGoogle()}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {connecting
                      ? 'Connecting…'
                      : profile.googleConnected
                        ? 'Reconnect Google'
                        : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            )}

            {profile.googleConnected && (
              <button
                type="button"
                onClick={() => setConfirmDisconnectOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-white dark:bg-[#0E1628] border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
              >
                <Unlink className="h-3.5 w-3.5" />
                Disconnect Google
              </button>
            )}
          </div>
        </div>

        {confirmDisconnectOpen && (
          <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-rose-900 dark:text-rose-200">
              Disconnect {profile.connectedGoogleEmail}? Future live syncs will pause until you
              reconnect, while existing encrypted archives remain intact.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDisconnectOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0E1628] border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await disconnectGoogleAccount();
                  setConfirmDisconnectOpen(false);
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg cursor-pointer"
              >
                Confirm disconnect
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Selected Services & Retention */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 space-y-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Selected Backup Services</h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Choose which Google ecosystem categories are included during manual and scheduled
            backups.
          </p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ALL_SERVICES.map((svc) => {
              const checked = profile.selectedServices.includes(svc.id);
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => void handleToggleService(svc.id)}
                  className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm cursor-pointer ${
                    checked
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/40 dark:bg-blue-950/35'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1628] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{svc.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {svc.connectorKind === 'live' ? 'Real Google API' : 'Demo connector'}
                    </p>
                  </div>
                  <span
                    className={`h-5 w-5 rounded border flex items-center justify-center ${
                      checked
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1120]'
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Retention Period & Schedule</h2>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                ['30_days', '30 days'],
                ['90_days', '90 days'],
                ['1_year', 'One year'],
                ['permanent', 'Permanent'],
              ] as Array<[RetentionPeriod, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => void handleRetentionChange(val)}
                className={`px-3.5 py-2.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                  profile.retentionPeriod === val
                    ? 'border-blue-600 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1628] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="mt-4 flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={profile.dailyBackupEnabled}
              onChange={() => void handleToggleDaily()}
              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-blue-600"
            />
            <span className="text-sm text-slate-700 dark:text-slate-300">
              Enable daily incremental backup preference (manual backup remains available anytime)
            </span>
          </label>
        </div>
      </section>

      {/* Recovery Code Regeneration & Vault Export */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">One-Time Recovery Code</h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Regenerating invalidates your previous recovery code immediately. Only the salted
              scrypt hash is stored.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRegenerateRecovery()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-[#0E1628] border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Regenerate recovery code
          </button>
        </div>

        {recoverySavedNote && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            New recovery code downloaded and salted scrypt hash saved.
          </p>
        )}

        {newRecoveryCode && (
          <div className="rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/40 p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-[#2563EB] dark:text-blue-400" />
              New recovery code (shown once — download to confirm)
            </p>
            <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 select-all">
              {newRecoveryCode}
            </p>
            <button
              type="button"
              onClick={() => void handleDownloadRegeneratedCode()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download accountark-recovery-code.txt & confirm
            </button>
          </div>
        )}

        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Export Complete Vault</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Download all decrypted items and metadata as a portable JSON bundle.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void exportVaultArchive()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export vault JSON
          </button>
        </div>
      </section>

      {/* Security Activity Log */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Security Activity Log</h2>
        </div>
        {securityLogs.length === 0 ? (
          <p className="px-6 py-6 text-sm text-slate-500 dark:text-slate-400">No security events recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[260px] overflow-y-auto">
            {securityLogs.map((log) => (
              <div
                key={log.id}
                className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div>
                  <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{log.action}</span>
                  <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                  <span className="text-slate-600 dark:text-slate-300">{log.summary}</span>
                </div>
                <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap">
                  {formatDateTime(log.createdAtIso)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Danger Zone: Permanently Delete Vault */}
      <section className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#111A2E] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-rose-900 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-700 dark:text-rose-400" />
              Permanently delete AccountArk vault
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Permanently erases all encrypted records, backup history, and security logs from
              AccountArk. Does not affect your Google Account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete vault
          </button>
        </div>

        {confirmDeleteOpen && (
          <div className="mt-4 pt-4 border-t border-rose-200 dark:border-rose-900/60 space-y-3">
            <p className="text-xs text-rose-900 dark:text-rose-200 font-medium">
              Type <span className="font-mono font-bold">DELETE VAULT</span> to confirm permanent
              erasure:
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={deletePhrase}
                onChange={(e) => setDeletePhrase(e.target.value)}
                placeholder="DELETE VAULT"
                className="rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-600"
              />
              <button
                type="button"
                disabled={deletePhrase !== 'DELETE VAULT'}
                onClick={() => void deleteAccountArkVault()}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                Permanently erase all vault data
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  setDeletePhrase('');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
