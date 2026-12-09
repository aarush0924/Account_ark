import { useState } from 'react';
import {
  ArrowRight,
  KeyRound,
  Lock,
  Menu,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { ALL_SERVICES, type DecryptedVaultItem, type ServiceId } from '../types/accountark';
import { ArkLogo } from './ArkLogo';
import { EcosystemMap } from './EcosystemMap';
import { ThemeToggleButton } from './ThemeToggleButton';

const PREVIEW_ITEMS: DecryptedVaultItem[] = [
  {
    id: 'prev_1',
    ownerId: 'preview',
    sourceService: 'gmail',
    itemType: 'email',
    sizeBytes: 1840,
    itemDate: '2026-11-18T14:22:00Z',
    backupRunId: 'prev',
    isDemoData: true,
    checksum: 'sha256',
    payload: { title: 'Degree Audit', subtitle: '', summary: '', body: '', metadata: {}, tags: [] },
    sensitiveFindings: [],
    hasSensitiveData: false,
  },
  {
    id: 'prev_2',
    ownerId: 'preview',
    sourceService: 'drive',
    itemType: 'file',
    sizeBytes: 24500,
    itemDate: '2026-11-20T10:14:00Z',
    backupRunId: 'prev',
    isDemoData: true,
    checksum: 'sha256',
    payload: { title: 'Capstone Spec', subtitle: '', summary: '', body: '', metadata: {}, tags: [] },
    sensitiveFindings: [],
    hasSensitiveData: false,
  },
  {
    id: 'prev_3',
    ownerId: 'preview',
    sourceService: 'photos',
    itemType: 'photo',
    sizeBytes: 42000,
    itemDate: '2026-10-24T17:12:00Z',
    backupRunId: 'prev',
    isDemoData: true,
    checksum: 'sha256',
    payload: { title: 'Campus Quad', subtitle: '', summary: '', body: '', metadata: {}, tags: [] },
    sensitiveFindings: [],
    hasSensitiveData: false,
  },
  {
    id: 'prev_4',
    ownerId: 'preview',
    sourceService: 'contacts',
    itemType: 'contact',
    sizeBytes: 980,
    itemDate: '2026-10-02T12:00:00Z',
    backupRunId: 'prev',
    isDemoData: true,
    checksum: 'sha256',
    payload: { title: 'Dr. Marcus Chen', subtitle: '', summary: '', body: '', metadata: {}, tags: [] },
    sensitiveFindings: [],
    hasSensitiveData: false,
  },
  {
    id: 'prev_5',
    ownerId: 'preview',
    sourceService: 'calendar',
    itemType: 'event',
    sizeBytes: 1120,
    itemDate: '2026-12-14T10:00:00Z',
    backupRunId: 'prev',
    isDemoData: true,
    checksum: 'sha256',
    payload: { title: 'Thesis Defense', subtitle: '', summary: '', body: '', metadata: {}, tags: [] },
    sensitiveFindings: [],
    hasSensitiveData: false,
  },
  {
    id: 'prev_6',
    ownerId: 'preview',
    sourceService: 'youtube',
    itemType: 'video',
    sizeBytes: 1460,
    itemDate: '2026-11-16T21:00:00Z',
    backupRunId: 'prev',
    isDemoData: true,
    checksum: 'sha256',
    payload: { title: 'Systems Keynote', subtitle: '', summary: '', body: '', metadata: {}, tags: [] },
    sensitiveFindings: [],
    hasSensitiveData: false,
  },
  {
    id: 'prev_7',
    ownerId: 'preview',
    sourceService: 'maps',
    itemType: 'location',
    sizeBytes: 2140,
    itemDate: '2026-11-30T08:10:00Z',
    backupRunId: 'prev',
    isDemoData: true,
    checksum: 'sha256',
    payload: { title: 'Kyoto Saved Places', subtitle: '', summary: '', body: '', metadata: {}, tags: [] },
    sensitiveFindings: [],
    hasSensitiveData: false,
  },
  {
    id: 'prev_8',
    ownerId: 'preview',
    sourceService: 'chrome',
    itemType: 'bookmark',
    sizeBytes: 1320,
    itemDate: '2026-11-15T18:00:00Z',
    backupRunId: 'prev',
    isDemoData: true,
    checksum: 'sha256',
    payload: { title: 'NIST AES-GCM Spec', subtitle: '', summary: '', body: '', metadata: {}, tags: [] },
    sensitiveFindings: [],
    hasSensitiveData: false,
  },
];

interface LandingPageProps {
  onCreateArk: () => void;
  onTryDemo: () => Promise<void>;
  onOpenSignIn: () => void;
  onOpenRecovery: () => void;
  demoLoading: boolean;
}

export function LandingPage({
  onCreateArk,
  onTryDemo,
  onOpenSignIn,
  onOpenRecovery,
  demoLoading,
}: LandingPageProps) {
  const [previewLossMode, setPreviewLossMode] = useState(false);
  const [selectedPreviewService, setSelectedPreviewService] = useState<ServiceId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F9F8F5] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F9F8F5]/95 dark:bg-[#0B1120]/95 backdrop-blur-sm border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            <ArkLogo className="h-7 w-7 shrink-0" />
            <span>AccountArk</span>
          </a>

          {/* Zone 2: 4 single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#how-it-works"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How it works
            </a>
            <a
              href="#ecosystem-preview"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Ecosystem map
            </a>
            <a
              href="#security"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
            <button
              type="button"
              onClick={onOpenRecovery}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Recovery
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onCreateArk}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create your Ark
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] px-6 py-4 space-y-3">
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 dark:text-slate-200 py-1.5"
            >
              How it works
            </a>
            <a
              href="#ecosystem-preview"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 dark:text-slate-200 py-1.5"
            >
              Ecosystem map
            </a>
            <a
              href="#security"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 dark:text-slate-200 py-1.5"
            >
              Security
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenRecovery();
              }}
              className="block w-full text-left text-sm font-medium text-slate-700 dark:text-slate-200 py-1.5"
            >
              Recovery access
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onCreateArk();
              }}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-[#2563EB] rounded-lg"
            >
              Create your Ark
            </button>
          </div>
        )}
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-6 pt-14 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#2563EB] dark:text-blue-400">
                Independent Encrypted Digital Archive
              </p>
              <h1
                className="mt-3 font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Your account may disappear. Your digital life shouldn’t.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Years of university transcripts, flight confirmations, contacts, documents, and
                calendar history live inside a single Google Account. If that account is locked,
                suspended, or deleted, everything vanishes with it. AccountArk builds an independent
                AES-256-GCM encrypted vault you still control when Google access is gone.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onCreateArk}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Create your Ark
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={demoLoading}
                  onClick={() => void onTryDemo()}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-[#111A2E] border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {demoLoading ? 'Preparing demo vault…' : 'Try secure demo'}
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="hover:text-slate-900 dark:hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Sign in to existing Ark
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenRecovery}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Unlock with recovery code
                </button>
                <span aria-hidden="true">·</span>
                <ThemeToggleButton />
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden shadow-sm flex flex-col">
                <div className="relative flex-1 min-h-[280px] bg-slate-100 dark:bg-[#0E1628]">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/hero_vault_architecture_1796793228789.jpg"
                      alt="Precision matte-navy and brushed-titanium cryptographic security key module on limestone"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-slate-900 text-white">
                      <ShieldCheck className="h-12 w-12 text-blue-400 mb-3" />
                      <p className="text-sm font-medium">Independent AES-256-GCM Vault</p>
                    </div>
                  )}
                </div>
                <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>Isolated Email/Password Auth</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">AES-256-GCM + HKDF</span>
                  <span aria-hidden="true">·</span>
                  <span>One-Time Recovery Key</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Steps: Connect, Encrypt, Recover */}
        <section id="how-it-works" className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A2E] py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Three steps to separate your memory from one login
              </h2>
              <p className="mt-2.5 text-slate-600 dark:text-slate-300">
                Your Google Account acts strictly as a read-only source. Your AccountArk login,
                encryption keys, and recovery code remain completely independent.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
                <p className="text-sm font-mono text-[#2563EB] dark:text-blue-400 font-medium">01. Connect</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Link Google as a data source
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Create an AccountArk vault with your own email, password, and downloadable
                  recovery code. Then authorize read-only access to Gmail, Drive, Contacts, and
                  Calendar.
                </p>
              </div>

              <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
                <p className="text-sm font-mono text-[#2563EB] dark:text-blue-400 font-medium">02. Encrypt</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Normalize and seal on the server
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Every synced record is normalized, assigned a unique 96-bit initialization vector,
                  and encrypted with AES-256-GCM using a per-user key derived via HKDF-SHA256 before
                  saving to Firestore.
                </p>
              </div>

              <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
                <p className="text-sm font-mono text-[#2563EB] dark:text-blue-400 font-medium">03. Recover</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Search and export without Google
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Even if your Google Account is suspended or deleted, sign in with your recovery
                  code, search your private archive with automatic credential masking, and export
                  your records.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Ecosystem Map Preview */}
        <section id="ecosystem-preview" className="border-t border-slate-200/80 dark:border-slate-800 py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  Interactive ecosystem backup map
                </h2>
                <p className="mt-2 text-slate-600 dark:text-slate-300 max-w-2xl">
                  Inspect how each Google service feeds your vault—and test what happens when live
                  Google access disappears.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-lg self-start">
                <button
                  type="button"
                  onClick={() => setPreviewLossMode(false)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    !previewLossMode
                      ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Normal Connected State
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLossMode(true)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    previewLossMode
                      ? 'bg-rose-700 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Simulate Account Loss
                </button>
              </div>
            </div>

            {previewLossMode && (
              <div className="mb-6 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  <WifiOff className="h-5 w-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
                  <div>
                    <p className="text-sm font-semibold text-rose-950 dark:text-rose-100">
                      Google access lost. Your AccountArk remains available.
                    </p>
                    <p className="text-xs text-rose-800 dark:text-rose-200">
                      All 8 archived service nodes stay encrypted, searchable, and exportable inside
                      your independent vault.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={demoLoading}
                  onClick={() => void onTryDemo()}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Live Demo Vault
                </button>
              </div>
            )}

            <EcosystemMap
              items={PREVIEW_ITEMS}
              selectedServices={ALL_SERVICES.map((s) => s.id)}
              googleConnected={!previewLossMode}
              googleTokenAvailable={!previewLossMode}
              connectedGoogleEmail="elena.vance.work@gmail.example"
              lastBackupAt="2026-12-08T18:30:00Z"
              accountLossSimulated={previewLossMode}
              isDemoSession={false}
              onSelectService={(svc) => setSelectedPreviewService(svc)}
            />

            {selectedPreviewService && (
              <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {ALL_SERVICES.find((s) => s.id === selectedPreviewService)?.name} Node Selected
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {ALL_SERVICES.find((s) => s.id === selectedPreviewService)?.description}. Launch
                    the interactive demo vault to search and export records inside this service.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={demoLoading}
                  onClick={() => void onTryDemo()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore in Demo Vault
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Security & Privacy + Connector Transparency */}
        <section id="security" className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A2E] py-20">
          <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-6">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Built for zero-leak privacy and cryptographic independence
              </h2>
              <p className="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
                Every user vault is strictly isolated by AccountArk user ID in Firebase security
                rules. There are no public profiles, no shared links, and no plaintext recovery
                codes stored on disk or in Firestore.
              </p>

              <dl className="mt-8 space-y-5 border-t border-slate-200 dark:border-slate-800 pt-6">
                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-[#2563EB] dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Server-side AES-256-GCM with per-user HKDF keys
                    </dt>
                    <dd className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                      Master key stays strictly in server environment secrets. Each item gets a
                      unique 12-byte IV, GCM authentication tag, and SHA-256 integrity checksum.
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <KeyRound className="h-5 w-5 text-[#2563EB] dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Salted scrypt recovery codes & rate-limited unlock
                    </dt>
                    <dd className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                      Recovery codes are shown once for download and discarded. Unlocking is
                      protected against brute-force attempts and requires no Google login.
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <ShieldCheck className="h-5 w-5 text-[#2563EB] dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Automatic sensitive-data masking
                    </dt>
                    <dd className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                      Passwords, API keys, auth tokens, payment card digits, and government IDs are
                      automatically masked in search previews until explicitly revealed by the owner.
                    </dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F9F8F5] dark:bg-[#0B1120] p-6">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Real Workspace APIs vs. Demo Connectors
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                  AccountArk clearly distinguishes live Google Workspace permissions from simulated
                  consumer services.
                </p>

                <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                  {ALL_SERVICES.map((svc) => (
                    <div
                      key={svc.id}
                      className="py-3 flex items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">{svc.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{svc.description}</p>
                      </div>
                      <span
                        className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                          svc.connectorKind === 'live'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-blue-700 dark:text-blue-400'
                        }`}
                      >
                        {svc.connectorKind === 'live' ? 'Real Google API' : 'Demo connector'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 bg-[#F9F8F5] dark:bg-[#0B1120]">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <ArkLogo className="h-5 w-5" />
            <span className="font-medium text-slate-700 dark:text-slate-200">AccountArk</span>
            <span aria-hidden="true">·</span>
            <span>Private encrypted digital archive</span>
          </div>
          <div className="flex items-center gap-5">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={onCreateArk}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Create your Ark
            </button>
            <button
              type="button"
              onClick={onOpenRecovery}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Recovery mode
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
