import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  FolderOpen,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, formatCurrency } from '../api/client.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';

interface DashboardData {
  headlines: {
    openApplications: number;
    overdueApplications: number;
    readyForDecision: number;
    amountRequestedThisMonth: string;
    currentMonth: string;
  };
  byStatus: Array<{ status: string; count: number; amountRequested: string }>;
  byRound: Array<{ fundingRound: string; count: number; amountRequested: string }>;
  decidedPerWeek: Array<{ weekStart: string; weekEnd: string; label: string; count: number }>;
  reviewers: Array<{
    id: number;
    name: string;
    email: string;
    activeAssignments: number;
    maxAssignments: number;
    completedReviews: number;
  }>;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isPO = user?.role === 'program_officer';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest<DashboardData>('/dashboard');
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-stone-500">
        Loading foundation metrics...
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
        {error || 'No dashboard data available.'}
      </div>
    );
  }

  const { headlines, byStatus, byRound, decidedPerWeek, reviewers } = data;
  const totalStatusCount = Math.max(
    1,
    byStatus.reduce((acc, s) => acc + s.count, 0)
  );
  const maxRoundAmount = Math.max(
    1,
    ...byRound.map((r) => Number(r.amountRequested) || 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-3xl font-display text-stone-900">
            {isPO ? 'Grant Portfolio Overview' : 'My Review Workload'}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {isPO
              ? 'Live status across open funding rounds, review progress, and monthly commitments.'
              : 'Summary of applications currently assigned to you for independent review.'}
          </p>
        </div>
        <Link
          to="/applications"
          className="inline-flex items-center px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium transition-colors self-start sm:self-auto"
        >
          {isPO ? 'Browse All Applications' : 'Open My Assignments'}
        </Link>
      </div>

      {/* Headline KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          to="/applications"
          className="bg-white rounded-xl border border-stone-200 p-5 hover:border-emerald-600 transition-colors"
        >
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase tracking-wider">
            <span>Open Applications</span>
            <FolderOpen className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-3xl font-semibold text-stone-900 font-mono-num">
            {headlines.openApplications}
          </div>
          <div className="mt-1 text-xs text-stone-500">Submitted, Assigned, or Under Review</div>
        </Link>

        <Link
          to={isPO ? '/alerts' : '/applications?overdue=true'}
          className="bg-white rounded-xl border border-stone-200 p-5 hover:border-rose-500 transition-colors"
        >
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase tracking-wider">
            <span>Overdue for Review</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                headlines.overdueApplications > 0 ? 'text-rose-600' : 'text-stone-400'
              }`}
            />
          </div>
          <div
            className={`mt-2 text-3xl font-semibold font-mono-num ${
              headlines.overdueApplications > 0 ? 'text-rose-700' : 'text-stone-900'
            }`}
          >
            {headlines.overdueApplications}
          </div>
          <div className="mt-1 text-xs text-stone-500">
            Past review due date without completion
          </div>
        </Link>

        <Link
          to="/applications?status=Under+Review"
          className="bg-white rounded-xl border border-stone-200 p-5 hover:border-emerald-600 transition-colors"
        >
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase tracking-wider">
            <span>Ready for Decision</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-3xl font-semibold text-emerald-800 font-mono-num">
            {headlines.readyForDecision}
          </div>
          <div className="mt-1 text-xs text-stone-500">3+ completed reviews recorded</div>
        </Link>

        <div className="bg-white rounded-xl border border-stone-200 p-5">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase tracking-wider">
            <span>Requested This Month</span>
            <DollarSign className="w-4 h-4 text-amber-700" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-semibold text-stone-900 font-mono-num">
            {formatCurrency(headlines.amountRequestedThisMonth)}
          </div>
          <div className="mt-1 text-xs text-stone-500 font-mono-num">
            Period: {headlines.currentMonth}
          </div>
        </div>
      </div>

      {/* 8-week Recharts bar chart + Status breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-display text-stone-900">
                Applications Decided per Week
              </h2>
              <p className="text-xs text-stone-500">Last 8 weeks (Monday–Sunday buckets)</p>
            </div>
            <Clock className="w-4 h-4 text-stone-400" />
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={decidedPerWeek} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#57534e' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#57534e' }} />
                <Tooltip
                  formatter={(value: number) => [`${value} decided`, 'Applications']}
                  labelFormatter={(label) => `Week of ${label}`}
                />
                <Bar dataKey="count" fill="#065f46" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
          <h2 className="text-xl font-display text-stone-900 mb-1">By Status</h2>
          <p className="text-xs text-stone-500 mb-5">Distribution across lifecycle stages</p>
          <div className="space-y-4">
            {byStatus.map((row) => {
              const pct = Math.round((row.count / totalStatusCount) * 100);
              return (
                <div key={row.status}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <StatusBadge status={row.status} />
                    <div className="text-right font-mono-num text-xs">
                      <span className="font-semibold text-stone-900">{row.count}</span>
                      <span className="text-stone-400 mx-1">·</span>
                      <span className="text-stone-600">{formatCurrency(row.amountRequested)}</span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-emerald-700 rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Funding Rounds + Reviewer Capacity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
          <h2 className="text-xl font-display text-stone-900 mb-1">By Funding Round</h2>
          <p className="text-xs text-stone-500 mb-4">Total requested and volume per round</p>
          {byRound.length === 0 ? (
            <p className="text-sm text-stone-500">No applications found.</p>
          ) : (
            <div className="space-y-4">
              {byRound.map((round) => {
                const pct = Math.max(
                  6,
                  Math.round(((Number(round.amountRequested) || 0) / maxRoundAmount) * 100)
                );
                return (
                  <div key={round.fundingRound} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <Link
                        to={`/applications?fundingRound=${encodeURIComponent(round.fundingRound)}`}
                        className="font-medium text-stone-900 hover:text-emerald-800 truncate"
                      >
                        {round.fundingRound}
                      </Link>
                      <span className="text-xs font-mono-num text-stone-600 shrink-0">
                        {round.count} apps · {formatCurrency(round.amountRequested)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-stone-700 rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {isPO && (
          <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-display text-stone-900">Reviewer Capacity</h2>
                <p className="text-xs text-stone-500">
                  Max 5 active (uncompleted) assignments per reviewer
                </p>
              </div>
              <Users className="w-4 h-4 text-stone-400" />
            </div>
            <div className="divide-y divide-stone-100">
              {reviewers.map((rev) => {
                const atLimit = rev.activeAssignments >= rev.maxAssignments;
                return (
                  <div
                    key={rev.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-stone-900 truncate">{rev.name}</div>
                      <div className="text-xs text-stone-500 truncate">{rev.email}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono-num text-xs">
                      <span className="text-stone-500">{rev.completedReviews} done</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          atLimit
                            ? 'bg-rose-100 text-rose-800'
                            : rev.activeAssignments >= 4
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {rev.activeAssignments} / {rev.maxAssignments} active
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
