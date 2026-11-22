import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';

export const notificationsRouter = Router();

const projectNotifSchema = z.object({
  commentsDisabled: z.boolean(),
});

notificationsRouter.get(
  '/notifications',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const isStaff = req.currentUser!.roles.some((r) => r === 'moderator' || r === 'admin');

    const [items, unreadCount, activeReportTargets] = await Promise.all([
      prisma.notification.findMany({
        where: { recipientId: userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.notification.count({
        where: { recipientId: userId, isRead: false },
      }),
      isStaff
        ? prisma.$queryRaw<Array<{ cnt: bigint }>>(Prisma.sql`
            SELECT COUNT(DISTINCT COALESCE(
              CASE WHEN project_id IS NOT NULL THEN 'p:' || project_id::text END,
              CASE WHEN reported_user_id IS NOT NULL THEN 'u:' || reported_user_id::text END,
              CASE WHEN comment_id IS NOT NULL THEN 'c:' || comment_id::text END
            ))::bigint AS cnt
            FROM reports
            WHERE status IN ('new', 'in_review')
          `)
        : Promise.resolve([{ cnt: BigInt(0) }]),
    ]);

    res.json({
      notifications: items,
      unreadCount,
      moderationTargetsCount: Number(activeReportTargets[0]?.cnt ?? 0),
    });
  }),
);

notificationsRouter.post(
  '/notifications/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const notif = await prisma.notification.findUnique({ where: { id } });
    if (!notif || notif.recipientId !== req.currentUser!.id) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Уведомление не найдено');
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    res.json({ notification: updated });
  }),
);

notificationsRouter.post(
  '/notifications/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { recipientId: req.currentUser!.id, isRead: false },
      data: { isRead: true },
    });
    res.json({ ok: true });
  }),
);

notificationsRouter.patch(
  '/projects/:projectId/notification-settings',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.projectId);
    const parsed = projectNotifSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные', parsed.error.flatten());
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { authorId: true },
    });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Настройки доступны только автору проекта');
    }

    const pref = await prisma.projectNotificationSettings.upsert({
      where: {
        userId_projectId: { userId: req.currentUser!.id, projectId },
      },
      create: {
        userId: req.currentUser!.id,
        projectId,
        commentsDisabled: parsed.data.commentsDisabled,
      },
      update: {
        commentsDisabled: parsed.data.commentsDisabled,
      },
    });

    res.json({ settings: pref });
  }),
);
