import { Prisma, type PrismaClient } from '@prisma/client';
import {
  APPLICATION_STATUSES,
  MAX_ACTIVE_ASSIGNMENTS,
  MIN_REVIEWS_FOR_DECISION,
} from '@grant-review/shared';
import type { AuthUser } from '../../middleware/auth.js';
import {
  formatPrismaDecimal,
  todayUtcDateString,
} from '../applications/applications.service.js';

export async function getDashboardStats(
  prisma: PrismaClient,
  user: AuthUser,
  todayStr = todayUtcDateString()
) {
  const isReviewer = user.role === 'reviewer';
  const scopeJoin = isReviewer
    ? Prisma.sql`JOIN assignments a_scope ON a_scope.application_id = app.id AND a_scope.reviewer_id = ${user.id} AND a_scope.removed_at IS NULL`
    : Prisma.empty;

  const currentMonth = todayStr.slice(0, 7);
  const monthStart = `${currentMonth}-01`;

  const [openRow] = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*)::int AS count
    FROM applications app
    ${scopeJoin}
    WHERE app.archived_at IS NULL AND app.status != 'Decided'
  `;

  const overdueReviewerFilter = isReviewer
    ? Prisma.sql`AND a_od.reviewer_id = ${user.id}`
    : Prisma.empty;

  const [overdueRow] = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(DISTINCT app.id)::int AS count
    FROM applications app
    ${scopeJoin}
    JOIN assignments a_od ON a_od.application_id = app.id AND a_od.removed_at IS NULL
    LEFT JOIN reviews r_od ON r_od.application_id = a_od.application_id AND r_od.reviewer_id = a_od.reviewer_id
    WHERE app.archived_at IS NULL
      AND a_od.due_date < ${todayStr}::date
      AND (r_od.id IS NULL OR r_od.status != 'completed')
      ${overdueReviewerFilter}
  `;

  const [readyRow] = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*)::int AS count
    FROM applications app
    ${scopeJoin}
    WHERE app.archived_at IS NULL
      AND app.status != 'Decided'
      AND (
        SELECT COUNT(*) FROM reviews r
        WHERE r.application_id = app.id AND r.status = 'completed'
      ) >= ${MIN_REVIEWS_FOR_DECISION}
  `;

  const [monthRow] = await prisma.$queryRaw<Array<{ total: Prisma.Decimal | string }>>`
    SELECT COALESCE(SUM(app.amount_requested), 0.00) AS total
    FROM applications app
    ${scopeJoin}
    WHERE app.archived_at IS NULL
      AND app.submission_date >= ${monthStart}::date
      AND app.submission_date < (${monthStart}::date + INTERVAL '1 month')
  `;

  const statusRows = await prisma.$queryRaw<
    Array<{ status: string; count: number; total: Prisma.Decimal | string }>
  >`
    SELECT app.status, COUNT(*)::int AS count, COALESCE(SUM(app.amount_requested), 0.00) AS total
    FROM applications app
    ${scopeJoin}
    WHERE app.archived_at IS NULL
    GROUP BY app.status
  `;
  const byStatusMap = new Map(statusRows.map((r) => [r.status, r]));
  const byStatus = APPLICATION_STATUSES.map((status) => {
    const row = byStatusMap.get(status);
    return {
      status,
      count: row ? Number(row.count) : 0,
      amountRequested: row ? formatPrismaDecimal(row.total) : '0.00',
    };
  });

  const roundRows = await prisma.$queryRaw<
    Array<{ funding_round: string; count: number; total: Prisma.Decimal | string }>
  >`
    SELECT fr.name AS funding_round, COUNT(*)::int AS count, COALESCE(SUM(app.amount_requested), 0.00) AS total
    FROM applications app
    JOIN funding_rounds fr ON fr.id = app.funding_round_id
    ${scopeJoin}
    WHERE app.archived_at IS NULL
    GROUP BY fr.name
    ORDER BY count DESC, fr.name ASC
  `;
  const byRound = roundRows.map((r) => ({
    fundingRound: r.funding_round,
    count: Number(r.count),
    amountRequested: formatPrismaDecimal(r.total),
  }));

  // Build 8 weekly buckets (Monday..Sunday) ending with current week
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const todayUtc = new Date(Date.UTC(ty, tm - 1, td));
  const dayOfWeek = todayUtc.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const currentWeekMonday = new Date(Date.UTC(ty, tm - 1, td + diffToMonday));

  const weeks: Array<{ weekStart: string; weekEnd: string; label: string; count: number }> = [];
  for (let i = 7; i >= 0; i--) {
    const start = new Date(currentWeekMonday.getTime() - i * 7 * 86400000);
    const end = new Date(start.getTime() + 6 * 86400000);
    weeks.push({
      weekStart: start.toISOString().slice(0, 10),
      weekEnd: end.toISOString().slice(0, 10),
      label: start.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }),
      count: 0,
    });
  }

  const decidedRows = await prisma.$queryRaw<Array<{ decided_date: Date }>>`
    SELECT app.decided_at::date AS decided_date
    FROM applications app
    ${scopeJoin}
    WHERE app.archived_at IS NULL
      AND app.status = 'Decided'
      AND app.decided_at IS NOT NULL
      AND app.decided_at::date >= ${weeks[0].weekStart}::date
  `;
  for (const row of decidedRows) {
    const dStr = new Date(row.decided_date).toISOString().slice(0, 10);
    const bucket = weeks.find((w) => dStr >= w.weekStart && dStr <= w.weekEnd);
    if (bucket) {
      bucket.count += 1;
    }
  }

  const reviewers = isReviewer
    ? []
    : (
        await prisma.$queryRaw<
          Array<{
            id: number;
            name: string;
            email: string;
            active_assignments: number;
            completed_reviews: number;
          }>
        >`
          SELECT
            u.id,
            u.name,
            u.email,
            (
              SELECT COUNT(*)::int
              FROM assignments a
              JOIN applications app ON app.id = a.application_id
              LEFT JOIN reviews r ON r.application_id = a.application_id AND r.reviewer_id = a.reviewer_id
              WHERE a.reviewer_id = u.id
                AND a.removed_at IS NULL
                AND app.archived_at IS NULL
                AND (r.id IS NULL OR r.status != 'completed')
            ) AS active_assignments,
            (
              SELECT COUNT(*)::int
              FROM reviews r
              WHERE r.reviewer_id = u.id AND r.status = 'completed'
            ) AS completed_reviews
          FROM users u
          WHERE u.role = 'reviewer'
          ORDER BY active_assignments DESC, u.name ASC
        `
      ).map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        activeAssignments: Number(r.active_assignments),
        maxAssignments: MAX_ACTIVE_ASSIGNMENTS,
        completedReviews: Number(r.completed_reviews),
      }));

  return {
    headlines: {
      openApplications: Number(openRow?.count ?? 0),
      overdueApplications: Number(overdueRow?.count ?? 0),
      readyForDecision: Number(readyRow?.count ?? 0),
      amountRequestedThisMonth: formatPrismaDecimal(monthRow?.total ?? '0.00'),
      currentMonth,
    },
    byStatus,
    byRound,
    decidedPerWeek: weeks,
    reviewers,
  };
}
