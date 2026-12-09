import type { PrismaClient } from '@prisma/client';
import { AppError } from '../../errors.js';
import type { AuthUser } from '../../middleware/auth.js';
import { toIsoDateOnly, todayUtcDateString } from '../applications/applications.service.js';

interface OverdueAlertRow {
  assignment_id: number;
  application_id: number;
  applicant_organization: string;
  funding_round: string;
  application_status: string;
  reviewer_id: number;
  reviewer_name: string;
  reviewer_email: string;
  due_date: Date;
  dismissed_at: Date | null;
}

export async function getOverdueAlerts(
  prisma: PrismaClient,
  options: { includeDismissed?: boolean } = {},
  todayStr = todayUtcDateString()
) {
  const rows = await prisma.$queryRaw<OverdueAlertRow[]>`
    SELECT
      a.id AS assignment_id,
      a.application_id,
      app.applicant_organization,
      fr.name AS funding_round,
      app.status AS application_status,
      a.reviewer_id,
      u.name AS reviewer_name,
      u.email AS reviewer_email,
      a.due_date,
      ad.dismissed_at
    FROM assignments a
    JOIN applications app ON app.id = a.application_id
    JOIN funding_rounds fr ON fr.id = app.funding_round_id
    JOIN users u ON u.id = a.reviewer_id
    LEFT JOIN reviews r
      ON r.application_id = a.application_id AND r.reviewer_id = a.reviewer_id
    LEFT JOIN alert_dismissals ad
      ON ad.assignment_id = a.id AND ad.due_date_snapshot = a.due_date
    WHERE a.removed_at IS NULL
      AND app.archived_at IS NULL
      AND a.due_date < ${todayStr}::date
      AND (r.id IS NULL OR r.status != 'completed')
    ORDER BY a.due_date ASC, a.id ASC
  `;

  const mapped = rows.map((row) => ({
    assignmentId: row.assignment_id,
    applicationId: row.application_id,
    applicantOrganization: row.applicant_organization,
    fundingRound: row.funding_round,
    applicationStatus: row.application_status,
    reviewerId: row.reviewer_id,
    reviewerName: row.reviewer_name,
    reviewerEmail: row.reviewer_email,
    dueDate: toIsoDateOnly(new Date(row.due_date)),
    dismissed: row.dismissed_at !== null,
    dismissedAt: row.dismissed_at ? new Date(row.dismissed_at).toISOString() : null,
  }));

  const activeCount = mapped.filter((a) => !a.dismissed).length;
  const items = options.includeDismissed ? mapped : mapped.filter((a) => !a.dismissed);

  return {
    activeCount,
    totalOverdueCount: mapped.length,
    items,
  };
}

export async function dismissOverdueAlert(
  prisma: PrismaClient,
  actor: AuthUser,
  assignmentId: number,
  todayStr = todayUtcDateString()
) {
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, removedAt: null },
    include: { application: true },
  });

  if (!assignment || assignment.application.archivedAt) {
    throw new AppError(404, 'Active assignment not found.');
  }

  const review = await prisma.review.findUnique({
    where: {
      applicationId_reviewerId: {
        applicationId: assignment.applicationId,
        reviewerId: assignment.reviewerId,
      },
    },
  });
  if (review && review.status === 'completed') {
    throw new AppError(400, 'This review is already completed.');
  }

  const dueDateStr = toIsoDateOnly(assignment.dueDate);
  if (dueDateStr >= todayStr) {
    throw new AppError(400, 'Cannot dismiss an alert for an assignment that is not yet overdue.');
  }

  await prisma.alertDismissal.upsert({
    where: {
      assignmentId_dueDateSnapshot: {
        assignmentId: assignment.id,
        dueDateSnapshot: assignment.dueDate,
      },
    },
    update: {
      dismissedById: actor.id,
      dismissedAt: new Date(),
    },
    create: {
      assignmentId: assignment.id,
      dueDateSnapshot: assignment.dueDate,
      dismissedById: actor.id,
    },
  });

  return getOverdueAlerts(prisma, { includeDismissed: false }, todayStr);
}
