import type { PrismaClient } from '@prisma/client';
import {
  MIN_REVIEWS_FOR_DECISION,
  transitionStatusSchema,
  type ApplicationStatus,
} from '@grant-review/shared';
import { AppError } from '../../errors.js';
import type { AuthUser } from '../../middleware/auth.js';
import { getApplicationDetail } from '../applications/applications.service.js';
import { recordApplicationEvent } from '../events/events.service.js';

const ALLOWED_NEXT: Record<ApplicationStatus, ApplicationStatus | null> = {
  Submitted: 'Assigned',
  Assigned: 'Under Review',
  'Under Review': 'Decided',
  Decided: null,
};

export async function transitionApplicationStatus(
  prisma: PrismaClient,
  actor: AuthUser,
  applicationId: number,
  rawBody: unknown
) {
  const parsed = transitionStatusSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Invalid status transition input.');
  }

  const { status: nextStatus, decisionOutcome, decisionNotes } = parsed.data;

  await prisma.$transaction(async (tx) => {
    const app = await tx.application.findUnique({ where: { id: applicationId } });
    if (!app) {
      throw new AppError(404, 'Application not found.');
    }
    if (app.archivedAt) {
      throw new AppError(400, 'Cannot change status of an archived application. Restore it first.');
    }

    const currentStatus = app.status as ApplicationStatus;
    if (currentStatus === nextStatus) {
      throw new AppError(400, `Application is already in '${currentStatus}' status.`);
    }

    if (ALLOWED_NEXT[currentStatus] !== nextStatus) {
      throw new AppError(
        400,
        `Invalid status transition from '${currentStatus}' to '${nextStatus}'. Applications must move through Submitted -> Assigned -> Under Review -> Decided.`
      );
    }

    if (nextStatus === 'Assigned' || nextStatus === 'Under Review') {
      const assignedCount = await tx.assignment.count({
        where: { applicationId, removedAt: null },
      });
      if (assignedCount < 1) {
        throw new AppError(
          400,
          `Cannot move to ${nextStatus}: assign at least one reviewer first.`
        );
      }
    }

    if (nextStatus === 'Decided') {
      const completedCount = await tx.review.count({
        where: { applicationId, status: 'completed' },
      });
      if (completedCount < MIN_REVIEWS_FOR_DECISION) {
        throw new AppError(
          400,
          `Cannot move to Decided: at least ${MIN_REVIEWS_FOR_DECISION} completed reviews are required (currently has ${completedCount}).`
        );
      }
    }

    const finalOutcome = nextStatus === 'Decided' ? decisionOutcome || 'Approved' : null;
    const finalNotes =
      nextStatus === 'Decided' && decisionNotes ? decisionNotes.trim() : null;
    const decidedAt = nextStatus === 'Decided' ? new Date() : null;

    await tx.application.update({
      where: { id: applicationId },
      data: {
        status: nextStatus,
        ...(finalOutcome ? { decisionOutcome: finalOutcome } : {}),
        ...(finalNotes !== null ? { decisionNotes: finalNotes } : {}),
        ...(decidedAt ? { decidedAt } : {}),
      },
    });

    await recordApplicationEvent(tx, {
      applicationId,
      actorId: actor.id,
      eventType: 'status_changed',
      summary: `Status changed from ${currentStatus} to ${nextStatus}${
        finalOutcome ? ` (${finalOutcome})` : ''
      }`,
      metadata: {
        oldStatus: currentStatus,
        newStatus: nextStatus,
        decisionOutcome: finalOutcome,
        decisionNotes: finalNotes,
      },
    });
  });

  return getApplicationDetail(prisma, actor, applicationId);
}
