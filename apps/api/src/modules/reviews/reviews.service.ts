import type { PrismaClient } from '@prisma/client';
import { upsertReviewSchema } from '@grant-review/shared';
import { AppError } from '../../errors.js';
import type { AuthUser } from '../../middleware/auth.js';
import { getApplicationDetail } from '../applications/applications.service.js';
import { recordApplicationEvent } from '../events/events.service.js';

export async function upsertReview(
  prisma: PrismaClient,
  reviewer: AuthUser,
  applicationId: number,
  rawBody: unknown
) {
  const parsed = upsertReviewSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Invalid review input.');
  }

  const { impactScore, feasibilityScore, budgetScore, comments, submit } = parsed.data;
  if (submit && !comments.trim()) {
    throw new AppError(400, 'Written comments are required when completing a review.');
  }

  await prisma.$transaction(async (tx) => {
    const app = await tx.application.findUnique({ where: { id: applicationId } });
    if (!app || app.archivedAt) {
      throw new AppError(404, 'Application not found or archived.');
    }

    const activeAssign = await tx.assignment.findFirst({
      where: { applicationId, reviewerId: reviewer.id, removedAt: null },
    });
    if (!activeAssign) {
      throw new AppError(403, 'You are not actively assigned to review this application.');
    }

    const existing = await tx.review.findUnique({
      where: { applicationId_reviewerId: { applicationId, reviewerId: reviewer.id } },
    });
    if (existing && existing.status === 'completed') {
      throw new AppError(409, 'Completed reviews are locked and cannot be modified.');
    }

    const status = submit ? 'completed' : 'draft';
    const completedAt = submit ? new Date() : null;

    await tx.review.upsert({
      where: { applicationId_reviewerId: { applicationId, reviewerId: reviewer.id } },
      update: {
        impactScore,
        feasibilityScore,
        budgetScore,
        comments,
        status,
        completedAt,
      },
      create: {
        applicationId,
        reviewerId: reviewer.id,
        impactScore,
        feasibilityScore,
        budgetScore,
        comments,
        status,
        completedAt,
      },
    });

    if (submit) {
      await recordApplicationEvent(tx, {
        applicationId,
        actorId: reviewer.id,
        eventType: 'review_completed',
        summary: `${reviewer.name} completed review (Impact ${impactScore}/5, Feasibility ${feasibilityScore}/5, Budget ${budgetScore}/5)`,
        metadata: { impactScore, feasibilityScore, budgetScore },
      });
    }
  });

  return getApplicationDetail(prisma, reviewer, applicationId);
}
