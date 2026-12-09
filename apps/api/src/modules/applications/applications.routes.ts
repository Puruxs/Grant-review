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
import {
  assignReviewer,
  declareConflict,
  removeAssignment,
  updateAssignmentDueDate,
} from '../assignments/assignments.service.js';
import { transitionApplicationStatus } from './lifecycle.service.js';
import { upsertReview } from '../reviews/reviews.service.js';
import { addApplicationComment } from '../events/events.service.js';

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

  router.post('/:id/assignments', requireRole('program_officer'), async (req, res, next) => {
    try {
      const detail = await assignReviewer(prisma, req.user!, Number(req.params.id), req.body);
      res.status(201).json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id/assignments/:assignmentId',
    requireRole('program_officer'),
    async (req, res, next) => {
      try {
        const detail = await updateAssignmentDueDate(
          prisma,
          req.user!,
          Number(req.params.id),
          Number(req.params.assignmentId),
          req.body
        );
        res.json(detail);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/:id/assignments/:assignmentId',
    requireRole('program_officer'),
    async (req, res, next) => {
      try {
        const detail = await removeAssignment(
          prisma,
          req.user!,
          Number(req.params.id),
          Number(req.params.assignmentId)
        );
        res.json(detail);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/:id/conflict', requireRole('reviewer'), async (req, res, next) => {
    try {
      const result = await declareConflict(prisma, req.user!, Number(req.params.id), req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/status', requireRole('program_officer'), async (req, res, next) => {
    try {
      const detail = await transitionApplicationStatus(
        prisma,
        req.user!,
        Number(req.params.id),
        req.body
      );
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id/review', requireRole('reviewer'), async (req, res, next) => {
    try {
      const detail = await upsertReview(prisma, req.user!, Number(req.params.id), req.body);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/comments', async (req, res, next) => {
    try {
      const appId = Number(req.params.id);
      await addApplicationComment(prisma, req.user!, appId, req.body);
      const detail = await getApplicationDetail(prisma, req.user!, appId);
      res.status(201).json(detail);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
