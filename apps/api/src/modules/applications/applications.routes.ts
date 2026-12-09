import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import {
  createApplication,
  getApplicationDetail,
  listApplications,
  listFundingRounds,
  setApplicationArchived,
  updateApplication,
} from './applications.service.js';

export function createApplicationsRouter(prisma: PrismaClient, jwtSecret: string) {
  const router = Router();
  const requireAuth = createRequireAuth(prisma, jwtSecret);
  router.use(requireAuth);

  router.get('/rounds', async (_req, res, next) => {
    try {
      const rounds = await listFundingRounds(prisma);
      res.json({ rounds });
    } catch (err) {
      next(err);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const result = await listApplications(prisma, req.user!, req.query as Record<string, string>);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireRole('program_officer'), async (req, res, next) => {
    try {
      const detail = await createApplication(prisma, req.user!, req.body);
      res.status(201).json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const detail = await getApplicationDetail(prisma, req.user!, Number(req.params.id));
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', requireRole('program_officer'), async (req, res, next) => {
    try {
      const detail = await updateApplication(prisma, req.user!, Number(req.params.id), req.body);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/archive', requireRole('program_officer'), async (req, res, next) => {
    try {
      const detail = await setApplicationArchived(prisma, req.user!, Number(req.params.id), true);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/restore', requireRole('program_officer'), async (req, res, next) => {
    try {
      const detail = await setApplicationArchived(prisma, req.user!, Number(req.params.id), false);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
