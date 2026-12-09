import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { ALL_SERVICES, type RetentionPeriod, type ServiceId } from '../types/accountark';
import { ArkLogo } from './ArkLogo';
import { ThemeToggleButton } from './ThemeToggleButton';

export type AuthViewTab = 'register' | 'signin' | 'recovery';

interface OnboardingFlowProps {
  initialTab: AuthViewTab;
  onStartRegistration?: () => void;
  onBackToLanding: () => void;
  onFinished: () => void;
}

const RETENTION_OPTIONS: Array<{
  value: RetentionPeriod;
  label: string;
  note: string;
}> = [
  { value: '30_days', label: '30 days', note: 'Rolling short-term archive' },
  { value: '90_days', label: '90 days', note: 'Quarterly safety window' },
  { value: '1_year', label: 'One year', note: 'Recommended standard archive' },
  { value: 'permanent', label: 'Permanent', note: 'Retained until manual deletion' },
];

export function OnboardingFlow({
  initialTab,
  onStartRegistration,
  onBackToLanding,
  onFinished,
}: OnboardingFlowProps) {
  const {
    createAccountArkAccount,
    signInAccountArk,
    unlockWithRecoveryCode,
    startDemoMode,
    generateRecoveryCode,
    confirmRecoveryCodeSaved,
    connectGoogleAccount,
    updateVaultSettings,
    runManualBackup,
    backupProgress,
    loading,
  } = useVault();

  const [tab, setTab] = useState<AuthViewTab>(initialTab);
  const [step, setStep] = useState<number>(1);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showAuthProviderHelp, setShowAuthProviderHelp] = useState(false);

  // Step 1: Independent account fields
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Step 2: One-time recovery code
  const [plaintextCode, setPlaintextCode] = useState('');
  const [recoveryHash, setRecoveryHash] = useState('');
  const [downloadedCode, setDownloadedCode] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);

  // Step 3: Google connect
  const [googleEmail, setGoogleEmail] = useState('');
  const [connectingGoogle, setConnectingGoogle] = useState(false);

  // Step 4 & 5: Services + Retention
  const [selectedServices, setSelectedServices] = useState<ServiceId[]>(
    ALL_SERVICES.map((s) => s.id)
  );
  const [retentionPeriod, setRetentionPeriod] = useState<RetentionPeriod>('1_year');
  const [dailyBackupEnabled, setDailyBackupEnabled] = useState(true);

  // Step 6: First backup
  const [backupCompleted, setBackupCompleted] = useState(false);

  // Recovery Mode inputs
  const [recEmail, setRecEmail] = useState('');
  const [recCode, setRecCode] = useState('');

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setShowAuthProviderHelp(false);

    if (password.length < 8) {
      setLocalError('Password must be at least 8 characters long.');
      return;
    }

    try {
      onStartRegistration?.();
      await createAccountArkAccount(email, password, displayName);
      const generated = await generateRecoveryCode();
      setPlaintextCode(generated.plaintextCode);
      setRecoveryHash(generated.recoveryCodeHash);
      setStep(2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create account.';
      if (msg.includes('operation-not-allowed') || msg.includes('CONFIGURATION_NOT_FOUND')) {
        setShowAuthProviderHelp(true);
        setLocalError(
          'Email/Password sign-in is not yet enabled in this Firebase project. Enable it in Firebase Console or use Try Secure Demo below.'
        );
      } else {
        setLocalError(msg);
      }
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setShowAuthProviderHelp(false);
    try {
      await signInAccountArk(email, password);
      onFinished();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid email or password.';
      if (msg.includes('operation-not-allowed')) {
        setShowAuthProviderHelp(true);
      }
      setLocalError(msg);
    }
  };

  const handleRecoveryUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    try {
      await unlockWithRecoveryCode(recEmail, recCode);
      onFinished();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Recovery verification failed.');
    }
  };

  const handleDownloadRecoveryFile = () => {
    const content = [
      'ACCOUNTARK ONE-TIME RECOVERY CODE',
      '=================================',
      `AccountArk Email: ${email}`,
      `Recovery Code: ${plaintextCode}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      'Store this file securely offline. It is displayed only once.',
      'Only a salted cryptographic hash is stored in your AccountArk vault.',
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
    setDownloadedCode(true);
  };

  const handleConfirmRecoveryAndContinue = async () => {
    if (!downloadedCode || !confirmedSaved) {
      setLocalError('Please download your recovery code file and confirm you saved it.');
      return;
    }
    setLocalError(null);
    await confirmRecoveryCodeSaved(recoveryHash);
    setPlaintextCode(''); // Wipe plaintext from component state once confirmed
    setStep(3);
  };

  const handleConnectGoogle = async () => {
    setConnectingGoogle(true);
    setLocalError(null);
    try {
      const res = await connectGoogleAccount();
      setGoogleEmail(res.email);
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Google sign-in popup was closed or blocked. You can still continue with Demo connectors.'
      );
    } finally {
      setConnectingGoogle(false);
    }
  };

  const toggleService = (id: ServiceId) => {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSaveConfigAndBackup = async () => {
    if (selectedServices.length === 0) {
      setLocalError('Select at least one service to back up.');
      return;
    }
    setLocalError(null);
    setStep(6);
    try {
      await updateVaultSettings({
        selectedServices,
        retentionPeriod,
        dailyBackupEnabled,
      });
      await runManualBackup({
        services: selectedServices,
        useDemoFallback: !googleEmail,
      });
      setBackupCompleted(true);
    } catch (err) {
      setBackupCompleted(false);
      setLocalError(
        err instanceof Error ? err.message : 'Backup failed. You can retry or open the dashboard.'
      );
    }
  };

  const handleDemoQuickStart = async () => {
    setLocalError(null);
    await startDemoMode();
    onFinished();
  };

  const stepLabels = [
    '01. Account',
    '02. Recovery Code',
    '03. Connect Google',
    '04. Categories',
    '05. Retention',
    '06. First Backup',
  ];

  return (
    <div className="min-h-screen bg-[#F9F8F5] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E]">
        <div className="max-w-[960px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-2 font-display font-bold text-slate-900 dark:text-slate-100">
            <ArkLogo className="h-6 w-6" />
            <span>AccountArk</span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggleButton compact />
            <button
              type="button"
              onClick={() => void handleDemoQuickStart()}
              className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] dark:hover:text-blue-300 whitespace-nowrap cursor-pointer"
            >
              Try secure demo
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[780px] w-full mx-auto px-6 py-10 pb-24">
        {/* Top Mode Tabs (only shown on step 1) */}
        {step === 1 && (
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-lg mb-8 w-fit">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setLocalError(null);
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'register'
                  ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Create your Ark
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setLocalError(null);
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'signin'
                  ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('recovery');
                setLocalError(null);
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'recovery'
                  ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Recovery mode
            </button>
          </div>
        )}

        {/* Guided Progress Indicator during registration onboarding */}
        {tab === 'register' && (
          <div className="mb-8 grid grid-cols-2 sm:grid-cols-6 gap-2">
            {stepLabels.map((label, idx) => {
              const sNum = idx + 1;
              const active = step === sNum;
              const done = step > sNum;
              return (
                <div
                  key={label}
                  className={`px-2.5 py-2 rounded-lg border text-xs font-medium truncate ${
                    active
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200'
                      : done
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>
        )}

        {localError && (
          <div className="mb-6 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-900 dark:text-rose-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{localError}</p>
                {showAuthProviderHelp && (
                  <div className="text-xs text-rose-800 dark:text-rose-300 space-y-1 pt-1 border-t border-rose-200/80 dark:border-rose-900/60">
                    <p className="font-semibold">How to enable Email/Password in Firebase Auth:</p>
                    <p>
                      1. Open Firebase Console &rarr; Authentication &rarr; Sign-in method &rarr;
                      Enable Email/Password.
                    </p>
                    <p>
                      2. Or launch the full AES-256-GCM encrypted{' '}
                      <button
                        type="button"
                        onClick={() => void handleDemoQuickStart()}
                        className="underline font-semibold cursor-pointer"
                      >
                        Secure Demo Vault immediately
                      </button>
                      .
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: CREATE ACCOUNT + 6-STEP ONBOARDING */}
        {tab === 'register' && step === 1 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Create your independent AccountArk vault
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Your AccountArk credentials are separate from Google so you never lose access if your
              Google Account is locked.
            </p>

            <form onSubmit={handleCreateAccount} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Elena Vance"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Independent email address (prefer a non-Gmail or secondary email)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="elena@proton.example"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Vault password (minimum 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong vault password"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Creating account…' : 'Create account & generate recovery key'}
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleDemoQuickStart()}
                  className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Or try instant encrypted demo
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === 'register' && step === 2 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-medium text-[#2563EB] dark:text-blue-400">
              <KeyRound className="h-4 w-4" />
              One-Time Cryptographic Recovery Key
            </div>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Download your recovery code
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              This code is displayed once. AccountArk stores only a salted scrypt hash—never the
              plain code. You will need it to unlock your vault in Recovery Mode if Google access is
              lost.
            </p>

            <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F9F8F5] dark:bg-[#0B1120] p-5 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Your one-time recovery code</p>
              <p className="font-mono text-xl sm:text-2xl font-semibold tracking-wider text-slate-900 dark:text-slate-100 select-all">
                {plaintextCode}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadRecoveryFile}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Download accountark-recovery-code.txt
              </button>
              {downloadedCode && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  File downloaded
                </span>
              )}
            </div>

            <label className="mt-6 flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedSaved}
                onChange={(e) => setConfirmedSaved(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-blue-600"
              />
              <span>
                I confirm that I downloaded <span className="font-mono text-xs">accountark-recovery-code.txt</span> and
                stored it safely offline.
              </span>
            </label>

            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                disabled={!downloadedCode || !confirmedSaved}
                onClick={() => void handleConfirmRecoveryAndContinue()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50 cursor-pointer"
              >
                Continue to Google connection
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {tab === 'register' && step === 3 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Connect your Google Account
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Authorize read-only access to Gmail metadata, Drive file inventory, Contacts, and
              Calendar events. Your AccountArk login remains separate.
            </p>

            <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F9F8F5] dark:bg-[#0B1120] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {googleEmail ? `Connected: ${googleEmail}` : 'No Google Account linked yet'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {googleEmail
                    ? 'Ready to sync real Workspace records alongside Demo connectors.'
                    : 'Link your Google Account now, or skip to test with Demo connectors.'}
                </p>
              </div>

              <button
                type="button"
                disabled={connectingGoogle}
                onClick={() => void handleConnectGoogle()}
                className="gsi-material-button shrink-0"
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
                    {connectingGoogle
                      ? 'Connecting…'
                      : googleEmail
                        ? 'Switch Google Account'
                        : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Skip for now (use Demo connectors)
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
              >
                Select backup categories
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {tab === 'register' && step === 4 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Select Google services to protect
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Choose which categories AccountArk will normalize and encrypt during backups.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ALL_SERVICES.map((svc) => {
                const checked = selectedServices.includes(svc.id);
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => toggleService(svc.id)}
                    className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                      checked
                        ? 'border-blue-600 dark:border-blue-500 bg-blue-50/40 dark:bg-blue-950/35'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1628] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{svc.name}</span>
                      <span
                        className={`h-5 w-5 rounded border flex items-center justify-center ${
                          checked
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1120]'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{svc.description}</p>
                    <p className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {svc.connectorKind === 'live' && googleEmail
                        ? 'Real Google API'
                        : 'Demo connector'}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
              >
                Select retention policy
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {tab === 'register' && step === 5 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Select retention & schedule preference
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Choose how long encrypted backups are retained inside your AccountArk vault.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {RETENTION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRetentionPeriod(opt.value)}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    retentionPeriod === opt.value
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/40 dark:bg-blue-950/35'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1628] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{opt.label}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{opt.note}</p>
                </button>
              ))}
            </div>

            <label className="mt-6 flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F9F8F5] dark:bg-[#0B1120] p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={dailyBackupEnabled}
                onChange={(e) => setDailyBackupEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-blue-600"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Enable daily incremental backup schedule
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Records your preferred 24-hour backup cadence. Manual “Back up now” always works
                  immediately.
                </p>
              </div>
            </label>

            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => void handleSaveConfigAndBackup()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
              >
                Run first encrypted backup
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {tab === 'register' && step === 6 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {backupCompleted ? 'Your AccountArk vault is ready' : 'Encrypting your first backup…'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {backupCompleted
                ? 'All selected services have been normalized, encrypted with AES-256-GCM, and saved independently.'
                : 'Retrieving records, deriving your HKDF user key, and sealing each payload with a unique IV.'}
            </p>

            <div className="mt-6 divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {selectedServices.map((svcId) => {
                const svc = ALL_SERVICES.find((s) => s.id === svcId)!;
                const result = backupProgress.results.find((r) => r.service === svcId);
                const isDone = Boolean(result) || backupProgress.completedServices.includes(svcId);
                const isActive = backupProgress.currentService === svcId;
                return (
                  <div
                    key={svcId}
                    className="px-4 py-3 bg-white dark:bg-[#0E1628] flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span className="font-medium text-slate-900 dark:text-slate-100">{svc.name}</span>
                    </div>
                    <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
                      {result
                        ? `${result.itemCount} items · ${result.status === 'demo' ? 'Demo connector' : 'Synced'}`
                        : isActive
                          ? 'Encrypting…'
                          : isDone
                            ? 'Encrypted'
                            : 'Queued'}
                    </span>
                  </div>
                );
              })}
            </div>

            {(backupCompleted || localError) && (
              <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                {localError && !backupCompleted && (
                  <button
                    type="button"
                    onClick={() => void handleSaveConfigAndBackup()}
                    className="px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-[#0E1628] border border-slate-300 dark:border-slate-700 hover:border-slate-400 rounded-lg cursor-pointer"
                  >
                    Retry backup
                  </button>
                )}
                <button
                  type="button"
                  onClick={onFinished}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
                >
                  Open AccountArk Dashboard
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB: SIGN IN */}
        {tab === 'signin' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Sign in to your AccountArk vault
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Use your independent AccountArk email and password—no Google login required.
            </p>

            <form onSubmit={handleSignIn} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  AccountArk email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Vault password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Unlocking vault…' : 'Sign in'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}

        {/* TAB: RECOVERY MODE */}
        {tab === 'recovery' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-medium text-[#2563EB] dark:text-blue-400">
              <ShieldCheck className="h-4 w-4" />
              Independent Emergency Access
            </div>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Recovery Mode
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Lost Google access? Enter your AccountArk email and one-time recovery code to unlock
              your encrypted archive without Google authentication.
            </p>

            <form onSubmit={handleRecoveryUnlock} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  AccountArk email
                </label>
                <input
                  type="email"
                  required
                  value={recEmail}
                  onChange={(e) => setRecEmail(e.target.value)}
                  placeholder="elena.vance.demo@accountark.example"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  One-time recovery code
                </label>
                <input
                  type="text"
                  required
                  value={recCode}
                  onChange={(e) => setRecCode(e.target.value)}
                  placeholder="ARK-XXXX-XXXX-XXXX-XXXX"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-[#1D4ED8] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Lock className="h-4 w-4" />
                  {loading ? 'Verifying…' : 'Unlock Archive'}
                </button>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Rate-limited to 5 attempts per 15 minutes
                </span>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
