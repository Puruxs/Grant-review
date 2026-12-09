import type { PrismaClient } from '@prisma/client';
import { MAX_ACTIVE_ASSIGNMENTS, type UserRole } from '@grant-review/shared';
import { AppError } from '../../errors.js';
import { signAuthToken, verifyPassword, type AuthUser } from '../../middleware/auth.js';

export async function getActiveAssignmentCount(
  prisma: PrismaClient,
  reviewerId: number
): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ count: bigint | number }>>`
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

export async function authenticateUser(
  prisma: PrismaClient,
  jwtSecret: string,
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const authUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
  };
  const token = signAuthToken(authUser, jwtSecret);
  return { token, user: authUser };
}

export async function getCurrentUserProfile(prisma: PrismaClient, user: AuthUser) {
  if (user.role === 'reviewer') {
    const activeAssignments = await getActiveAssignmentCount(prisma, user.id);
    return {
      ...user,
      activeAssignments,
      maxAssignments: MAX_ACTIVE_ASSIGNMENTS,
    };
  }
  return user;
}

export async function listUsersByRole(prisma: PrismaClient, roleFilter?: UserRole) {
  const users = await prisma.user.findMany({
    where: roleFilter ? { role: roleFilter } : undefined,
    select: { id: true, name: true, email: true, role: true },
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  });

  return Promise.all(
    users.map(async (u) => {
      if (u.role === 'reviewer') {
        const activeAssignments = await getActiveAssignmentCount(prisma, u.id);
        return {
          ...u,
          activeAssignments,
          maxAssignments: MAX_ACTIVE_ASSIGNMENTS,
        };
      }
      return u;
    })
  );
}
