import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Lock,
  Mail,
  MapPin,
  PlaySquare,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import {
  ALL_SERVICES,
  type DecryptedVaultItem,
  type ItemType,
  type ServiceId,
} from '../types/accountark';
import { formatBytes, formatDateShort } from './ArkLogo';

const ITEM_ICONS: Record<ItemType, typeof Mail> = {
  email: Mail,
  file: HardDrive,
  contact: Users,
  event: Calendar,
  photo: ImageIcon,
  video: PlaySquare,
  location: MapPin,
  bookmark: Bookmark,
};

interface PrivateArchiveViewProps {
  initialServiceFilter: ServiceId | 'all';
  onClearServiceFilter: () => void;
}

export function PrivateArchiveView({
  initialServiceFilter,
  onClearServiceFilter,
}: PrivateArchiveViewProps) {
  const {
    decryptedItems,
    loading,
    errorMessage,
    revealSensitiveItem,
    hideSensitiveItems,
    exportVaultArchive,
    runManualBackup,
    accountLossSimulated,
  } = useVault();

  const [queryText, setQueryText] = useState('');
  const [serviceFilter, setServiceFilter] = useState<ServiceId | 'all'>(initialServiceFilter);
  const [typeFilter, setTypeFilter] = useState<ItemType | 'all'>('all');
  const [dateRange, setDateRange] = useState<'all' | '30d' | '90d' | '1y'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialServiceFilter !== 'all') {
      setServiceFilter(initialServiceFilter);
    }
  }, [initialServiceFilter]);

  const activeService = serviceFilter;

  const filteredItems = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const now = Date.now();
    const maxAgeMs =
      dateRange === '30d'
        ? 30 * 86400000
        : dateRange === '90d'
          ? 90 * 86400000
          : dateRange === '1y'
            ? 365 * 86400000
            : null;

    const list = decryptedItems.filter((item) => {
      if (activeService !== 'all' && item.sourceService !== activeService) return false;
      if (typeFilter !== 'all' && item.itemType !== typeFilter) return false;
      if (maxAgeMs) {
        const ts = new Date(item.itemDate).getTime();
        if (!Number.isNaN(ts) && now - ts > maxAgeMs) return false;
      }
      if (q) {
        const haystack = [
          item.payload.title,
          item.payload.subtitle,
          item.payload.summary,
          item.payload.body,
          item.sourceService,
          ...item.payload.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const ta = new Date(a.itemDate).getTime() || 0;
      const tb = new Date(b.itemDate).getTime() || 0;
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });

    return list;
  }, [activeService, dateRange, decryptedItems, queryText, sortOrder, typeFilter]);

  const selectedItem: DecryptedVaultItem | null = useMemo(
    () => decryptedItems.find((i) => i.id === selectedItemId) || null,
    [decryptedItems, selectedItemId]
  );

  const handleToggleReveal = async (itemId: string) => {
    if (!revealedIds[itemId]) {
      await revealSensitiveItem(itemId);
      setRevealedIds({ [itemId]: true });
    } else {
      await hideSensitiveItems();
      setRevealedIds({});
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Private Archive
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {accountLossSimulated
              ? 'Google access is lost, but your AES-256-GCM decrypted archive remains searchable below.'
              : 'Private keyword search across your encrypted records. Sensitive tokens and passwords are masked by default.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void exportVaultArchive()}
          disabled={decryptedItems.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-[#111A2E] border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export filtered vault
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-900 dark:text-rose-200">
          {errorMessage}
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search emails, files, contacts, flights, bookmarks…"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ItemType | 'all')}
              aria-label="Filter by item type"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value="all">All types</option>
              <option value="email">Emails</option>
              <option value="file">Drive files</option>
              <option value="contact">Contacts</option>
              <option value="event">Calendar events</option>
              <option value="photo">Photos</option>
              <option value="video">YouTube</option>
              <option value="location">Maps</option>
              <option value="bookmark">Bookmarks</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
              aria-label="Filter by date range"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value="all">Any date</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="1y">Past year</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
              aria-label="Sort order"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>

          <div className="md:col-span-1 flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 rounded-lg border cursor-pointer ${
                viewMode === 'grid'
                  ? 'border-slate-900 dark:border-blue-500 bg-slate-900 dark:bg-[#2563EB] text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-2 rounded-lg border cursor-pointer ${
                viewMode === 'list'
                  ? 'border-slate-900 dark:border-blue-500 bg-slate-900 dark:bg-[#2563EB] text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Service Filter Segmented Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setServiceFilter('all');
              onClearServiceFilter();
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              activeService === 'all'
                ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All ({decryptedItems.length})
          </button>
          {ALL_SERVICES.map((svc) => {
            const count = decryptedItems.filter((i) => i.sourceService === svc.id).length;
            const active = activeService === svc.id;
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => {
                  setServiceFilter(svc.id);
                  onClearServiceFilter();
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {svc.name} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 space-y-3 animate-pulse"
            >
              <div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-12 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && filteredItems.length === 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-12 text-center">
          <Lock className="h-8 w-8 text-slate-400 dark:text-slate-500 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {decryptedItems.length === 0
              ? 'Your encrypted archive is empty'
              : 'No archived items match your filters'}
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            {decryptedItems.length === 0
              ? 'Run a manual backup from your Dashboard to normalize and encrypt your Google ecosystem records.'
              : 'Try clearing the keyword search or switching the service filter back to All.'}
          </p>
          {decryptedItems.length === 0 && !accountLossSimulated && (
            <button
              type="button"
              onClick={() => void runManualBackup()}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
            >
              Run first backup
            </button>
          )}
        </div>
      )}

      {/* Grid or List View */}
      {!loading && filteredItems.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const Icon = ITEM_ICONS[item.itemType];
            const serviceLabel =
              ALL_SERVICES.find((s) => s.id === item.sourceService)?.name || item.sourceService;
            return (
              <article
                key={item.id}
                onClick={() => setSelectedItemId(item.id)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 hover:border-blue-500 dark:hover:border-blue-400 transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                      <Icon className="h-3.5 w-3.5 text-[#2563EB] dark:text-blue-400" />
                      {serviceLabel}
                    </span>
                    <span>
                      {item.isDemoData ? 'Demo connector' : 'Verified sync'}
                    </span>
                  </div>

                  {item.payload.imageUrl && !brokenImages[item.id] && (
                    <div className="mt-3 aspect-[4/3] w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-[#0E1628] border border-slate-200 dark:border-slate-800">
                      <img
                        src={item.payload.imageUrl}
                        alt={item.payload.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                    {item.payload.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">{item.payload.subtitle}</p>
                  <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                    {item.payload.summary}
                  </p>

                  {item.hasSensitiveData && (
                    <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      Sensitive values masked ({item.sensitiveFindings.length})
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>{formatDateShort(item.itemDate)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.itemType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(item.sizeBytes)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && filteredItems.length > 0 && viewMode === 'list' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F9F8F5] dark:bg-[#162138] border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Title</th>
                <th className="px-5 py-3 font-medium">Service</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium text-right">Size</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedItemId(item.id)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100 max-w-md truncate">
                    {item.payload.title}
                    {item.hasSensitiveData && (
                      <span className="ml-2 text-xs text-amber-700 dark:text-amber-400 font-normal">
                        · Masked secrets
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300 capitalize">{item.sourceService}</td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300 capitalize">{item.itemType}</td>
                  <td className="px-5 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs tabular-nums whitespace-nowrap">
                    {formatDateShort(item.itemDate)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    {formatBytes(item.sizeBytes)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Inspector Drawer / Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setSelectedItemId(null)}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] shadow-xl max-h-[88vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {selectedItem.sourceService.toUpperCase()} · {selectedItem.itemType} ·{' '}
                  {selectedItem.isDemoData ? 'Demo connector' : 'Real Google API'}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {selectedItem.payload.title}
                </h2>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{selectedItem.payload.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItemId(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            {selectedItem.payload.imageUrl && !brokenImages[selectedItem.id] && (
              <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0E1628]">
                <img
                  src={selectedItem.payload.imageUrl}
                  alt={selectedItem.payload.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-72 object-cover"
                />
              </div>
            )}

            {selectedItem.hasSensitiveData && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-amber-950 dark:text-amber-200">
                    Sensitive data protection active
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                    Detected {selectedItem.sensitiveFindings.length} credential/ID pattern(s) (
                    {selectedItem.sensitiveFindings.map((f) => f.category).join(', ')}). Masked in
                    previews by default.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleReveal(selectedItem.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-950 dark:text-amber-100 bg-white dark:bg-[#0E1628] border border-amber-300 dark:border-amber-800 rounded-lg hover:bg-amber-100/50 dark:hover:bg-amber-950/70 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {revealedIds[selectedItem.id] ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide values
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Reveal sensitive values
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F9F8F5] dark:bg-[#0B1120] p-4">
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {selectedItem.payload.body}
              </pre>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono">
                SHA-256: {selectedItem.checksum.slice(0, 16)}… · {formatBytes(selectedItem.sizeBytes)}
              </span>
              <button
                type="button"
                onClick={() => void exportVaultArchive(selectedItem.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download item JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
