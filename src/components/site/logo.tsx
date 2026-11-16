export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path fill="var(--color-navy)" d="M5.2 5.4 15.4 14.8V26.6H5.2Z" />
      <path fill="var(--color-mark)" d="M17.3 5.4h9.5v17L17.3 14.2Z" />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Mark className="h-9 w-9 shrink-0" />
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-lg font-semibold tracking-tight text-navy">
          Nirmata Group
        </span>
        {compact ? null : (
          <span className="block text-xs font-medium text-muted">
            Engineers, Contractors & Legal Advisors
          </span>
        )}
      </span>
    </span>
  );
}
