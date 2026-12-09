import { Prisma, type PrismaClient } from '@prisma/client';
import { addCommentSchema, type EventType } from '@grant-review/shared';
import { AppError } from '../../errors.js';
import type { AuthUser } from '../../middleware/auth.js';

export type DbClient = Prisma.TransactionClient;

export async function recordApplicationEvent(
  tx: DbClient,
  params: {
    applicationId: number;
    actorId: number;
    eventType: EventType;
    summary: string;
    metadata?: Record<string, unknown> | null;
  }
) {
  return tx.applicationEvent.create({
    data: {
      applicationId: params.applicationId,
      actorId: params.actorId,
      eventType: params.eventType,
      summary: params.summary,
      metadata: params.metadata
        ? (params.metadata as Prisma.InputJsonValue)
        : Prisma.JsonNull,
    },
  });
}

export async function addApplicationComment(
  prisma: PrismaClient,
  actor: AuthUser,
  applicationId: number,
  rawBody: unknown
) {
  const parsed = addCommentSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.errors[0]?.message || 'Comment cannot be empty.');
  }

  const app = await prisma.application.findUnique({ where: { id: applicationId } });
  if (!app) {
    throw new AppError(404, 'Application not found.');
  }

  if (actor.role === 'reviewer') {
    const activeAssign = await prisma.assignment.findFirst({
      where: { applicationId, reviewerId: actor.id, removedAt: null },
    });
    if (!activeAssign || app.archivedAt) {
      throw new AppError(403, 'You can only comment on applications assigned to you.');
    }
  }

  await prisma.applicationEvent.create({
    data: {
      applicationId,
      actorId: actor.id,
      eventType: 'comment',
      summary: parsed.data.comment,
      metadata: {
        authorName: actor.name,
        authorRole: actor.role,
      } as Prisma.InputJsonValue,
    },
  });
}
