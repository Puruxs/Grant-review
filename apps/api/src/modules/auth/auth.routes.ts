import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { loginSchema, USER_ROLES, type UserRole } from '@grant-review/shared';
import { AppError } from '../../errors.js';
import { createRequireAuth } from '../../middleware/auth.js';
import {
  authenticateUser,
  getCurrentUserProfile,
  listUsersByRole,
} from './auth.service.js';

export function createAuthRouter(prisma: PrismaClient, jwtSecret: string, isProd: boolean) {
  const router = Router();
  const requireAuth = createRequireAuth(prisma, jwtSecret);

  router.post('/login', async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, parsed.error.errors[0]?.message || 'Invalid credentials payload.');
      }

      const { token, user } = await authenticateUser(
        prisma,
        jwtSecret,
        parsed.data.email,
        parsed.data.password
      );

      res.cookie('auth_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.json({ token, user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie('auth_token');
    res.json({ ok: true });
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const profile = await getCurrentUserProfile(prisma, req.user!);
      res.json({ user: profile });
    } catch (err) {
      next(err);
    }
  });

  router.get('/users', requireAuth, async (req, res, next) => {
    try {
      const rawRole = req.query.role ? String(req.query.role) : undefined;
      let roleFilter: UserRole | undefined;
      if (rawRole) {
        if (!USER_ROLES.includes(rawRole as UserRole)) {
          throw new AppError(400, `Invalid role filter '${rawRole}'.`);
        }
        roleFilter = rawRole as UserRole;
      }
      const users = await listUsersByRole(prisma, roleFilter);
      res.json({ users });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
