import { Prisma, type PrismaClient } from '@prisma/client';
import {
  APPLICATION_STATUSES,
  createApplicationSchema,
  updateApplicationSchema,
  type ApplicationStatus,
} from '@grant-review/shared';
import { AppError } from '../../errors.js';
import type { AuthUser } from '../../middleware/auth.js';
import { recordApplicationEvent } from '../events/events.service.js';

export function todayUtcDateString(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function toIsoDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function formatPrismaDecimal(val: Prisma.Decimal | string | number): string {
  const numStr = typeof val === 'object' && 'toFixed' in val ? val.toFixed(2) : String(val);
  return numStr;
}

export interface ApplicationQueryParams {
  search?: string;
  fundingRound?: string;
  status?: string;
  ownerId?: string;
  overdue?: string | boolean;
  archived?: string;
  sortBy?: string;
  sortDir?: string;
  page?: string | number;
  pageSize?: string | number;
}

export async function listFundingRounds(prisma: PrismaClient) {
  const rounds = await prisma.fundingRound.findMany({
    include: {
      _count: {
        select: {
          applications: {
            where: { archivedAt: null },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  return rounds
    .filter((r) => r._count.applications > 0)
    .map((r) => ({
      id: r.id,
      name: r.name,
      applicationCount: r._count.applications,
    }));
}

export async function listApplications(
  prisma: PrismaClient,
  user: AuthUser,
  query: ApplicationQueryParams = {},
  todayStr = todayUtcDateString()
) {
  const page = Math.max(1, Number.parseInt(String(query.page ?? '1'), 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(String(query.pageSize ?? '10'), 10) || 10));
  const offset = (page - 1) * pageSize;

  const conditions: Prisma.Sql[] = [];

  if (user.role === 'reviewer') {
    conditions.push(Prisma.sql`
      EXISTS (
        SELECT 1 FROM assignments a_vis
        WHERE a_vis.application_id = app.id
          AND a_vis.reviewer_id = ${user.id}
          AND a_vis.removed_at IS NULL
      )
    `);
    conditions.push(Prisma.sql`app.archived_at IS NULL`);
  } else {
    const archivedMode = query.archived ?? 'exclude';
    if (archivedMode === 'only') {
      conditions.push(Prisma.sql`app.archived_at IS NOT NULL`);
    } else if (archivedMode !== 'include') {
      conditions.push(Prisma.sql`app.archived_at IS NULL`);
    }
  }

  if (query.search && query.search.trim()) {
    const term = `%${query.search.trim()}%`;
    conditions.push(
      Prisma.sql`(app.applicant_organization ILIKE ${term} OR app.contact_email ILIKE ${term})`
    );
  }

  if (query.fundingRound && query.fundingRound.trim()) {
    conditions.push(Prisma.sql`fr.name = ${query.fundingRound.trim()}`);
  }

  if (query.status && APPLICATION_STATUSES.includes(query.status as ApplicationStatus)) {
    conditions.push(Prisma.sql`app.status = ${query.status}`);
  }

  if (query.ownerId) {
    const ownerId = Number.parseInt(query.ownerId, 10);
    if (!Number.isNaN(ownerId)) {
      conditions.push(Prisma.sql`app.owner_id = ${ownerId}`);
    }
  }

  if (query.overdue === 'true' || query.overdue === true) {
    conditions.push(Prisma.sql`
      EXISTS (
        SELECT 1 FROM assignments a_od
        LEFT JOIN reviews r_od
          ON r_od.application_id = a_od.application_id AND r_od.reviewer_id = a_od.reviewer_id
        WHERE a_od.application_id = app.id
          AND a_od.removed_at IS NULL
          AND a_od.due_date < ${todayStr}::date
          AND (r_od.id IS NULL OR r_od.status != 'completed')
      )
    `);
  }

  const whereSql =
    conditions.length > 0
      ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
      : Prisma.empty;

  const isAsc = String(query.sortDir || 'desc').toLowerCase() === 'asc';
  let orderSql = isAsc
    ? Prisma.sql`ORDER BY app.submission_date ASC, app.id DESC`
    : Prisma.sql`ORDER BY app.submission_date DESC, app.id DESC`;

  if (query.sortBy === 'amount_requested') {
    orderSql = isAsc
      ? Prisma.sql`ORDER BY app.amount_requested ASC, app.id DESC`
      : Prisma.sql`ORDER BY app.amount_requested DESC, app.id DESC`;
  } else if (query.sortBy === 'status') {
    const dir = isAsc ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    orderSql = Prisma.sql`
      ORDER BY CASE app.status
        WHEN 'Submitted' THEN 1
        WHEN 'Assigned' THEN 2
        WHEN 'Under Review' THEN 3
        WHEN 'Decided' THEN 4
      END ${dir}, app.id DESC
    `;
  }

  const countRows = await prisma.$queryRaw<Array<{ total: number }>>`
    SELECT COUNT(*)::int AS total
    FROM applications app
    JOIN funding_rounds fr ON fr.id = app.funding_round_id
    ${whereSql}
  `;
  const total = Number(countRows[0]?.total ?? 0);

  interface RawAppRow {
    id: number;
    applicant_organization: string;
    contact_email: string;
    funding_round: string;
    amount_requested: Prisma.Decimal | string;
    submission_date: Date;
    owner_id: number;
    owner_name: string;
    status: string;
    decision_outcome: string | null;
    decision_notes: string | null;
    decided_at: Date | null;
    archived_at: Date | null;
    created_at: Date;
    updated_at: Date;
    active_assignment_count: number;
    completed_review_count: number;
    overdue_assignment_count: number;
  }

  const rows = await prisma.$queryRaw<RawAppRow[]>`
    SELECT
      app.id,
      app.applicant_organization,
      app.contact_email,
      fr.name AS funding_round,
      app.amount_requested,
      app.submission_date,
      app.owner_id,
      u.name AS owner_name,
      app.status,
      app.decision_outcome,
      app.decision_notes,
      app.decided_at,
      app.archived_at,
      app.created_at,
      app.updated_at,
      (
        SELECT COUNT(*)::int FROM assignments a
        WHERE a.application_id = app.id AND a.removed_at IS NULL
      ) AS active_assignment_count,
      (
        SELECT COUNT(*)::int FROM reviews r
        WHERE r.application_id = app.id AND r.status = 'completed'
      ) AS completed_review_count,
      (
        SELECT COUNT(*)::int FROM assignments a
        LEFT JOIN reviews r ON r.application_id = a.application_id AND r.reviewer_id = a.reviewer_id
        WHERE a.application_id = app.id
          AND a.removed_at IS NULL
          AND a.due_date < ${todayStr}::date
          AND (r.id IS NULL OR r.status != 'completed')
      ) AS overdue_assignment_count
    FROM applications app
    JOIN funding_rounds fr ON fr.id = app.funding_round_id
    JOIN users u ON u.id = app.owner_id
    ${whereSql}
    ${orderSql}
    LIMIT ${pageSize} OFFSET ${offset}
  `;

  return {
    items: rows.map((r) => ({
      id: r.id,
      applicantOrganization: r.applicant_organization,
      contactEmail: r.contact_email,
      fundingRound: r.funding_round,
      amountRequested: formatPrismaDecimal(r.amount_requested),
      submissionDate: toIsoDateOnly(new Date(r.submission_date)),
      ownerId: r.owner_id,
      ownerName: r.owner_name,
      status: r.status,
      decisionOutcome: r.decision_outcome,
      decisionNotes: r.decision_notes,
      decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
      archivedAt: r.archived_at ? new Date(r.archived_at).toISOString() : null,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
      activeAssignmentCount: Number(r.active_assignment_count),
      completedReviewCount: Number(r.completed_review_count),
      overdueAssignmentCount: Number(r.overdue_assignment_count),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getApplicationDetail(
  prisma: PrismaClient,
  user: AuthUser,
  applicationId: number,
  todayStr = todayUtcDateString()
) {
  const app = await prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      fundingRound: true,
      owner: { select: { id: true, name: true, email: true } },
    },
  });

  if (!app) {
    throw new AppError(404, 'Application not found.');
  }

  if (user.role === 'reviewer') {
    const activeAssign = await prisma.assignment.findFirst({
      where: {
        applicationId,
        reviewerId: user.id,
        removedAt: null,
      },
    });
    if (!activeAssign || app.archivedAt) {
      throw new AppError(403, 'You are not assigned to this application.');
    }
  }

  const [activeAssignments, reviews, conflicts, events] = await Promise.all([
    prisma.assignment.findMany({
      where: { applicationId, removedAt: null },
      include: {
        reviewer: { select: { id: true, name: true, email: true } },
        alertDismissals: true,
      },
      orderBy: [{ assignedAt: 'asc' }, { id: 'asc' }],
    }),
    prisma.review.findMany({
      where: { applicationId },
      include: {
        reviewer: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ completedAt: 'asc' }, { id: 'asc' }],
    }),
    user.role === 'program_officer'
      ? prisma.conflictOfInterest.findMany({
          where: { applicationId },
          include: { reviewer: { select: { id: true, name: true, email: true } } },
          orderBy: { declaredAt: 'desc' },
        })
      : Promise.resolve([]),
    prisma.applicationEvent.findMany({
      where: { applicationId },
      include: { actor: { select: { id: true, name: true, role: true } } },
      orderBy: { id: 'asc' },
    }),
  ]);

  const reviewByReviewer = new Map(reviews.map((r) => [r.reviewerId, r]));

  const serializedAssignments = activeAssignments.map((a) => {
    const rev = reviewByReviewer.get(a.reviewerId);
    const dueDateStr = toIsoDateOnly(a.dueDate);
    const reviewStatus = rev ? rev.status : 'not_started';
    const isOverdue = !app.archivedAt && reviewStatus !== 'completed' && dueDateStr < todayStr;
    const alertDismissed = a.alertDismissals.some(
      (d) => toIsoDateOnly(d.dueDateSnapshot) === dueDateStr
    );
    return {
      id: a.id,
      applicationId: a.applicationId,
      reviewerId: a.reviewerId,
      reviewerName: a.reviewer.name,
      reviewerEmail: a.reviewer.email,
      dueDate: dueDateStr,
      assignedAt: a.assignedAt.toISOString(),
      reviewStatus,
      reviewCompletedAt: rev?.completedAt ? rev.completedAt.toISOString() : null,
      isOverdue,
      alertDismissed,
    };
  });

  const completedReviews = reviews
    .filter((r) => r.status === 'completed')
    .map((r) => ({
      id: r.id,
      applicationId: r.applicationId,
      reviewerId: r.reviewerId,
      reviewerName: r.reviewer.name,
      reviewerEmail: r.reviewer.email,
      impactScore: r.impactScore,
      feasibilityScore: r.feasibilityScore,
      budgetScore: r.budgetScore,
      comments: r.comments,
      status: r.status,
      completedAt: r.completedAt ? r.completedAt.toISOString() : null,
      updatedAt: r.updatedAt.toISOString(),
    }));

  const myReviewRaw =
    user.role === 'reviewer' ? reviewByReviewer.get(user.id) ?? null : null;

  const myReview = myReviewRaw
    ? {
        id: myReviewRaw.id,
        applicationId: myReviewRaw.applicationId,
        reviewerId: myReviewRaw.reviewerId,
        impactScore: myReviewRaw.impactScore,
        feasibilityScore: myReviewRaw.feasibilityScore,
        budgetScore: myReviewRaw.budgetScore,
        comments: myReviewRaw.comments,
        status: myReviewRaw.status,
        completedAt: myReviewRaw.completedAt ? myReviewRaw.completedAt.toISOString() : null,
        updatedAt: myReviewRaw.updatedAt.toISOString(),
      }
    : null;

  const overdueAssignmentCount = serializedAssignments.filter((a) => a.isOverdue).length;

  return {
    application: {
      id: app.id,
      applicantOrganization: app.applicantOrganization,
      contactEmail: app.contactEmail,
      fundingRound: app.fundingRound.name,
      amountRequested: formatPrismaDecimal(app.amountRequested),
      submissionDate: toIsoDateOnly(app.submissionDate),
      ownerId: app.ownerId,
      ownerName: app.owner.name,
      status: app.status,
      decisionOutcome: app.decisionOutcome,
      decisionNotes: app.decisionNotes,
      decidedAt: app.decidedAt ? app.decidedAt.toISOString() : null,
      archivedAt: app.archivedAt ? app.archivedAt.toISOString() : null,
      createdAt: app.createdAt.toISOString(),
      updatedAt: app.updatedAt.toISOString(),
      activeAssignmentCount: serializedAssignments.length,
      completedReviewCount: completedReviews.length,
      overdueAssignmentCount,
    },
    assignments: serializedAssignments,
    completedReviews,
    myReview,
    conflicts: conflicts.map((c) => ({
      id: c.id,
      reviewerId: c.reviewerId,
      reviewerName: c.reviewer.name,
      reviewerEmail: c.reviewer.email,
      reason: c.reason,
      declaredAt: c.declaredAt.toISOString(),
    })),
    timeline: events.map((e) => ({
      id: e.id,
      applicationId: e.applicationId,
      actorId: e.actorId,
      actorName: e.actor.name,
      actorRole: e.actor.role,
      eventType: e.eventType,
      summary: e.summary,
      metadata: e.metadata,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

export async function createApplication(
  prisma: PrismaClient,
  actor: AuthUser,
  rawBody: unknown
) {
  const parsed = createApplicationSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Invalid application input.');
  }
  const input = parsed.data;

  const owner = await prisma.user.findFirst({
    where: { id: input.ownerId, role: 'program_officer' },
  });
  if (!owner) {
    throw new AppError(400, 'Owning program officer must be a valid program officer account.');
  }

  const createdId = await prisma.$transaction(async (tx) => {
    const round = await tx.fundingRound.upsert({
      where: { name: input.fundingRound },
      update: {},
      create: { name: input.fundingRound },
    });

    const app = await tx.application.create({
      data: {
        applicantOrganization: input.applicantOrganization,
        contactEmail: input.contactEmail,
        fundingRoundId: round.id,
        amountRequested: new Prisma.Decimal(input.amountRequested),
        submissionDate: new Date(`${input.submissionDate}T00:00:00.000Z`),
        ownerId: owner.id,
      },
    });

    await recordApplicationEvent(tx, {
      applicationId: app.id,
      actorId: actor.id,
      eventType: 'created',
      summary: `Application created for ${input.applicantOrganization} ($${input.amountRequested} in ${round.name})`,
      metadata: {
        applicantOrganization: input.applicantOrganization,
        fundingRound: round.name,
        amountRequested: input.amountRequested,
        ownerName: owner.name,
      },
    });

    return app.id;
  });

  return getApplicationDetail(prisma, actor, createdId);
}

export async function updateApplication(
  prisma: PrismaClient,
  actor: AuthUser,
  applicationId: number,
  rawBody: unknown
) {
  const parsed = updateApplicationSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Invalid application update.');
  }
  const input = parsed.data;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.application.findUnique({
      where: { id: applicationId },
      include: { fundingRound: true },
    });
    if (!existing) {
      throw new AppError(404, 'Application not found.');
    }

    let fundingRoundId = existing.fundingRoundId;
    let roundName = existing.fundingRound.name;
    if (input.fundingRound) {
      const round = await tx.fundingRound.upsert({
        where: { name: input.fundingRound },
        update: {},
        create: { name: input.fundingRound },
      });
      fundingRoundId = round.id;
      roundName = round.name;
    }

    let ownerId = existing.ownerId;
    if (input.ownerId !== undefined) {
      const owner = await tx.user.findFirst({
        where: { id: input.ownerId, role: 'program_officer' },
      });
      if (!owner) {
        throw new AppError(400, 'Owning program officer must be a valid program officer account.');
      }
      ownerId = owner.id;
    }

    const updated = await tx.application.update({
      where: { id: applicationId },
      data: {
        applicantOrganization: input.applicantOrganization ?? existing.applicantOrganization,
        contactEmail: input.contactEmail ?? existing.contactEmail,
        fundingRoundId,
        amountRequested: input.amountRequested
          ? new Prisma.Decimal(input.amountRequested)
          : existing.amountRequested,
        submissionDate: input.submissionDate
          ? new Date(`${input.submissionDate}T00:00:00.000Z`)
          : existing.submissionDate,
        ownerId,
      },
    });

    await recordApplicationEvent(tx, {
      applicationId,
      actorId: actor.id,
      eventType: 'updated',
      summary: `Application details updated by ${actor.name}`,
      metadata: {
        applicantOrganization: updated.applicantOrganization,
        fundingRound: roundName,
        amountRequested: formatPrismaDecimal(updated.amountRequested),
      },
    });
  });

  return getApplicationDetail(prisma, actor, applicationId);
}

export async function setApplicationArchived(
  prisma: PrismaClient,
  actor: AuthUser,
  applicationId: number,
  shouldArchive: boolean
) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.application.findUnique({ where: { id: applicationId } });
    if (!existing) {
      throw new AppError(404, 'Application not found.');
    }
    if (shouldArchive && existing.archivedAt) {
      throw new AppError(400, 'Application is already archived.');
    }
    if (!shouldArchive && !existing.archivedAt) {
      throw new AppError(400, 'Application is not archived.');
    }

    await tx.application.update({
      where: { id: applicationId },
      data: { archivedAt: shouldArchive ? new Date() : null },
    });

    await recordApplicationEvent(tx, {
      applicationId,
      actorId: actor.id,
      eventType: shouldArchive ? 'archived' : 'restored',
      summary: shouldArchive
        ? `Application archived by ${actor.name}`
        : `Application restored from archive by ${actor.name}`,
    });
  });

  return getApplicationDetail(prisma, actor, applicationId);
}
