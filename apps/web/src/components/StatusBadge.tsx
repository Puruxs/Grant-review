const STATUS_STYLES: Record<string, string> = {
  Submitted: 'bg-stone-100 text-stone-700 border-stone-200',
  Assigned: 'bg-sky-50 text-sky-800 border-sky-200',
  'Under Review': 'bg-amber-50 text-amber-800 border-amber-200',
  Decided: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const OUTCOME_STYLES: Record<string, string> = {
  Approved: 'bg-emerald-700 text-white border-emerald-700',
  Declined: 'bg-rose-50 text-rose-800 border-rose-200',
  Waitlisted: 'bg-indigo-50 text-indigo-800 border-indigo-200',
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_STYLES[status] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {status}
    </span>
  );
}

export function OutcomeBadge({ outcome }: { outcome?: string | null }) {
  if (!outcome) return null;
  const cls = OUTCOME_STYLES[outcome] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {outcome}
    </span>
  );
}
