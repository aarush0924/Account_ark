import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { formatBytes, formatDateShort } from './ArkLogo';

const MIGRATION_STEPS = [
  {
    id: 'create-new-google',
    title: '01. Create a fresh Google Account with hardware/app 2FA',
    detail: 'Set up your replacement Google Account and enable authenticator-based two-step verification.',
    kind: 'Manual step',
  },
  {
    id: 'download-archive',
    title: '02. Download your complete AccountArk JSON archive',
    detail: 'Export your decrypted records locally before importing contacts, calendar items, or bookmarks.',
    kind: 'Available now',
  },
  {
    id: 'import-contacts-calendar',
    title: '03. Re-import Contacts and Calendar events',
    detail: 'Use Google Contacts and Google Calendar import tools with your downloaded records.',
    kind: 'Available now (manual import)',
  },
  {
    id: 'restore-drive-mail',
    title: '04. Automated one-click Drive & Gmail restoration',
    detail: 'Direct API restoration of labels, Drive folders, and email threads to a target account.',
    kind: 'Planned future capability',
  },
];

export function RecoveryCentreView() {
  const {
    profile,
    decryptedItems,
    integrity,
    survivalScore,
    exportVaultArchive,
    unlockWithRecoveryCode,
    sessionMode,
  } = useVault();

  const [queryText, setQueryText] = useState('');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [verifyEmail, setVerifyEmail] = useState(profile?.email || '');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyStatus, setVerifyStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const searchResults = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return decryptedItems;
    return decryptedItems.filter((item) =>
      [item.payload.title, item.payload.subtitle, item.payload.summary, item.sourceService]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [decryptedItems, queryText]);

  const handleTestRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyStatus(null);
    try {
      await unlockWithRecoveryCode(verifyEmail, verifyCode);
      setVerifyStatus({
        type: 'success',
        text: 'Recovery code verified. Vault unlocked independently without Google.',
      });
      setVerifyCode('');
    } catch (err) {
      setVerifyStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Recovery code verification failed.',
      });
    }
  };

  const toggleChecklist = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Recovery Centre
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Verify cryptographic backup integrity, download recovered records, and migrate to a new
            Google Account.
          </p>
        </div>

        <button
          type="button"
          disabled={decryptedItems.length === 0}
          onClick={() => void exportVaultArchive()}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Download complete backup archive
        </button>
      </div>

      {/* Readiness Score + Integrity + Recovery Access */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Recovery-readiness score</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {survivalScore.totalScore}
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400 font-mono">/ 100</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            {profile?.recoveryCodeConfirmed
              ? 'Recovery code verified and stored as salted scrypt hash.'
              : 'Confirm your recovery code in Settings to maximize readiness.'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Backup integrity status</p>
          <div className="mt-1.5 flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <span className="font-mono tabular-nums">
              {integrity.verifiedCount} verified
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            {integrity.failedCount === 0
              ? 'All records passed AES-256-GCM authentication tag & SHA-256 checksum checks.'
              : `${integrity.failedCount} record(s) failed integrity verification.`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active recovery access</p>
          <div className="mt-1.5 flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
            <KeyRound className="h-5 w-5 text-[#2563EB] dark:text-blue-400" />
            <span>
              {sessionMode === 'recovery' ? 'Recovery Mode Active' : 'Independent Session'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Access works independently of Google sign-in at any time.
          </p>
        </div>
      </div>

      {/* Recovery-Code Verification / Unlock Form */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Recovery-code access & verification
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Test or re-authenticate your vault using your AccountArk email and one-time recovery code.
        </p>

        <form
          onSubmit={handleTestRecoveryCode}
          className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              AccountArk email
            </label>
            <input
              type="email"
              required
              value={verifyEmail}
              onChange={(e) => setVerifyEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              One-time recovery code
            </label>
            <input
              type="text"
              required
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="ARK-XXXX-XXXX-XXXX-XXXX"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              Verify
            </button>
          </div>
        </form>

        {verifyStatus && (
          <p
            className={`mt-3 text-xs font-medium ${
              verifyStatus.type === 'success'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {verifyStatus.text}
          </p>
        )}
      </div>

      {/* Search & Individual Item Downloads */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Search & download recovered items
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Download any individual record as a portable JSON file, or export the entire vault.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {searchResults.length} items available
          </span>
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Filter recovered items by keyword or service…"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg max-h-[340px] overflow-y-auto">
          {searchResults.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{item.payload.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {item.sourceService} · {formatDateShort(item.itemDate)} ·{' '}
                  <span className="font-mono">{formatBytes(item.sizeBytes)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void exportVaultArchive(item.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-[#0E1628] border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            </div>
          ))}
          {searchResults.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No recovered items match your search.
            </p>
          )}
        </div>
      </div>

      {/* Guided Migration Checklist */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Guided checklist: Moving data to a new Google Account
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Functional local exports are available immediately; automated cloud-to-cloud API
              restoration is marked as a future capability.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
          {MIGRATION_STEPS.map((step) => {
            const done = Boolean(checkedSteps[step.id]);
            const isFuture = step.kind.includes('Planned');
            return (
              <div key={step.id} className="py-4 flex items-start justify-between gap-4">
                <button
                  type="button"
                  onClick={() => toggleChecklist(step.id)}
                  className="flex items-start gap-3 text-left cursor-pointer"
                >
                  <span
                    className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1120]'
                    }`}
                  >
                    {done && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        done ? 'line-through text-slate-500 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{step.detail}</p>
                  </div>
                </button>
                <span
                  className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                    isFuture ? 'text-slate-500 dark:text-slate-400' : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {isFuture ? (
                    step.kind
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {step.kind}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
