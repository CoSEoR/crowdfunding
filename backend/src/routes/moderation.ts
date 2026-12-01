import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireNotBanned, requireRole } from '../middleware/auth.js';
import { blockProjectWithRefunds } from '../services/moderationService.js';
import { createNotificationSafe } from '../services/notifications.js';

export const moderationRouter = Router();

const createReportSchema = z.object({
  targetType: z.enum(['project', 'user', 'comment']),
  targetId: z.string().uuid(),
  reason: z.string().trim().min(5, 'Укажите причину жалобы (минимум 5 символов)').max(2000),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(3, 'Укажите причину (минимум 3 символа)').max(2000),
});

const resolveTargetReportsSchema = z.object({
  targetType: z.enum(['project', 'user', 'comment']),
  targetId: z.string().uuid(),
  status: z.enum(['in_review', 'accepted', 'rejected']),
});

const toggleModeratorSchema = z.object({
  isModerator: z.boolean(),
});

// User submits a report
moderationRouter.post(
  '/reports',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const parsed = createReportSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные жалобы', parsed.error.flatten());
    }

    const { targetType, targetId, reason } = parsed.data;
    const reporterId = req.currentUser!.id;

    if (targetType === 'project') {
      const p = await prisma.project.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!p) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    } else if (targetType === 'user') {
      if (targetId === reporterId) {
        throw new AppError(400, 'SELF_REPORT', 'Нельзя пожаловаться на самого себя');
      }
      const u = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!u) throw new AppError(404, 'USER_NOT_FOUND', 'Пользователь не найден');
    } else {
      const c = await prisma.comment.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!c) throw new AppError(404, 'COMMENT_NOT_FOUND', 'Комментарий не найден');
    }

    try {
      const report = await prisma.report.create({
        data: {
          reporterId,
          projectId: targetType === 'project' ? targetId : null,
          reportedUserId: targetType === 'user' ? targetId : null,
          commentId: targetType === 'comment' ? targetId : null,
          reason,
        },
      });
      res.status(201).json({ report });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError(
          409,
          'ACTIVE_REPORT_EXISTS',
          'У вас уже есть активная жалоба на этот объект',
        );
      }
      throw err;
    }
  }),
);

// Moderation queue grouped by target, ordered by unique reporters DESC
moderationRouter.get(
  '/moderation/queue',
  requireRole('moderator', 'admin'),
  asyncHandler(async (req, res) => {
    const filter = typeof req.query.status === 'string' ? req.query.status : 'active';

    const statusCondition =
      filter === 'resolved'
        ? Prisma.sql`r.status IN ('accepted', 'rejected')`
        : filter === 'all'
          ? Prisma.sql`1=1`
          : Prisma.sql`r.status IN ('new', 'in_review')`;

    const grouped = await prisma.$queryRaw<
      Array<{
        targetType: 'project' | 'user' | 'comment';
        targetId: string;
        uniqueReportersCount: bigint;
        latestCreatedAt: Date;
        statuses: string[];
      }>
    >(Prisma.sql`
      SELECT
        CASE
          WHEN r.project_id IS NOT NULL THEN 'project'
          WHEN r.reported_user_id IS NOT NULL THEN 'user'
          ELSE 'comment'
        END AS "targetType",
        COALESCE(r.project_id, r.reported_user_id, r.comment_id)::text AS "targetId",
        COUNT(DISTINCT r.reporter_id)::bigint AS "uniqueReportersCount",
        MAX(r.created_at) AS "latestCreatedAt",
        ARRAY_AGG(DISTINCT r.status::text) AS "statuses"
      FROM reports r
      WHERE ${statusCondition}
      GROUP BY 1, 2
      ORDER BY "uniqueReportersCount" DESC, "latestCreatedAt" DESC
      LIMIT 100
    `);

    const projectIds = grouped.filter((g) => g.targetType === 'project').map((g) => g.targetId);
    const userIds = grouped.filter((g) => g.targetType === 'user').map((g) => g.targetId);
    const commentIds = grouped.filter((g) => g.targetType === 'comment').map((g) => g.targetId);

    const [projects, users, comments, allReasons] = await Promise.all([
      projectIds.length
        ? prisma.project.findMany({
            where: { id: { in: projectIds } },
            select: {
              id: true,
              title: true,
              slug: true,
              publicationStatus: true,
              author: { select: { username: true, displayName: true } },
            },
          })
        : Promise.resolve([]),
      userIds.length
        ? prisma.user.findMany({
            where: { id: { in: userIds } },
            select: {
              id: true,
              username: true,
              displayName: true,
              isBanned: true,
              roles: { select: { role: { select: { code: true } } } },
            },
          })
        : Promise.resolve([]),
      commentIds.length
        ? prisma.comment.findMany({
            where: { id: { in: commentIds } },
            select: {
              id: true,
              content: true,
              isHidden: true,
              project: { select: { slug: true, title: true } },
              author: { select: { id: true, username: true, displayName: true } },
            },
          })
        : Promise.resolve([]),
      prisma.report.findMany({
        where: {
          OR: [
            ...(projectIds.length ? [{ projectId: { in: projectIds } }] : []),
            ...(userIds.length ? [{ reportedUserId: { in: userIds } }] : []),
            ...(commentIds.length ? [{ commentId: { in: commentIds } }] : []),
          ],
        },
        include: {
          reporter: { select: { username: true, displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const projectMap = new Map(projects.map((p) => [p.id, p]));
    const userMap = new Map(users.map((u) => [u.id, u]));
    const commentMap = new Map(comments.map((c) => [c.id, c]));

    const items = grouped.map((g) => {
      const targetReports = allReasons.filter((r) => {
        if (g.targetType === 'project') return r.projectId === g.targetId;
        if (g.targetType === 'user') return r.reportedUserId === g.targetId;
        return r.commentId === g.targetId;
      });

      const target =
        g.targetType === 'project'
          ? projectMap.get(g.targetId) ?? null
          : g.targetType === 'user'
            ? userMap.get(g.targetId) ?? null
            : commentMap.get(g.targetId) ?? null;

      return {
        targetType: g.targetType,
        targetId: g.targetId,
        uniqueReportersCount: Number(g.uniqueReportersCount),
        latestCreatedAt: g.latestCreatedAt,
        statuses: g.statuses,
        target,
        reports: targetReports.map((r) => ({
          id: r.id,
          reason: r.reason,
          status: r.status,
          createdAt: r.createdAt,
          reporter: r.reporter,
        })),
      };
    });

    res.json({ items });
  }),
);

// Update status of all active reports on a target
moderationRouter.patch(
  '/moderation/targets/status',
  requireRole('moderator', 'admin'),
  asyncHandler(async (req, res) => {
    const parsed = resolveTargetReportsSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные', parsed.error.flatten());
    }

    const { targetType, targetId, status } = parsed.data;
    const whereTarget =
      targetType === 'project'
        ? { projectId: targetId }
        : targetType === 'user'
          ? { reportedUserId: targetId }
          : { commentId: targetId };

    const updated = await prisma.report.updateMany({
      where: {
        ...whereTarget,
        status: { in: ['new', 'in_review'] },
      },
      data: {
        status,
        reviewedAt: status === 'in_review' ? null : new Date(),
        reviewedBy: status === 'in_review' ? null : req.currentUser!.id,
      },
    });

    res.json({ updatedCount: updated.count });
  }),
);

moderationRouter.post(
  '/moderation/projects/:id/block',
  requireRole('moderator', 'admin'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const parsed = reasonSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Укажите причину блокировки', parsed.error.flatten());
    }

    const project = await blockProjectWithRefunds(id, parsed.data.reason, req.currentUser!.id);
    await prisma.report.updateMany({
      where: { projectId: id, status: { in: ['new', 'in_review'] } },
      data: { status: 'accepted', reviewedAt: new Date(), reviewedBy: req.currentUser!.id },
    });

    res.json({ project });
  }),
);

moderationRouter.post(
  '/moderation/users/:id/ban',
  requireRole('moderator', 'admin'),
  asyncHandler(async (req, res) => {
    const targetUserId = String(req.params.id);
    const parsed = reasonSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Укажите причину блокировки', parsed.error.flatten());
    }

    if (targetUserId === req.currentUser!.id) {
      throw new AppError(400, 'SELF_BAN', 'Нельзя заблокировать самого себя');
    }

    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: { roles: { include: { role: true } } },
    });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Пользователь не найден');

    const targetIsStaff = target.roles.some(
      (r) => r.role.code === 'moderator' || r.role.code === 'admin',
    );
    if (targetIsStaff) {
      throw new AppError(
        403,
        'CANNOT_BAN_STAFF',
        'Нельзя заблокировать модератора или администратора',
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: { isBanned: true, bannedAt: new Date() },
      });

      await tx.moderationAction.create({
        data: {
          moderatorId: req.currentUser!.id,
          actionType: 'ban_user',
          targetUserId,
          reason: parsed.data.reason,
        },
      });

      await tx.report.updateMany({
        where: { reportedUserId: targetUserId, status: { in: ['new', 'in_review'] } },
        data: { status: 'accepted', reviewedAt: new Date(), reviewedBy: req.currentUser!.id },
      });
    });

    // Block all published projects of the banned user with refunds
    const userProjects = await prisma.project.findMany({
      where: { authorId: targetUserId, publicationStatus: 'published' },
      select: { id: true },
    });

    for (const p of userProjects) {
      await blockProjectWithRefunds(
        p.id,
        `Блокировка аккаунта автора: ${parsed.data.reason}`,
        req.currentUser!.id,
      );
    }

    await createNotificationSafe({
      recipientId: targetUserId,
      actorId: req.currentUser!.id,
      type: 'account_banned',
      entityType: 'user',
      entityId: targetUserId,
      message: `Ваш аккаунт заблокирован. Причина: ${parsed.data.reason}`,
      deduplicationKey: `account_banned:${targetUserId}`,
    }).catch((err) => console.error('[notify account_banned]', err));

    res.json({ ok: true });
  }),
);

moderationRouter.post(
  '/moderation/users/:id/unban',
  requireRole('moderator', 'admin'),
  asyncHandler(async (req, res) => {
    const targetUserId = String(req.params.id);
    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, isBanned: true },
    });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Пользователь не найден');

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: { isBanned: false, bannedAt: null },
      });

      await tx.moderationAction.create({
        data: {
          moderatorId: req.currentUser!.id,
          actionType: 'unban_user',
          targetUserId,
          reason: 'Разблокировка пользователя',
        },
      });
    });

    res.json({ ok: true });
  }),
);

moderationRouter.post(
  '/moderation/users/:id/warn',
  requireRole('moderator', 'admin'),
  asyncHandler(async (req, res) => {
    const targetUserId = String(req.params.id);
    const parsed = reasonSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Укажите причину предупреждения', parsed.error.flatten());
    }

    const target = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Пользователь не найден');

    const warning = await prisma.$transaction(async (tx) => {
      const created = await tx.userWarning.create({
        data: {
          userId: targetUserId,
          moderatorId: req.currentUser!.id,
          reason: parsed.data.reason,
        },
      });

      await tx.moderationAction.create({
        data: {
          moderatorId: req.currentUser!.id,
          actionType: 'warn_user',
          targetUserId,
          reason: parsed.data.reason,
        },
      });

      return created;
    });

    await createNotificationSafe({
      recipientId: targetUserId,
      actorId: req.currentUser!.id,
      type: 'user_warning',
      entityType: 'user_warning',
      entityId: warning.id,
      message: `Вы получили предупреждение от модератора: ${parsed.data.reason}`,
    }).catch((err) => console.error('[notify user_warning]', err));

    res.status(201).json({ warning });
  }),
);

moderationRouter.post(
  '/moderation/comments/:id/hide',
  requireRole('moderator', 'admin'),
  asyncHandler(async (req, res) => {
    const commentId = String(req.params.id);
    const parsed = reasonSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Укажите причину скрытия комментария', parsed.error.flatten());
    }

    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment) throw new AppError(404, 'COMMENT_NOT_FOUND', 'Комментарий не найден');

    const updated = await prisma.$transaction(async (tx) => {
      const c = await tx.comment.update({
        where: { id: commentId },
        data: {
          isHidden: true,
          hiddenReason: parsed.data.reason,
          hiddenBy: req.currentUser!.id,
          hiddenAt: new Date(),
        },
      });

      await tx.moderationAction.create({
        data: {
          moderatorId: req.currentUser!.id,
          actionType: 'hide_comment',
          commentId,
          reason: parsed.data.reason,
        },
      });

      await tx.report.updateMany({
        where: { commentId, status: { in: ['new', 'in_review'] } },
        data: { status: 'accepted', reviewedAt: new Date(), reviewedBy: req.currentUser!.id },
      });

      return c;
    });

    res.json({ comment: updated });
  }),
);

moderationRouter.get(
  '/moderation/actions',
  requireRole('moderator', 'admin'),
  asyncHandler(async (_req, res) => {
    const actions = await prisma.moderationAction.findMany({
      include: {
        moderator: { select: { username: true, displayName: true } },
        project: { select: { id: true, title: true, slug: true } },
        targetUser: { select: { id: true, username: true, displayName: true } },
        comment: { select: { id: true, content: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({ actions });
  }),
);

// Staff (moderators & admins): list users
moderationRouter.get(
  '/admin/users',
  requireRole('moderator', 'admin'),
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const users = await prisma.user.findMany({
      where: q
        ? {
            OR: [
              { username: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { displayName: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        isBanned: true,
        createdAt: true,
        roles: { select: { role: { select: { code: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({
      users: users.map((u) => ({
        ...u,
        roles: u.roles.map((r) => r.role.code),
      })),
    });
  }),
);

moderationRouter.post(
  '/admin/users/:id/moderator',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const targetUserId = String(req.params.id);
    const parsed = toggleModeratorSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные', parsed.error.flatten());
    }

    const modRole = await prisma.role.findUniqueOrThrow({ where: { code: 'moderator' } });

    if (parsed.data.isModerator) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: targetUserId, roleId: modRole.id } },
        update: {},
        create: {
          userId: targetUserId,
          roleId: modRole.id,
          assignedBy: req.currentUser!.id,
        },
      });
    } else {
      await prisma.userRole.deleteMany({
        where: { userId: targetUserId, roleId: modRole.id },
      });
    }

    res.json({ ok: true, isModerator: parsed.data.isModerator });
  }),
);
