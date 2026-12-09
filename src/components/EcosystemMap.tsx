import {
  AlertTriangle,
  Bookmark,
  Calendar,
  CheckCircle2,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Mail,
  MapPin,
  PlaySquare,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import {
  ALL_SERVICES,
  type ConnectorStatus,
  type DecryptedVaultItem,
  type ServiceId,
} from '../types/accountark';
import { formatBytes, formatDateShort } from './ArkLogo';

const SERVICE_ICONS: Record<ServiceId, typeof Mail> = {
  gmail: Mail,
  drive: HardDrive,
  photos: ImageIcon,
  contacts: Users,
  calendar: Calendar,
  youtube: PlaySquare,
  maps: MapPin,
  chrome: Bookmark,
};

// Coordinates around a 760x440 canvas for desktop radial layout
const NODE_POSITIONS: Record<ServiceId, { x: number; y: number }> = {
  gmail: { x: 115, y: 74 },
  drive: { x: 380, y: 46 },
  photos: { x: 645, y: 74 },
  contacts: { x: 86, y: 220 },
  calendar: { x: 674, y: 220 },
  youtube: { x: 115, y: 366 },
  maps: { x: 380, y: 394 },
  chrome: { x: 645, y: 366 },
};

export interface EcosystemMapProps {
  items: DecryptedVaultItem[];
  selectedServices: ServiceId[];
  googleConnected: boolean;
  googleTokenAvailable: boolean;
  connectedGoogleEmail?: string;
  lastBackupAt?: string;
  accountLossSimulated: boolean;
  isDemoSession: boolean;
  onSelectService: (service: ServiceId) => void;
}

export function EcosystemMap({
  items,
  selectedServices,
  googleConnected,
  googleTokenAvailable,
  connectedGoogleEmail,
  lastBackupAt,
  accountLossSimulated,
  isDemoSession,
  onSelectService,
}: EcosystemMapProps) {
  const getServiceStats = (serviceId: ServiceId) => {
    const serviceItems = items.filter((i) => i.sourceService === serviceId);
    const totalSize = serviceItems.reduce((sum, i) => sum + i.sizeBytes, 0);
    const descriptor = ALL_SERVICES.find((s) => s.id === serviceId)!;
    const isSelected = selectedServices.includes(serviceId);
    const hasOnlyDemo = serviceItems.length > 0 && serviceItems.every((i) => i.isDemoData);

    let status: ConnectorStatus = 'unavailable';
    if (accountLossSimulated) {
      status = 'unavailable';
    } else if (!isSelected) {
      status = 'warning';
    } else if (descriptor.connectorKind === 'demo' || isDemoSession || hasOnlyDemo) {
      status = 'demo';
    } else if (googleConnected && googleTokenAvailable) {
      status = 'connected';
    } else if (googleConnected && !googleTokenAvailable) {
      status = 'warning';
    } else {
      status = serviceItems.length > 0 ? 'demo' : 'unavailable';
    }

    return {
      count: serviceItems.length,
      totalSize,
      status,
      descriptor,
      isSelected,
    };
  };

  const renderStatusLabel = (status: ConnectorStatus) => {
    if (status === 'connected') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          Connected
        </span>
      );
    }
    if (status === 'demo') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400">
          <ShieldCheck className="h-3 w-3 shrink-0" />
          Demo connector
        </span>
      );
    }
    if (status === 'warning') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          Re-auth / paused
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 dark:text-rose-400">
        <WifiOff className="h-3 w-3 shrink-0" />
        Unavailable
      </span>
    );
  };

  return (
    <div className="w-full">
      {/* Desktop Radial Map */}
      <div className="hidden lg:block relative w-full h-[460px] bg-[#FDFCF9] dark:bg-[#0E1628] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <svg
          viewBox="0 0 760 440"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {ALL_SERVICES.map((svc) => {
            const pos = NODE_POSITIONS[svc.id];
            const stats = getServiceStats(svc.id);
            const isBroken = accountLossSimulated || stats.status === 'unavailable';
            const isDemo = stats.status === 'demo';
            return (
              <g key={svc.id}>
                <line
                  x1={380}
                  y1={220}
                  x2={pos.x}
                  y2={pos.y}
                  stroke={
                    isBroken
                      ? '#E11D48'
                      : isDemo
                        ? '#60A5FA'
                        : stats.status === 'connected'
                          ? '#2563EB'
                          : '#94A3B8'
                  }
                  strokeWidth={isBroken ? 1.5 : 1.75}
                  strokeDasharray={isBroken ? '5 5' : isDemo ? '3 3' : undefined}
                  strokeOpacity={isBroken ? 0.6 : 0.75}
                />
                {accountLossSimulated && stats.count > 0 && (
                  <circle
                    cx={(380 + pos.x) / 2}
                    cy={(220 + pos.y) / 2}
                    r={4}
                    fill="#E11D48"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Center Hub: My Google Account */}
        <div
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[230px] rounded-xl border p-4 text-center transition-colors duration-200 bg-white dark:bg-[#111A2E] ${
            accountLossSimulated
              ? 'border-rose-300 dark:border-rose-800 shadow-sm'
              : 'border-slate-300 dark:border-slate-700 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {accountLossSimulated ? (
              <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-medium">
                <WifiOff className="h-3.5 w-3.5" />
                Live Source Disconnected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Lock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Source Ecosystem
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">
            My Google Account
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {accountLossSimulated
              ? 'Account suspended / lost'
              : connectedGoogleEmail || 'Demo Google Workspace'}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            <span>Vault: Active</span>
            <span className="text-blue-700 dark:text-blue-400 font-medium">AES-256-GCM</span>
          </div>
        </div>

        {/* 8 Surrounding Service Nodes */}
        {ALL_SERVICES.map((svc) => {
          const Icon = SERVICE_ICONS[svc.id];
          const stats = getServiceStats(svc.id);
          const pos = NODE_POSITIONS[svc.id];
          const leftPct = (pos.x / 760) * 100;
          const topPct = (pos.y / 440) * 100;

          return (
            <button
              key={svc.id}
              type="button"
              onClick={() => onSelectService(svc.id)}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className={`-translate-x-1/2 -translate-y-1/2 absolute w-[184px] text-left rounded-xl border bg-white dark:bg-[#111A2E] p-3 transition-all duration-150 hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-blue-600 cursor-pointer ${
                accountLossSimulated && stats.count > 0
                  ? 'border-slate-300 dark:border-slate-700'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="h-4 w-4 text-slate-700 dark:text-slate-300 shrink-0" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {svc.name}
                  </span>
                </div>
                <Lock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-label="AES-256-GCM encrypted" />
              </div>

              <div className="mt-1.5">{renderStatusLabel(stats.status)}</div>

              <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>{stats.count} items</span>
                <span>{formatBytes(stats.totalSize)}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
                <span>{lastBackupAt ? formatDateShort(lastBackupAt) : 'Not backed up'}</span>
                <span>{stats.count > 0 ? 'Encrypted' : 'Empty'}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tablet / Mobile Responsive Grid */}
      <div className="lg:hidden space-y-3">
        <div
          className={`rounded-xl border bg-white dark:bg-[#111A2E] p-4 ${
            accountLossSimulated ? 'border-rose-300 dark:border-rose-800' : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {accountLossSimulated ? 'Google access lost' : 'Source Ecosystem'}
              </p>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                My Google Account
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {accountLossSimulated
                  ? 'Google connector unavailable · AccountArk vault intact'
                  : connectedGoogleEmail || 'Demo Google Workspace'}
              </p>
            </div>
            <span className="text-xs font-mono text-blue-700 dark:text-blue-400 font-medium whitespace-nowrap">
              AES-256-GCM
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ALL_SERVICES.map((svc) => {
            const Icon = SERVICE_ICONS[svc.id];
            const stats = getServiceStats(svc.id);
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => onSelectService(svc.id)}
                className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-3.5 hover:border-blue-500 dark:hover:border-blue-400 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-slate-700 dark:text-slate-300 shrink-0" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{svc.name}</span>
                  </div>
                  {renderStatusLabel(stats.status)}
                </div>
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>{stats.count} items · {formatBytes(stats.totalSize)}</span>
                  <span className="text-blue-700 dark:text-blue-400">AES-256-GCM</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
