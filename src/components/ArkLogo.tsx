export function ArkLogo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M18 3L5 8.5V17.5C5 25.4 10.55 31.95 18 34C25.45 31.95 31 25.4 31 17.5V8.5L18 3Z"
        className="fill-[#0F172A] dark:fill-[#1E293B] dark:stroke-slate-700"
        strokeWidth="1"
      />
      <path
        d="M10.5 21.5H25.5L23.5 25.5H12.5L10.5 21.5Z"
        fill="#2563EB"
      />
      <path
        d="M18 10L12.5 18.5H23.5L18 10Z"
        stroke="#F9F8F5"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateShort(iso: string): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return 'Not yet run';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
