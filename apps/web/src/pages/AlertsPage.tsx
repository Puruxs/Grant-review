import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellOff, BellRing, CalendarClock, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';

interface AlertItem {
  assignmentId: number;
  applicationId: number;
  applicantOrganization: string;
  fundingRound: string;
  applicationStatus: string;
  reviewerName: string;
  reviewerEmail: string;
  dueDate: string;
  dismissed: boolean;
}

interface AlertsResponse {
  activeCount: number;
  totalOverdueCount: number;
  items: AlertItem[];
}

export function AlertsPage() {
  const { setAlertCount } = useAuth();
  const [includeDismissed, setIncludeDismissed] = useState(false);
  const [data, setData] = useState<AlertsResponse>({
    activeCount: 0,
    totalOverdueCount: 0,
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<AlertsResponse>(`/alerts?includeDismissed=${includeDismissed}`);
      setData(res);
      setAlertCount(res.activeCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts.');
    } finally {
      setLoading(false);
    }
  }, [includeDismissed, setAlertCount]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleDismiss = async (assignmentId: number) => {
    try {
      await apiRequest(`/alerts/${assignmentId}/dismiss`, { method: 'POST' });
      await loadAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to dismiss alert.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-display text-stone-900">Overdue Review Alerts</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Assignments past their due date without a completed review. Dismissed alerts reappear
            if the due date changes and passes again before completion.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 px-3 py-2 rounded-lg bg-white border border-stone-200 cursor-pointer self-start sm:self-auto">
          <input
            type="checkbox"
            checked={includeDismissed}
            onChange={(e) => setIncludeDismissed(e.target.checked)}
            className="rounded border-stone-300 text-emerald-700"
          />
          Show dismissed alerts ({data.totalOverdueCount - data.activeCount})
        </label>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500">Checking overdue reviews...</div>
      ) : data.items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
          <div className="text-lg font-display text-stone-900">No active overdue alerts</div>
          <p className="text-xs text-stone-500">
            All overdue review assignments have been completed or dismissed for their current due
            dates.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((item) => (
            <div
              key={item.assignmentId}
              className={`bg-white rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                item.dismissed ? 'border-stone-200 opacity-75' : 'border-rose-200'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {item.dismissed ? (
                    <BellOff className="w-4 h-4 text-stone-400" />
                  ) : (
                    <BellRing className="w-4 h-4 text-rose-600" />
                  )}
                  <Link
                    to={`/applications/${item.applicationId}`}
                    className="font-semibold text-stone-900 hover:text-emerald-800"
                  >
                    {item.applicantOrganization}
                  </Link>
                  <StatusBadge status={item.applicationStatus} />
                  {item.dismissed && (
                    <span className="px-2 py-0.5 rounded bg-stone-100 text-stone-600 text-[11px] font-medium">
                      Dismissed for {item.dueDate}
                    </span>
                  )}
                </div>

                <div className="text-xs text-stone-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    Reviewer: <strong>{item.reviewerName}</strong> ({item.reviewerEmail})
                  </span>
                  <span>·</span>
                  <span>{item.fundingRound}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 text-xs font-mono-num font-semibold">
                  <CalendarClock className="w-3.5 h-3.5" />
                  Due {item.dueDate}
                </span>

                {!item.dismissed && (
                  <button
                    type="button"
                    onClick={() => handleDismiss(item.assignmentId)}
                    className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700 cursor-pointer"
                  >
                    Dismiss
                  </button>
                )}

                <Link
                  to={`/applications/${item.applicationId}`}
                  className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium"
                >
                  Inspect
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
