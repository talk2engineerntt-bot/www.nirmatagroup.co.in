export function Mark({ className }: { className?: string }) {
  return <img src="/brand/mark.png" alt="" width={36} height={36} decoding="async" className={className} />;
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
          <span className="hidden text-xs font-medium text-muted sm:block">
            Engineers, Contractors & Legal Advisors
          </span>
        )}
      </span>
    </span>
  );
}
