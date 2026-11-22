import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import {
  finalizeExpiredProjectIfNeeded,
  recalculateActiveProjectAggregates,
} from '../services/projectFunding.js';
import { notifyGoalReachedIfNeeded } from '../services/notifications.js';

export const pledgesRouter = Router();

const createPledgeSchema = z.object({
  amount: z
    .number()
    .min(50, 'Минимальная сумма поддержки — 50 ₽')
    .max(10_000_000, 'Максимальная сумма разовой поддержки — 10 000 000 ₽'),
  idempotencyKey: z.string().uuid('Некорректный idempotencyKey'),
  guestEmail: z.string().trim().email('Укажите корректный email').max(255).optional(),
  guestName: z.string().trim().max(150).optional(),
});

pledgesRouter.post(
  '/projects/:projectId/pledges',
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.projectId);
    const parsed = createPledgeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные поддержки', parsed.error.flatten());
    }

    const { amount, idempotencyKey, guestEmail, guestName } = parsed.data;
    const roundedAmount = Math.round(amount * 100) / 100;
    const userId = req.currentUser?.id ?? null;

    if (!userId && !guestEmail) {
      throw new AppError(
        400,
        'GUEST_EMAIL_REQUIRED',
        'Для гостевой поддержки необходимо указать email',
      );
    }

    // Check idempotency before anything else
    const existingByKey = await prisma.pledge.findUnique({ where: { idempotencyKey } });
    if (existingByKey) {
      if (
        existingByKey.projectId !== projectId ||
        Number(existingByKey.amount) !== roundedAmount
      ) {
        throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'Ключ операции уже использован с другими параметрами');
      }
      res.status(200).json({ pledge: existingByKey, deduplicated: true });
      return;
    }

    await finalizeExpiredProjectIfNeeded(projectId);

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`;

      const project = await tx.project.findUnique({ where: { id: projectId } });
      if (!project) {
        throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
      }
      if (project.publicationStatus === 'blocked') {
        throw new AppError(400, 'PROJECT_BLOCKED', 'Нельзя поддержать заблокированный проект');
      }
      if (project.fundingStatus !== 'active') {
        throw new AppError(400, 'FUNDING_CLOSED', 'Сбор средств по проекту уже завершён');
      }

      const againByKey = await tx.pledge.findUnique({ where: { idempotencyKey } });
      if (againByKey) {
        return { pledge: againByKey, project, deduplicated: true };
      }

      const pledge = await tx.pledge.create({
        data: {
          projectId,
          userId,
          guestEmail: userId ? null : guestEmail!.toLowerCase(),
          guestName: userId ? null : guestName?.trim() || null,
          amount: roundedAmount,
          status: 'pending',
          idempotencyKey,
        },
      });

      await tx.pledgeEvent.create({
        data: {
          pledgeId: pledge.id,
          oldStatus: null,
          newStatus: 'pending',
          reason: 'Создание демонстрационной поддержки',
          actorId: userId,
        },
      });

      const updatedProject = await recalculateActiveProjectAggregates(tx, projectId);
      return { pledge, project: updatedProject, deduplicated: false };
    });

    if (!result.deduplicated) {
      await notifyGoalReachedIfNeeded(projectId).catch((err) =>
        console.error('[notifyGoalReached]', err),
      );
    }

    res.status(result.deduplicated ? 200 : 201).json({
      pledge: result.pledge,
      projectAggregates: {
        collectedAmount: result.project.collectedAmount,
        supportersCount: result.project.supportersCount,
      },
    });
  }),
);

pledgesRouter.get(
  '/pledges/my',
  requireAuth,
  asyncHandler(async (req, res) => {
    const pledges = await prisma.pledge.findMany({
      where: { userId: req.currentUser!.id },
      include: {
        project: {
          select: {
            id: true,
            title: true,
            slug: true,
            fundingStatus: true,
            publicationStatus: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ pledges });
  }),
);
