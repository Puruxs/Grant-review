import { Prisma } from '@prisma/client';
import type { EventType } from '@grant-review/shared';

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
