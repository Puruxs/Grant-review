import type { Prisma, PrismaClient } from '@prisma/client';
import {
  MAX_ACTIVE_ASSIGNMENTS,
  assignReviewerSchema,
  declareConflictSchema,
  updateDueDateSchema,
} from '@grant-review/shared';
import { AppError } from '../../errors.js';
import type { AuthUser } from '../../middleware/auth.js';
import { getApplicationDetail, toIsoDateOnly } from '../applications/applications.service.js';
import { recordApplicationEvent } from '../events/events.service.js';

export async function getActiveAssignmentCountInTx(
  tx: Prisma.TransactionClient,
  reviewerId: number
): Promise<number> {
  const rows = await tx.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*)::int AS count
    FROM assignments a
    JOIN applications app ON app.id = a.application_id
    LEFT JOIN reviews r
      ON r.application_id = a.application_id AND r.reviewer_id = a.reviewer_id
    WHERE a.reviewer_id = ${reviewerId}
      AND a.removed_at IS NULL
      AND app.archived_at IS NULL
      AND (r.id IS NULL OR r.status != 'completed')
  `;
  return Number(rows[0]?.count ?? 0);
}

/**
 * Concurrency-safe single-reviewer assignment executed inside an existing Prisma transaction.
 * Locks the reviewer row (`FOR UPDATE`) to prevent two concurrent assignments from bypassing the 5-assignment limit.
 */
export async function assignReviewerInTx(
  tx: Prisma.TransactionClient,
  actor: AuthUser,
  applicationId: number,
  reviewerId: number,
  dueDateStr: string
) {
  const lockedReviewer = await tx.$queryRaw<Array<{ id: number; name: string; role: string }>>`
    SELECT id, name, role FROM users WHERE id = ${reviewerId} FOR UPDATE
  `;
  const reviewer = lockedReviewer[0];
  if (!reviewer || reviewer.role !== 'reviewer') {
    throw new AppError(404, 'Reviewer account not found.');
  }

  const app = await tx.application.findUnique({ where: { id: applicationId } });
  if (!app) {
    throw new AppError(404, 'Application not found.');
  }
  if (app.archivedAt) {
    throw new AppError(400, 'Cannot assign reviewers to an archived application.');
  }
  if (app.status === 'Decided') {
    throw new AppError(400, 'Cannot assign reviewers to an application that is already Decided.');
  }

  const conflict = await tx.conflictOfInterest.findUnique({
    where: { applicationId_reviewerId: { applicationId, reviewerId } },
  });
  if (conflict) {
    throw new AppError(
      409,
      `Conflict of interest declared by ${reviewer.name}: ${conflict.reason}`
    );
  }

  const existingActive = await tx.assignment.findFirst({
    where: { applicationId, reviewerId, removedAt: null },
  });
  if (existingActive) {
    throw new AppError(409, `${reviewer.name} is already assigned to this application.`);
  }

  const activeCount = await getActiveAssignmentCountInTx(tx, reviewerId);
  if (activeCount >= MAX_ACTIVE_ASSIGNMENTS) {
    throw new AppError(
      409,
      `${reviewer.name} is already at the limit of ${MAX_ACTIVE_ASSIGNMENTS} active assignments.`
    );
  }

  const assignment = await tx.assignment.create({
    data: {
      applicationId,
      reviewerId,
      assignedById: actor.id,
      dueDate: new Date(`${dueDateStr}T00:00:00.000Z`),
    },
  });

  await recordApplicationEvent(tx, {
    applicationId,
    actorId: actor.id,
    eventType: 'reviewer_assigned',
    summary: `Assigned ${reviewer.name} for review (due ${dueDateStr})`,
    metadata: {
      reviewerId: reviewer.id,
      reviewerName: reviewer.name,
      dueDate: dueDateStr,
    },
  });

  if (app.status === 'Submitted') {
    await tx.application.update({
      where: { id: applicationId },
      data: { status: 'Assigned' },
    });
    await recordApplicationEvent(tx, {
      applicationId,
      actorId: actor.id,
      eventType: 'status_changed',
      summary: 'Status changed from Submitted to Assigned',
      metadata: {
        oldStatus: 'Submitted',
        newStatus: 'Assigned',
      },
    });
  }

  return { assignment, reviewer };
}

export async function assignReviewer(
  prisma: PrismaClient,
  actor: AuthUser,
  applicationId: number,
  rawBody: unknown
) {
  const parsed = assignReviewerSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Invalid assignment input.');
  }

  await prisma.$transaction((tx) =>
    assignReviewerInTx(tx, actor, applicationId, parsed.data.reviewerId, parsed.data.dueDate)
  );

  return getApplicationDetail(prisma, actor, applicationId);
}

export async function updateAssignmentDueDate(
  prisma: PrismaClient,
  actor: AuthUser,
  applicationId: number,
  assignmentId: number,
  rawBody: unknown
) {
  const parsed = updateDueDateSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Valid due date is required.');
  }

  await prisma.$transaction(async (tx) => {
    const assignment = await tx.assignment.findFirst({
      where: { id: assignmentId, applicationId, removedAt: null },
      include: { reviewer: { select: { id: true, name: true } } },
    });
    if (!assignment) {
      throw new AppError(404, 'Active assignment not found.');
    }

    const review = await tx.review.findUnique({
      where: {
        applicationId_reviewerId: { applicationId, reviewerId: assignment.reviewerId },
      },
    });
    if (review && review.status === 'completed') {
      throw new AppError(400, 'Cannot change due date after the review has been completed.');
    }

    const oldDueDate = toIsoDateOnly(assignment.dueDate);
    await tx.assignment.update({
      where: { id: assignmentId },
      data: { dueDate: new Date(`${parsed.data.dueDate}T00:00:00.000Z`) },
    });

    // Clear previous alert dismissals so if the new due date passes before completion, alert returns
    await tx.alertDismissal.deleteMany({
      where: { assignmentId },
    });

    await recordApplicationEvent(tx, {
      applicationId,
      actorId: actor.id,
      eventType: 'due_date_changed',
      summary: `Changed review due date for ${assignment.reviewer.name} from ${oldDueDate} to ${parsed.data.dueDate}`,
      metadata: {
        reviewerId: assignment.reviewerId,
        reviewerName: assignment.reviewer.name,
        oldDueDate,
        newDueDate: parsed.data.dueDate,
      },
    });
  });

  return getApplicationDetail(prisma, actor, applicationId);
}

export async function removeAssignment(
  prisma: PrismaClient,
  actor: AuthUser,
  applicationId: number,
  assignmentId: number
) {
  await prisma.$transaction(async (tx) => {
    const assignment = await tx.assignment.findFirst({
      where: { id: assignmentId, applicationId, removedAt: null },
      include: { reviewer: { select: { id: true, name: true } } },
    });
    if (!assignment) {
      throw new AppError(404, 'Active assignment not found.');
    }

    const review = await tx.review.findUnique({
      where: {
        applicationId_reviewerId: { applicationId, reviewerId: assignment.reviewerId },
      },
    });
    if (review && review.status === 'completed') {
      throw new AppError(400, 'Cannot remove an assignment after its review has been completed.');
    }

    await tx.assignment.update({
      where: { id: assignmentId },
      data: {
        removedAt: new Date(),
        removedById: actor.id,
      },
    });

    await recordApplicationEvent(tx, {
      applicationId,
      actorId: actor.id,
      eventType: 'reviewer_removed',
      summary: `Removed ${assignment.reviewer.name} from review assignment`,
      metadata: {
        reviewerId: assignment.reviewerId,
        reviewerName: assignment.reviewer.name,
      },
    });
  });

  return getApplicationDetail(prisma, actor, applicationId);
}

export async function declareConflict(
  prisma: PrismaClient,
  reviewer: AuthUser,
  applicationId: number,
  rawBody: unknown
) {
  const parsed = declareConflictSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Conflict reason is required.');
  }

  await prisma.$transaction(async (tx) => {
    const app = await tx.application.findUnique({ where: { id: applicationId } });
    if (!app || app.archivedAt) {
      throw new AppError(404, 'Application not found.');
    }

    const activeAssignment = await tx.assignment.findFirst({
      where: { applicationId, reviewerId: reviewer.id, removedAt: null },
    });
    if (!activeAssignment) {
      throw new AppError(
        403,
        'You can only declare a conflict of interest on an application assigned to you.'
      );
    }

    const completedReview = await tx.review.findFirst({
      where: { applicationId, reviewerId: reviewer.id, status: 'completed' },
    });
    if (completedReview) {
      throw new AppError(409, 'Cannot declare a conflict of interest after completing a review.');
    }

    const existingConflict = await tx.conflictOfInterest.findUnique({
      where: { applicationId_reviewerId: { applicationId, reviewerId: reviewer.id } },
    });
    if (existingConflict) {
      throw new AppError(409, 'Conflict of interest has already been declared for this application.');
    }

    await tx.conflictOfInterest.create({
      data: {
        applicationId,
        reviewerId: reviewer.id,
        reason: parsed.data.reason,
      },
    });

    await tx.assignment.update({
      where: { id: activeAssignment.id },
      data: {
        removedAt: new Date(),
        removedById: reviewer.id,
      },
    });

    await tx.review.deleteMany({
      where: { applicationId, reviewerId: reviewer.id, status: 'draft' },
    });

    await recordApplicationEvent(tx, {
      applicationId,
      actorId: reviewer.id,
      eventType: 'conflict_declared',
      summary: `${reviewer.name} declared a conflict of interest: "${parsed.data.reason}"`,
      metadata: { reviewerId: reviewer.id, reason: parsed.data.reason },
    });

    await recordApplicationEvent(tx, {
      applicationId,
      actorId: reviewer.id,
      eventType: 'reviewer_removed',
      summary: `${reviewer.name} automatically unassigned due to declared conflict of interest`,
      metadata: { reviewerId: reviewer.id, reviewerName: reviewer.name },
    });
  });

  return { ok: true, message: 'Conflict of interest recorded and assignment removed.' };
}
