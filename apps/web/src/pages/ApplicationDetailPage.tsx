import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  Lock,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  addDaysIso,
  apiRequest,
  formatCurrency,
  type UserSummary,
} from '../api/client.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { OutcomeBadge, StatusBadge } from '../components/StatusBadge.tsx';

const LIFECYCLE = ['Submitted', 'Assigned', 'Under Review', 'Decided'];

interface ApplicationDetail {
  application: {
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
    decisionNotes: string | null;
    archivedAt: string | null;
    completedReviewCount: number;
  };
  assignments: Array<{
    id: number;
    reviewerId: number;
    reviewerName: string;
    reviewerEmail: string;
    dueDate: string;
    reviewStatus: string;
    isOverdue: boolean;
  }>;
  completedReviews: Array<{
    id: number;
    reviewerName: string;
    impactScore: number;
    feasibilityScore: number;
    budgetScore: number;
    comments: string;
    completedAt: string | null;
  }>;
  myReview: {
    impactScore: number;
    feasibilityScore: number;
    budgetScore: number;
    comments: string;
    status: string;
  } | null;
  conflicts: Array<{
    id: number;
    reviewerName: string;
    reason: string;
    declaredAt: string;
  }>;
  timeline: Array<{
    id: number;
    actorName: string;
    actorRole: string;
    eventType: string;
    summary: string;
    createdAt: string;
  }>;
}

function ScoreSelector({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  disabled: boolean;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium text-stone-700">{label}</span>
        <span className="text-xs font-mono-num text-stone-500">{value} / 5</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onChange(n)}
            className={`py-2 rounded-lg text-sm font-mono-num font-semibold border transition-colors ${
              value === n
                ? 'bg-emerald-800 text-white border-emerald-800'
                : 'bg-white text-stone-700 border-stone-300 hover:border-emerald-600'
            } disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ApplicationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshAlerts, refreshUser } = useAuth();
  const isPO = user?.role === 'program_officer';

  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [reviewers, setReviewers] = useState<UserSummary[]>([]);
  const [officers, setOfficers] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [selectedReviewerId, setSelectedReviewerId] = useState('');
  const [assignDueDate, setAssignDueDate] = useState(addDaysIso(14));
  const [assigning, setAssigning] = useState(false);

  const [editingAssignId, setEditingAssignId] = useState<number | null>(null);
  const [editingDueDate, setEditingDueDate] = useState('');

  const [showDecisionModal, setShowDecisionModal] = useState(false);
  const [decisionOutcome, setDecisionOutcome] = useState('Approved');
  const [decisionNotes, setDecisionNotes] = useState('');

  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState<{
    applicantOrganization: string;
    contactEmail: string;
    fundingRound: string;
    amountRequested: string;
    submissionDate: string;
    ownerId: string;
  } | null>(null);

  const [impactScore, setImpactScore] = useState(4);
  const [feasibilityScore, setFeasibilityScore] = useState(4);
  const [budgetScore, setBudgetScore] = useState(4);
  const [reviewComments, setReviewComments] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const [showCoiBox, setShowCoiBox] = useState(false);
  const [coiReason, setCoiReason] = useState('');
  const [declaringCoi, setDeclaringCoi] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const loadDetail = useCallback(async () => {
    setError('');
    try {
      const data = await apiRequest<ApplicationDetail>(`/applications/${id}`);
      setDetail(data);
      if (data.myReview) {
        setImpactScore(data.myReview.impactScore);
        setFeasibilityScore(data.myReview.feasibilityScore);
        setBudgetScore(data.myReview.budgetScore);
        setReviewComments(data.myReview.comments || '');
      }
      if (isPO) {
        const [revRes, offRes] = await Promise.all([
          apiRequest<{ users: UserSummary[] }>('/auth/users?role=reviewer'),
          apiRequest<{ users: UserSummary[] }>('/auth/users?role=program_officer'),
        ]);
        setReviewers(revRes.users || []);
        setOfficers(offRes.users || []);
        if (revRes.users?.length) {
          setSelectedReviewerId((prev) => prev || String(revRes.users[0].id));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load application.');
    } finally {
      setLoading(false);
    }
  }, [id, isPO]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runAction = async (fn: () => Promise<ApplicationDetail | void>, successMsg = '') => {
    setActionError('');
    setActionSuccess('');
    try {
      const updated = await fn();
      if (updated && updated.application) {
        setDetail(updated);
      } else {
        await loadDetail();
      }
      if (successMsg) setActionSuccess(successMsg);
      await Promise.all([refreshAlerts(), refreshUser()]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleAssign = async (e: FormEvent) => {
    e.preventDefault();
    setAssigning(true);
    await runAction(
      () =>
        apiRequest<ApplicationDetail>(`/applications/${id}/assignments`, {
          method: 'POST',
          body: { reviewerId: Number(selectedReviewerId), dueDate: assignDueDate },
        }),
      'Reviewer assigned.'
    );
    setAssigning(false);
  };

  const handleSaveDueDate = async (assignmentId: number) => {
    await runAction(
      () =>
        apiRequest<ApplicationDetail>(`/applications/${id}/assignments/${assignmentId}`, {
          method: 'PATCH',
          body: { dueDate: editingDueDate },
        }),
      'Review due date updated.'
    );
    setEditingAssignId(null);
  };

  const handleRemoveAssignment = async (assignmentId: number) => {
    await runAction(
      () =>
        apiRequest<ApplicationDetail>(`/applications/${id}/assignments/${assignmentId}`, {
          method: 'DELETE',
        }),
      'Reviewer assignment removed.'
    );
  };

  const handleTransition = async (nextStatus: string, extra: Record<string, unknown> = {}) => {
    await runAction(
      () =>
        apiRequest<ApplicationDetail>(`/applications/${id}/status`, {
          method: 'POST',
          body: { status: nextStatus, ...extra },
        }),
      `Application moved to ${nextStatus}.`
    );
  };

  const handleSaveReview = async (submit: boolean) => {
    setSavingReview(true);
    await runAction(
      () =>
        apiRequest<ApplicationDetail>(`/applications/${id}/review`, {
          method: 'PUT',
          body: {
            impactScore,
            feasibilityScore,
            budgetScore,
            comments: reviewComments,
            submit,
          },
        }),
      submit ? 'Review completed and locked.' : 'Draft review saved.'
    );
    setSavingReview(false);
  };

  const handleDeclareCoi = async (e: FormEvent) => {
    e.preventDefault();
    setDeclaringCoi(true);
    setActionError('');
    try {
      await apiRequest(`/applications/${id}/conflict`, {
        method: 'POST',
        body: { reason: coiReason },
      });
      await refreshUser();
      navigate('/applications');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to declare conflict.');
    } finally {
      setDeclaringCoi(false);
    }
  };

  const handlePostComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    await runAction(async () => {
      const res = await apiRequest<ApplicationDetail>(`/applications/${id}/comments`, {
        method: 'POST',
        body: { comment: commentText },
      });
      setCommentText('');
      return res;
    }, 'Comment added to timeline.');
    setPostingComment(false);
  };

  const openEditModal = () => {
    if (!detail) return;
    const a = detail.application;
    setEditForm({
      applicantOrganization: a.applicantOrganization,
      contactEmail: a.contactEmail,
      fundingRound: a.fundingRound,
      amountRequested: a.amountRequested,
      submissionDate: a.submissionDate,
      ownerId: String(a.ownerId),
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editForm) return;
    await runAction(async () => {
      const res = await apiRequest<ApplicationDetail>(`/applications/${id}`, {
        method: 'PATCH',
        body: { ...editForm, ownerId: Number(editForm.ownerId) },
      });
      setShowEditModal(false);
      return res;
    }, 'Application updated.');
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading application...</div>;
  }
  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Link
          to="/applications"
          className="inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to applications
        </Link>
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error || 'Application not found.'}
        </div>
      </div>
    );
  }

  const { application, assignments, completedReviews, myReview, conflicts, timeline } = detail;
  const isCompletedByMe = myReview?.status === 'completed';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/applications"
          className="inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          {isPO ? 'All Applications' : 'My Assignments'}
        </Link>

        {isPO && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openEditModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Details
            </button>
            {application.archivedAt ? (
              <button
                type="button"
                onClick={() =>
                  runAction(
                    () => apiRequest<ApplicationDetail>(`/applications/${id}/restore`, { method: 'POST' }),
                    'Application restored from archive.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-medium hover:bg-emerald-900 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Application
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  runAction(
                    () => apiRequest<ApplicationDetail>(`/applications/${id}/archive`, { method: 'POST' }),
                    'Application archived.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                Archive
              </button>
            )}
          </div>
        )}
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <StatusBadge status={application.status} />
              <OutcomeBadge outcome={application.decisionOutcome} />
              {application.archivedAt && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-200 text-stone-800">
                  Archived
                </span>
              )}
            </div>
            <h1 className="text-3xl font-display text-stone-900">
              {application.applicantOrganization}
            </h1>
            <p className="text-sm text-stone-500 mt-1">
              {application.contactEmail} · {application.fundingRound}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 lg:text-right bg-stone-50 lg:bg-transparent p-3 lg:p-0 rounded-xl">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-stone-500 font-medium">
                Requested
              </div>
              <div className="text-xl font-semibold text-stone-900 font-mono-num">
                {formatCurrency(application.amountRequested)}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-stone-500 font-medium">
                Submitted
              </div>
              <div className="text-sm font-medium text-stone-800 font-mono-num mt-1">
                {application.submissionDate}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-stone-500 font-medium">
                Program Officer
              </div>
              <div className="text-sm font-medium text-stone-800 mt-1">{application.ownerName}</div>
            </div>
          </div>
        </div>

        {/* Lifecycle Stepper */}
        <div className="pt-4 border-t border-stone-100">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LIFECYCLE.map((step, idx) => {
              const currentIdx = LIFECYCLE.indexOf(application.status);
              const reached = idx <= currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <div
                  key={step}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-between ${
                    isCurrent
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                      : reached
                        ? 'bg-stone-100 border-stone-200 text-stone-700'
                        : 'bg-white border-stone-200 text-stone-400'
                  }`}
                >
                  <span>
                    {idx + 1}. {step}
                  </span>
                  {reached && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                </div>
              );
            })}
          </div>

          {isPO && !application.archivedAt && application.status !== 'Decided' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-stone-50 rounded-xl p-3 border border-stone-200">
              <div className="text-xs text-stone-600">
                {application.status === 'Submitted' &&
                  'Assign at least one reviewer below to move this application into Assigned.'}
                {application.status === 'Assigned' &&
                  'Move to Under Review once reviewers have begun evaluating.'}
                {application.status === 'Under Review' &&
                  `Completed reviews: ${application.completedReviewCount} / 3 required to record a funding decision.`}
              </div>
              <div className="flex items-center gap-2">
                {application.status === 'Assigned' && (
                  <button
                    type="button"
                    onClick={() => handleTransition('Under Review')}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium cursor-pointer"
                  >
                    Move to Under Review
                  </button>
                )}
                {application.status === 'Under Review' && (
                  <button
                    type="button"
                    onClick={() => setShowDecisionModal(true)}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium cursor-pointer"
                  >
                    Record Funding Decision
                  </button>
                )}
              </div>
            </div>
          )}

          {application.status === 'Decided' && application.decisionNotes && (
            <div className="mt-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950">
              <strong>Decision Notes ({application.decisionOutcome}):</strong>{' '}
              {application.decisionNotes}
            </div>
          )}
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Reviewer Scoring Panel */}
          {!isPO && (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-display text-stone-900">Your Evaluation</h2>
                  <p className="text-xs text-stone-500">
                    Score 1 (lowest) to 5 (highest). Save a draft anytime, or complete to lock your
                    review.
                  </p>
                </div>
                {isCompletedByMe && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                    <Lock className="w-3.5 h-3.5" />
                    Completed & Locked
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <ScoreSelector
                  label="Impact"
                  value={impactScore}
                  onChange={setImpactScore}
                  disabled={isCompletedByMe}
                />
                <ScoreSelector
                  label="Feasibility"
                  value={feasibilityScore}
                  onChange={setFeasibilityScore}
                  disabled={isCompletedByMe}
                />
                <ScoreSelector
                  label="Budget Justification"
                  value={budgetScore}
                  onChange={setBudgetScore}
                  disabled={isCompletedByMe}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Written Assessment & Rationale
                </label>
                <textarea
                  rows={4}
                  disabled={isCompletedByMe}
                  value={reviewComments}
                  onChange={(e) => setReviewComments(e.target.value)}
                  placeholder="Provide concrete observations on community impact, delivery plan, and budget alignment..."
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:bg-stone-100"
                />
              </div>

              {!isCompletedByMe && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCoiBox((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-900 cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    Declare Conflict of Interest
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingReview}
                      onClick={() => handleSaveReview(false)}
                      className="px-4 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-medium text-stone-800 cursor-pointer"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={savingReview}
                      onClick={() => handleSaveReview(true)}
                      className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium cursor-pointer"
                    >
                      Complete & Lock Review
                    </button>
                  </div>
                </div>
              )}

              {showCoiBox && !isCompletedByMe && (
                <form
                  onSubmit={handleDeclareCoi}
                  className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3"
                >
                  <div className="text-xs font-semibold text-rose-900">
                    Declare Conflict of Interest
                  </div>
                  <p className="text-xs text-rose-800">
                    Declaring a conflict immediately removes your assignment and prevents future
                    assignment to this application.
                  </p>
                  <input
                    type="text"
                    required
                    value={coiReason}
                    onChange={(e) => setCoiReason(e.target.value)}
                    placeholder="Short reason (e.g., Board member, former employee, family tie)..."
                    className="w-full px-3 py-2 rounded-lg border border-rose-300 bg-white text-sm"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCoiBox(false)}
                      className="px-3 py-1.5 rounded-lg text-xs text-stone-700 hover:bg-rose-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={declaringCoi}
                      className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-medium cursor-pointer"
                    >
                      {declaringCoi ? 'Recording...' : 'Confirm Conflict & Unassign'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Completed Reviews */}
          <div className="bg-white rounded-2xl border border-stone-200 p-6">
            <div className="mb-4">
              <h2 className="text-2xl font-display text-stone-900">
                Completed Reviews ({completedReviews.length})
              </h2>
              <p className="text-xs text-stone-500">
                Only finalized, locked reviews are displayed here.
              </p>
            </div>

            {completedReviews.length === 0 ? (
              <p className="text-sm text-stone-500 py-4">
                No completed reviews have been submitted yet.
              </p>
            ) : (
              <div className="space-y-4">
                {completedReviews.map((rev) => {
                  const avg = (
                    (rev.impactScore + rev.feasibilityScore + rev.budgetScore) /
                    3
                  ).toFixed(2);
                  return (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl border border-stone-200 bg-stone-50/50 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-sm text-stone-900">
                            {rev.reviewerName}
                          </span>
                          <span className="text-xs text-stone-500 ml-2 font-mono-num">
                            {rev.completedAt?.slice(0, 10)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-mono-num">
                          <span className="px-2 py-0.5 rounded bg-white border border-stone-200">
                            Impact: <strong>{rev.impactScore}</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-stone-200">
                            Feasibility: <strong>{rev.feasibilityScore}</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-stone-200">
                            Budget: <strong>{rev.budgetScore}</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-800 text-white font-semibold">
                            Avg {avg}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-stone-700 leading-relaxed">{rev.comments}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Immutable Timeline & Comments */}
          <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
            <div>
              <h2 className="text-2xl font-display text-stone-900">Immutable Activity Timeline</h2>
              <p className="text-xs text-stone-500">
                Append-only audit log enforced at the database level. Entries cannot be edited or
                deleted.
              </p>
            </div>

            <div className="space-y-3 border-l-2 border-stone-200 pl-4 ml-1.5">
              {timeline.map((evt) => (
                <div key={evt.id} className="relative pb-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-700 border-2 border-white absolute -left-[22px] top-1.5" />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-900">
                      {evt.actorName}{' '}
                      <span className="font-normal text-stone-500">
                        ({evt.actorRole === 'program_officer' ? 'Program Officer' : 'Reviewer'})
                      </span>
                    </span>
                    <span className="text-[11px] font-mono-num text-stone-400">
                      {evt.createdAt.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-sm ${
                      evt.eventType === 'comment'
                        ? 'p-2.5 rounded-lg bg-stone-50 border border-stone-200 text-stone-800'
                        : 'text-stone-600'
                    }`}
                  >
                    {evt.summary}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handlePostComment} className="pt-3 border-t border-stone-100 flex gap-2">
              <div className="relative flex-1">
                <MessageSquare className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add an immutable note or comment..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
              <button
                type="submit"
                disabled={postingComment || !commentText.trim()}
                className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                Post Note
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Assignments & Conflicts */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4">
            <h2 className="text-xl font-display text-stone-900">
              Assigned Reviewers ({assignments.length})
            </h2>

            {isPO && !application.archivedAt && application.status !== 'Decided' && (
              <form
                onSubmit={handleAssign}
                className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-3"
              >
                <div className="text-xs font-semibold text-stone-700 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-emerald-700" />
                  Assign Reviewer
                </div>
                <select
                  value={selectedReviewerId}
                  onChange={(e) => setSelectedReviewerId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-xs"
                >
                  {reviewers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.activeAssignments ?? 0}/{r.maxAssignments ?? 5} active)
                    </option>
                  ))}
                </select>
                <div>
                  <label className="block text-[11px] text-stone-500 mb-1">Review Due Date</label>
                  <input
                    type="date"
                    required
                    value={assignDueDate}
                    onChange={(e) => setAssignDueDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-mono-num"
                  />
                </div>
                <button
                  type="submit"
                  disabled={assigning}
                  className="w-full py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium cursor-pointer"
                >
                  {assigning ? 'Assigning...' : 'Assign to Application'}
                </button>
              </form>
            )}

            {assignments.length === 0 ? (
              <p className="text-xs text-stone-500">No reviewers currently assigned.</p>
            ) : (
              <div className="space-y-3">
                {assignments.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl border border-stone-200 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium text-stone-900">{a.reviewerName}</div>
                        <div className="text-stone-500">{a.reviewerEmail}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          a.reviewStatus === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : a.reviewStatus === 'draft'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        {a.reviewStatus === 'completed'
                          ? 'Completed'
                          : a.reviewStatus === 'draft'
                            ? 'Draft'
                            : 'Pending'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-stone-600">
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Calendar className="w-3.5 h-3.5 text-stone-400" />
                        Due: {a.dueDate}
                      </span>
                      {a.isOverdue && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold">
                          Overdue
                        </span>
                      )}
                    </div>

                    {isPO && a.reviewStatus !== 'completed' && (
                      <div className="pt-1 border-t border-stone-100 flex items-center justify-between gap-2">
                        {editingAssignId === a.id ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="date"
                              value={editingDueDate}
                              onChange={(e) => setEditingDueDate(e.target.value)}
                              className="flex-1 px-2 py-1 rounded border border-stone-300 font-mono-num text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveDueDate(a.id)}
                              className="px-2 py-1 rounded bg-emerald-800 text-white font-medium cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAssignId(null)}
                              className="px-2 py-1 rounded border border-stone-300 text-stone-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAssignId(a.id);
                                setEditingDueDate(a.dueDate);
                              }}
                              className="text-emerald-800 hover:underline font-medium cursor-pointer"
                            >
                              Change due date
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveAssignment(a.id)}
                              className="inline-flex items-center gap-1 text-rose-700 hover:underline font-medium cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {isPO && conflicts.length > 0 && (
            <div className="bg-rose-50/60 rounded-2xl border border-rose-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-rose-900 font-semibold text-sm">
                <ShieldAlert className="w-4 h-4 text-rose-700" />
                Declared Conflicts of Interest
              </div>
              <div className="space-y-2.5">
                {conflicts.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-white border border-rose-200 text-xs">
                    <div className="font-semibold text-stone-900">{c.reviewerName}</div>
                    <div className="text-stone-600 mt-0.5">{c.reason}</div>
                    <div className="text-[11px] text-stone-400 font-mono-num mt-1">
                      Declared {c.declaredAt.slice(0, 10)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showDecisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-display text-stone-900">Record Funding Decision</h3>
              <button
                type="button"
                onClick={() => setShowDecisionModal(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-stone-500">
              Requires at least 3 completed reviews (currently{' '}
              <strong>{application.completedReviewCount}</strong>).
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Outcome</label>
                <select
                  value={decisionOutcome}
                  onChange={(e) => setDecisionOutcome(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                >
                  <option value="Approved">Approved</option>
                  <option value="Declined">Declined</option>
                  <option value="Waitlisted">Waitlisted</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Decision Rationale
                </label>
                <textarea
                  rows={3}
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  placeholder="Summary of committee rationale..."
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDecisionModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowDecisionModal(false);
                  await handleTransition('Decided', { decisionOutcome, decisionNotes });
                }}
                className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium cursor-pointer"
              >
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditModal && editForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-2xl font-display text-stone-900">Edit Grant Application</h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Applicant Organization
                </label>
                <input
                  type="text"
                  required
                  value={editForm.applicantOrganization}
                  onChange={(e) =>
                    setEditForm({ ...editForm, applicantOrganization: e.target.value })
                  }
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
                  value={editForm.contactEmail}
                  onChange={(e) => setEditForm({ ...editForm, contactEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Funding Round
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.fundingRound}
                    onChange={(e) => setEditForm({ ...editForm, fundingRound: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Amount Requested (USD)
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.amountRequested}
                    onChange={(e) => setEditForm({ ...editForm, amountRequested: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm font-mono-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Submission Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editForm.submissionDate}
                    onChange={(e) => setEditForm({ ...editForm, submissionDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Program Officer
                  </label>
                  <select
                    value={editForm.ownerId}
                    onChange={(e) => setEditForm({ ...editForm, ownerId: e.target.value })}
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
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
