import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  apiRequest,
  formatCurrency,
  todayIso,
  type UserSummary,
} from '../api/client.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { OutcomeBadge, StatusBadge } from '../components/StatusBadge.tsx';

interface ApplicationListItem {
  id: number;
  applicantOrganization: string;
  contactEmail: string;
  fundingRound: string;
  amountRequested: string;
  submissionDate: string;
  ownerId: number;
  ownerName: string;
  status: string;
  decisionOutcome: string | null;
  archivedAt: string | null;
  completedReviewCount: number;
  overdueAssignmentCount: number;
}

interface ApplicationsResponse {
  items: ApplicationListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function ApplicationsPage() {
  const { user } = useAuth();
  const isPO = user?.role === 'program_officer';
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [fundingRound, setFundingRound] = useState(searchParams.get('fundingRound') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [ownerId, setOwnerId] = useState(searchParams.get('ownerId') || '');
  const [overdue, setOverdue] = useState(searchParams.get('overdue') === 'true');
  const [archived, setArchived] = useState(searchParams.get('archived') || 'exclude');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'submission_date');
  const [sortDir, setSortDir] = useState(searchParams.get('sortDir') || 'desc');
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  const [data, setData] = useState<ApplicationsResponse>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
  const [rounds, setRounds] = useState<Array<{ name: string; applicationCount: number }>>([]);
  const [officers, setOfficers] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    applicantOrganization: '',
    contactEmail: '',
    fundingRound: '',
    amountRequested: '',
    submissionDate: todayIso(),
    ownerId: String(user?.id || ''),
  });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [roundsRes, officersRes] = await Promise.all([
          apiRequest<{ rounds: Array<{ name: string; applicationCount: number }> }>(
            '/applications/rounds'
          ),
          apiRequest<{ users: UserSummary[] }>('/auth/users?role=program_officer'),
        ]);
        setRounds(roundsRes.rounds || []);
        setOfficers(officersRes.users || []);
        if (roundsRes.rounds?.length) {
          setCreateForm((prev) => ({
            ...prev,
            fundingRound: prev.fundingRound || roundsRes.rounds[0].name,
          }));
        }
      } catch {
        // Ignore dropdown preload failures
      }
    })();
  }, []);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (searchInput.trim()) qs.set('search', searchInput.trim());
      if (fundingRound) qs.set('fundingRound', fundingRound);
      if (status) qs.set('status', status);
      if (ownerId) qs.set('ownerId', ownerId);
      if (overdue) qs.set('overdue', 'true');
      if (isPO && archived !== 'exclude') qs.set('archived', archived);
      qs.set('sortBy', sortBy);
      qs.set('sortDir', sortDir);
      qs.set('page', String(page));
      qs.set('pageSize', '10');

      setSearchParams(qs, { replace: true });
      const res = await apiRequest<ApplicationsResponse>(`/applications?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }, [
    searchInput,
    fundingRound,
    status,
    ownerId,
    overdue,
    archived,
    sortBy,
    sortDir,
    page,
    isPO,
    setSearchParams,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchList();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchList]);

  const resetFilters = () => {
    setSearchInput('');
    setFundingRound('');
    setStatus('');
    setOwnerId('');
    setOverdue(false);
    setArchived('exclude');
    setSortBy('submission_date');
    setSortDir('desc');
    setPage(1);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      await apiRequest('/applications', {
        method: 'POST',
        body: { ...createForm, ownerId: Number(createForm.ownerId) },
      });
      setShowCreate(false);
      setCreateForm({
        applicantOrganization: '',
        contactEmail: '',
        fundingRound: rounds[0]?.name || '',
        amountRequested: '',
        submissionDate: todayIso(),
        ownerId: String(user?.id || ''),
      });
      setPage(1);
      await fetchList();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create application.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-display text-stone-900">
            {isPO ? 'Grant Applications' : 'My Assigned Applications'}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {isPO
              ? 'Search, filter, assign reviewers, and manage applications across funding rounds.'
              : 'Applications assigned to you. Open any application to score or declare a conflict of interest.'}
          </p>
        </div>

        {isPO && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            New Application
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search organization name or contact email..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <select
            value={fundingRound}
            onChange={(e) => {
              setFundingRound(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
          >
            <option value="">All funding rounds</option>
            {rounds.map((r) => (
              <option key={r.name} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
          >
            <option value="">All statuses</option>
            <option value="Submitted">Submitted</option>
            <option value="Assigned">Assigned</option>
            <option value="Under Review">Under Review</option>
            <option value="Decided">Decided</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={ownerId}
              onChange={(e) => {
                setOwnerId(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white"
            >
              <option value="">All program officers</option>
              {officers.map((o) => (
                <option key={o.id} value={o.id}>
                  Owner: {o.name}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer select-none px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50">
              <input
                type="checkbox"
                checked={overdue}
                onChange={(e) => {
                  setOverdue(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-stone-300 text-emerald-700"
              />
              Overdue reviews only
            </label>

            {isPO && (
              <select
                value={archived}
                onChange={(e) => {
                  setArchived(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white"
              >
                <option value="exclude">Active (hide archived)</option>
                <option value="only">Archived only</option>
                <option value="include">Include archived</option>
              </select>
            )}

            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-stone-500 hover:text-stone-900 underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-stone-500">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
            >
              <option value="submission_date">Submission Date</option>
              <option value="amount_requested">Amount Requested</option>
              <option value="status">Status</option>
            </select>
            <select
              value={sortDir}
              onChange={(e) => {
                setSortDir(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* Results Table */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-200 bg-stone-50/60 flex items-center justify-between text-xs text-stone-600">
          <span>
            <strong className="font-mono-num text-stone-900">{data.total}</strong> matching{' '}
            {data.total === 1 ? 'application' : 'applications'}
          </span>
          <span className="font-mono-num">
            Page {data.page} of {data.totalPages}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-[11px] font-semibold uppercase tracking-wider text-stone-500 bg-stone-50/40">
                <th className="py-3 px-4">Applicant Organization</th>
                <th className="py-3 px-4">Funding Round</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Submitted</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Reviews</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-stone-500">
                    Loading applications...
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-stone-500">
                    No applications match your current filters.
                  </td>
                </tr>
              ) : (
                data.items.map((app) => (
                  <tr key={app.id} className="hover:bg-stone-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/applications/${app.id}`}
                        className="font-medium text-stone-900 hover:text-emerald-800 block"
                      >
                        {app.applicantOrganization}
                      </Link>
                      <div className="text-xs text-stone-500 flex items-center gap-2 mt-0.5">
                        <span>{app.contactEmail}</span>
                        {app.archivedAt && (
                          <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[10px] font-semibold">
                            Archived
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-stone-700 text-xs sm:text-sm">
                      {app.fundingRound}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-medium text-stone-900">
                      {formatCurrency(app.amountRequested)}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-stone-600">
                      {app.submissionDate}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-stone-600">{app.ownerName}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={app.status} />
                        <OutcomeBadge outcome={app.decisionOutcome} />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2 font-mono-num text-xs">
                        <span
                          className={
                            app.completedReviewCount >= 3
                              ? 'text-emerald-700 font-semibold'
                              : 'text-stone-600'
                          }
                        >
                          {app.completedReviewCount} done
                        </span>
                        {app.overdueAssignmentCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                            <AlertCircle className="w-3 h-3" />
                            Overdue
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-stone-200 flex items-center justify-between bg-stone-50/40">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Previous
          </button>
          <span className="text-xs text-stone-500 font-mono-num">
            Page {data.page} / {data.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= data.totalPages}
            onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-display text-stone-900">New Grant Application</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 rounded-md text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Applicant Organization Name
                </label>
                <input
                  type="text"
                  required
                  value={createForm.applicantOrganization}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, applicantOrganization: e.target.value })
                  }
                  placeholder="e.g. Valley Community Gardens"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  required
                  value={createForm.contactEmail}
                  onChange={(e) => setCreateForm({ ...createForm, contactEmail: e.target.value })}
                  placeholder="grants@organization.org"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Funding Round
                  </label>
                  <input
                    type="text"
                    required
                    list="funding-rounds-list"
                    value={createForm.fundingRound}
                    onChange={(e) => setCreateForm({ ...createForm, fundingRound: e.target.value })}
                    placeholder="Winter 2026 Community Resilience"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                  <datalist id="funding-rounds-list">
                    {rounds.map((r) => (
                      <option key={r.name} value={r.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Amount Requested (USD)
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.amountRequested}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, amountRequested: e.target.value })
                    }
                    placeholder="25000.50"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Submission Date
                  </label>
                  <input
                    type="date"
                    required
                    value={createForm.submissionDate}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, submissionDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm font-mono-num"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Owning Program Officer
                  </label>
                  <select
                    required
                    value={createForm.ownerId}
                    onChange={(e) => setCreateForm({ ...createForm, ownerId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                  >
                    {officers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
