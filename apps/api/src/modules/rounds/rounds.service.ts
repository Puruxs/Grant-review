import type { PrismaClient } from '@prisma/client';
import { bulkAssignSchema } from '@grant-review/shared';
import { AppError } from '../../errors.js';
import type { AuthUser } from '../../middleware/auth.js';
import { formatPrismaDecimal } from '../applications/applications.service.js';
import { assignReviewerInTx } from '../assignments/assignments.service.js';

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  let str = String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function bulkAssignRound(
  prisma: PrismaClient,
  actor: AuthUser,
  rawBody: unknown
) {
  const parsed = bulkAssignSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Invalid bulk assignment input.');
  }

  const { fundingRound, reviewerIds, dueDate } = parsed.data;
  const uniqueReviewerIds = [...new Set(reviewerIds)];

  const round = await prisma.fundingRound.findUnique({ where: { name: fundingRound } });
  if (!round) {
    throw new AppError(404, `Funding round "${fundingRound}" not found.`);
  }

  const apps = await prisma.application.findMany({
    where: {
      fundingRoundId: round.id,
      archivedAt: null,
      status: { not: 'Decided' },
    },
    orderBy: { id: 'asc' },
    select: { id: true, applicantOrganization: true },
  });

  if (apps.length === 0) {
    throw new AppError(
      404,
      `No open (non-archived, non-decided) applications found in funding round "${fundingRound}".`
    );
  }

  const reviewers = await prisma.user.findMany({
    where: { id: { in: uniqueReviewerIds }, role: 'reviewer' },
    select: { id: true, name: true },
  });
  const reviewerNameById = new Map(reviewers.map((r) => [r.id, r.name]));

  const report: Array<{
    applicationId: number;
    applicantOrganization: string;
    reviewerId: number;
    reviewerName: string;
    status: 'succeeded' | 'refused';
    reason: string | null;
  }> = [];

  let succeededCount = 0;
  let refusedCount = 0;

  for (const app of apps) {
    for (const reviewerId of uniqueReviewerIds) {
      const reviewerName = reviewerNameById.get(reviewerId) || `Reviewer #${reviewerId}`;
      try {
        await prisma.$transaction((tx) =>
          assignReviewerInTx(tx, actor, app.id, reviewerId, dueDate)
        );
        succeededCount += 1;
        report.push({
          applicationId: app.id,
          applicantOrganization: app.applicantOrganization,
          reviewerId,
          reviewerName,
          status: 'succeeded',
          reason: null,
        });
      } catch (err) {
        refusedCount += 1;
        const message = err instanceof Error ? err.message : 'Assignment refused.';
        report.push({
          applicationId: app.id,
          applicantOrganization: app.applicantOrganization,
          reviewerId,
          reviewerName,
          status: 'refused',
          reason: message,
        });
      }
    }
  }

  return {
    fundingRound,
    dueDate,
    applicationsCount: apps.length,
    reviewersCount: uniqueReviewerIds.length,
    succeededCount,
    refusedCount,
    report,
  };
}

export async function exportRoundReviewsCsv(
  prisma: PrismaClient,
  fundingRoundName: string
): Promise<{ csv: string; filename: string }> {
  const roundName = fundingRoundName.trim();
  if (!roundName) {
    throw new AppError(400, 'fundingRound query parameter is required.');
  }

  const reviews = await prisma.review.findMany({
    where: {
      status: 'completed',
      application: {
        archivedAt: null,
        fundingRound: { name: roundName },
      },
    },
    include: {
      application: {
        include: { fundingRound: true },
      },
      reviewer: {
        select: { name: true, email: true },
      },
    },
    orderBy: [{ applicationId: 'asc' }, { completedAt: 'asc' }],
  });

  const headers = [
    'Application ID',
    'Applicant Organization',
    'Contact Email',
    'Funding Round',
    'Amount Requested',
    'Application Status',
    'Decision Outcome',
    'Reviewer Name',
    'Reviewer Email',
    'Impact Score',
    'Feasibility Score',
    'Budget Justification Score',
    'Average Score',
    'Comments',
    'Completed At',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const r of reviews) {
    const avg = ((r.impactScore + r.feasibilityScore + r.budgetScore) / 3).toFixed(2);
    lines.push(
      [
        r.applicationId,
        r.application.applicantOrganization,
        r.application.contactEmail,
        r.application.fundingRound.name,
        formatPrismaDecimal(r.application.amountRequested),
        r.application.status,
        r.application.decisionOutcome || '',
        r.reviewer.name,
        r.reviewer.email,
        r.impactScore,
        r.feasibilityScore,
        r.budgetScore,
        avg,
        r.comments,
        r.completedAt ? r.completedAt.toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  const slug = roundName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    csv: lines.join('\r\n'),
    filename: `completed-reviews-${slug || 'round'}.csv`,
  };
}
