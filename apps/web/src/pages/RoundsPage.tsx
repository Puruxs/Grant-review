import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, Users, XCircle } from 'lucide-react';
import {
  addDaysIso,
  apiRequest,
  downloadCsv,
  type UserSummary,
} from '../api/client.ts';
import { useAuth } from '../auth/AuthContext.tsx';

interface BulkReport {
  fundingRound: string;
  dueDate: string;
  applicationsCount: number;
  reviewersCount: number;
  succeededCount: number;
  refusedCount: number;
  report: Array<{
    applicationId: number;
    applicantOrganization: string;
    reviewerId: number;
    reviewerName: string;
    status: 'succeeded' | 'refused';
    reason: string | null;
  }>;
}

export function RoundsPage() {
  const { refreshAlerts } = useAuth();
  const [rounds, setRounds] = useState<Array<{ name: string; applicationCount: number }>>([]);
  const [reviewers, setReviewers] = useState<UserSummary[]>([]);
  const [selectedRound, setSelectedRound] = useState('');
  const [exportRound, setExportRound] = useState('');
  const [selectedReviewerIds, setSelectedReviewerIds] = useState<number[]>([]);
  const [dueDate, setDueDate] = useState(addDaysIso(14));

  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<BulkReport | null>(null);

  const loadData = async () => {
    try {
      const [roundsRes, revRes] = await Promise.all([
        apiRequest<{ rounds: Array<{ name: string; applicationCount: number }> }>(
          '/applications/rounds'
        ),
        apiRequest<{ users: UserSummary[] }>('/auth/users?role=reviewer'),
      ]);
      const rList = roundsRes.rounds || [];
      setRounds(rList);
      setReviewers(revRes.users || []);
      if (rList.length) {
        setSelectedRound((prev) => prev || rList[0].name);
        setExportRound((prev) => prev || rList[0].name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rounds.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleReviewer = (id: number) => {
    setSelectedReviewerIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAssign = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setReport(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<BulkReport>('/rounds/bulk-assign', {
        method: 'POST',
        body: {
          fundingRound: selectedRound,
          reviewerIds: selectedReviewerIds,
          dueDate,
        },
      });
      setReport(res);
      await loadData();
      await refreshAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk assignment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    if (!exportRound) return;
    setError('');
    setExporting(true);
    try {
      const slug = exportRound.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await downloadCsv(
        `/rounds/export?fundingRound=${encodeURIComponent(exportRound)}`,
        `completed-reviews-${slug}.csv`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display text-stone-900">Bulk Assignment & Round Export</h1>
        <p className="text-sm text-stone-500 mt-0.5">
          Assign multiple reviewers across an entire funding round in one action, or export
          completed scores by criterion.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-700" />
            <h2 className="text-2xl font-display text-stone-900">Bulk Assign Reviewers</h2>
          </div>

          <form onSubmit={handleBulkAssign} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Funding Round
                </label>
                <select
                  value={selectedRound}
                  onChange={(e) => setSelectedRound(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                >
                  {rounds.map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.name} ({r.applicationCount} apps)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Review Due Date
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-2">
                Select Reviewers to Assign
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {reviewers.map((rev) => {
                  const checked = selectedReviewerIds.includes(rev.id);
                  const activeCount = rev.activeAssignments ?? 0;
                  const maxCount = rev.maxAssignments ?? 5;
                  const atLimit = activeCount >= maxCount;
                  return (
                    <label
                      key={rev.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        checked
                          ? 'border-emerald-700 bg-emerald-50/50'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleReviewer(rev.id)}
                          className="rounded border-stone-300 text-emerald-700"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-stone-900 truncate">
                            {rev.name}
                          </div>
                          <div className="text-xs text-stone-500 truncate">{rev.email}</div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono-num px-2 py-0.5 rounded-full shrink-0 ${
                          atLimit
                            ? 'bg-rose-100 text-rose-800 font-semibold'
                            : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        {activeCount}/{maxCount}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-stone-500">
                Conflicts of interest and the 5-active-assignment cap are enforced per pair.
              </span>
              <button
                type="submit"
                disabled={submitting || selectedReviewerIds.length === 0}
                className="px-5 py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Assigning...' : 'Run Bulk Assignment'}
              </button>
            </div>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4 self-start">
          <div className="flex items-center gap-2">
            <Download className="w-5 h-5 text-emerald-700" />
            <h2 className="text-2xl font-display text-stone-900">Export Completed Reviews</h2>
          </div>
          <p className="text-xs text-stone-500 leading-relaxed">
            Downloads a CSV file containing every completed review in the selected funding round,
            broken out by Impact, Feasibility, and Budget Justification scores.
          </p>

          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1.5">
              Funding Round
            </label>
            <select
              value={exportRound}
              onChange={(e) => setExportRound(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
            >
              {rounds.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={exporting || !exportRound}
            onClick={handleExportCsv}
            className="w-full py-2.5 px-4 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Preparing CSV...' : 'Download Completed Reviews CSV'}
          </button>
        </div>
      </div>

      {report && (
        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-display text-stone-900">
                Bulk Assignment Report — {report.fundingRound}
              </h3>
              <p className="text-xs text-stone-500">
                Processed {report.applicationsCount} open applications × {report.reviewersCount}{' '}
                reviewers
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono-num">
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                {report.succeededCount} Succeeded
              </span>
              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold">
                {report.refusedCount} Refused
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Application</th>
                  <th className="py-3 px-4">Reviewer</th>
                  <th className="py-3 px-4">Result</th>
                  <th className="py-3 px-4">Details / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {report.report.map((row, idx) => (
                  <tr key={`${row.applicationId}-${row.reviewerId}-${idx}`}>
                    <td className="py-3 px-4 font-medium">
                      <Link
                        to={`/applications/${row.applicationId}`}
                        className="text-stone-900 hover:text-emerald-800"
                      >
                        {row.applicantOrganization}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-stone-700">{row.reviewerName}</td>
                    <td className="py-3 px-4">
                      {row.status === 'succeeded' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          Succeeded
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                          <XCircle className="w-4 h-4" />
                          Refused
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-600">
                      {row.reason || `Assigned with due date ${report.dueDate}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
