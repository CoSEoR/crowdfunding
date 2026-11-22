import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth, requireNotBanned } from '../middleware/auth.js';
import {
  finalizeExpiredProjectIfNeeded,
  recalculateActiveProjectAggregates,
} from '../services/projectFunding.js';
import { notifyGoalReachedIfNeeded } from '../services/notifications.js';

export const rewardsRouter = Router();

const createRewardSchema = z.object({
  title: z.string().trim().min(1, 'Укажите название награды').max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  imagePath: z.string().trim().max(500).nullable().optional(),
  price: z.number().positive('Стоимость должна быть больше 0').max(100_000_000),
  quantityLimit: z.number().int().min(1).nullable().optional(),
});

const updateRewardSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  imagePath: z.string().trim().max(500).nullable().optional(),
  price: z.number().positive().max(100_000_000).optional(),
  quantityLimit: z.number().int().min(1).nullable().optional(),
  isActive: z.boolean().optional(),
});

const createOrderSchema = z.object({
  quantity: z.number().int().min(1, 'Минимальное количество — 1').max(100),
  idempotencyKey: z.string().uuid('Некорректный idempotencyKey'),
});

rewardsRouter.post(
  '/projects/:projectId/rewards',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.projectId);
    const parsed = createRewardSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные награды', parsed.error.flatten());
    }

    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Добавлять награды может только автор проекта');
    }
    if (project.publicationStatus === 'blocked' || project.fundingStatus !== 'active') {
      throw new AppError(400, 'EDIT_NOT_ALLOWED', 'Добавление наград недоступно в текущем статусе проекта');
    }

    const reward = await prisma.rewardItem.create({
      data: {
        projectId,
        title: parsed.data.title,
        description: parsed.data.description || null,
        imagePath: parsed.data.imagePath || null,
        price: Math.round(parsed.data.price * 100) / 100,
        quantityLimit: parsed.data.quantityLimit ?? null,
      },
    });

    res.status(201).json({ reward });
  }),
);

rewardsRouter.patch(
  '/rewards/:id',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const parsed = updateRewardSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные награды', parsed.error.flatten());
    }

    const reward = await prisma.rewardItem.findUnique({
      where: { id },
      include: { project: true, _count: { select: { orders: true } } },
    });
    if (!reward) throw new AppError(404, 'REWARD_NOT_FOUND', 'Награда не найдена');
    if (reward.project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Редактировать награду может только автор проекта');
    }
    if (reward.project.publicationStatus === 'blocked' || reward.project.fundingStatus !== 'active') {
      throw new AppError(400, 'EDIT_NOT_ALLOWED', 'Редактирование наград недоступно');
    }

    const hasOrders = reward._count.orders > 0;
    const data = parsed.data;

    if (hasOrders && data.title !== undefined && data.title !== reward.title) {
      throw new AppError(
        400,
        'REWARD_TITLE_LOCKED',
        'Нельзя менять название награды после того, как на неё уже оформлены заказы',
      );
    }

    if (
      data.quantityLimit !== undefined &&
      data.quantityLimit !== null &&
      data.quantityLimit < reward.quantityOrdered
    ) {
      throw new AppError(
        400,
        'LIMIT_BELOW_ORDERED',
        `Лимит не может быть меньше уже заказанного количества (${reward.quantityOrdered})`,
      );
    }

    const updated = await prisma.rewardItem.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.imagePath !== undefined ? { imagePath: data.imagePath } : {}),
        ...(data.price !== undefined ? { price: Math.round(data.price * 100) / 100 } : {}),
        ...(data.quantityLimit !== undefined ? { quantityLimit: data.quantityLimit } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });

    res.json({ reward: updated });
  }),
);

rewardsRouter.delete(
  '/rewards/:id',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const reward = await prisma.rewardItem.findUnique({
      where: { id },
      include: { project: true, _count: { select: { orders: true } } },
    });
    if (!reward) throw new AppError(404, 'REWARD_NOT_FOUND', 'Награда не найдена');
    if (reward.project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Удалять награду может только автор проекта');
    }
    if (reward.project.publicationStatus === 'blocked' || reward.project.fundingStatus !== 'active') {
      throw new AppError(400, 'EDIT_NOT_ALLOWED', 'Удаление наград недоступно');
    }

    if (reward._count.orders > 0) {
      throw new AppError(
        400,
        'REWARD_HAS_ORDERS',
        'Нельзя удалить награду, на которую уже есть заказы. Вы можете скрыть её.',
      );
    }

    await prisma.rewardItem.delete({ where: { id } });
    res.json({ ok: true });
  }),
);

rewardsRouter.post(
  '/rewards/:id/orders',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rewardId = String(req.params.id);
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные заказа', parsed.error.flatten());
    }

    const { quantity, idempotencyKey } = parsed.data;
    const userId = req.currentUser!.id;

    const existingByKey = await prisma.rewardOrder.findUnique({ where: { idempotencyKey } });
    if (existingByKey) {
      if (existingByKey.rewardItemId !== rewardId || existingByKey.quantity !== quantity) {
        throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'Ключ операции уже использован с другими параметрами');
      }
      res.status(200).json({ order: existingByKey, deduplicated: true });
      return;
    }

    const rewardMeta = await prisma.rewardItem.findUnique({
      where: { id: rewardId },
      select: { projectId: true },
    });
    if (!rewardMeta) {
      throw new AppError(404, 'REWARD_NOT_FOUND', 'Награда не найдена');
    }

    await finalizeExpiredProjectIfNeeded(rewardMeta.projectId);

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM projects WHERE id = ${rewardMeta.projectId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM reward_items WHERE id = ${rewardId}::uuid FOR UPDATE`;

      const reward = await tx.rewardItem.findUnique({
        where: { id: rewardId },
        include: { project: true },
      });

      if (!reward) throw new AppError(404, 'REWARD_NOT_FOUND', 'Награда не найдена');
      if (!reward.isActive) {
        throw new AppError(400, 'REWARD_INACTIVE', 'Награда скрыта автором и недоступна для заказа');
      }
      if (reward.project.publicationStatus === 'blocked') {
        throw new AppError(400, 'PROJECT_BLOCKED', 'Нельзя заказать награду заблокированного проекта');
      }
      if (reward.project.fundingStatus !== 'active') {
        throw new AppError(400, 'FUNDING_CLOSED', 'Покупка наград недоступна после завершения сбора');
      }

      if (
        reward.quantityLimit !== null &&
        reward.quantityOrdered + quantity > reward.quantityLimit
      ) {
        throw new AppError(
          400,
          'REWARD_LIMIT_EXCEEDED',
          'Недостаточно доступных экземпляров награды',
        );
      }

      const unitPrice = Number(reward.price);
      const totalAmount = Math.round(unitPrice * quantity * 100) / 100;

      const order = await tx.rewardOrder.create({
        data: {
          projectId: reward.projectId,
          rewardItemId: reward.id,
          userId,
          quantity,
          unitPrice,
          totalAmount,
          status: 'pending',
          idempotencyKey,
        },
      });

      await tx.rewardOrderEvent.create({
        data: {
          rewardOrderId: order.id,
          oldStatus: null,
          newStatus: 'pending',
          reason: 'Оформление демонстрационного заказа награды',
          actorId: userId,
        },
      });

      await tx.rewardItem.update({
        where: { id: reward.id },
        data: { quantityOrdered: { increment: quantity } },
      });

      const updatedProject = await recalculateActiveProjectAggregates(tx, reward.projectId);
      return { order, project: updatedProject };
    });

    await notifyGoalReachedIfNeeded(rewardMeta.projectId).catch((err) =>
      console.error('[notifyGoalReached]', err),
    );

    res.status(201).json({
      order: result.order,
      projectAggregates: {
        collectedAmount: result.project.collectedAmount,
        supportersCount: result.project.supportersCount,
      },
    });
  }),
);
