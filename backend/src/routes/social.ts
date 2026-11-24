import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { checkAndAwardAchievementsForUser } from '../services/achievements.js';

export const socialRouter = Router();

socialRouter.post(
  '/projects/:projectId/follow',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.projectId);
    const userId = req.currentUser!.id;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, authorId: true, publicationStatus: true },
    });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.authorId === userId) {
      throw new AppError(400, 'SELF_FOLLOW_FORBIDDEN', 'Нельзя подписаться на собственный проект');
    }

    const existing = await prisma.projectFollow.findUnique({
      where: { userId_projectId: { userId, projectId } },
    });

    if (existing) {
      await prisma.projectFollow.delete({
        where: { userId_projectId: { userId, projectId } },
      });
      res.json({ following: false });
      return;
    }

    if (project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Нельзя подписаться на заблокированный проект');
    }

    await prisma.projectFollow.create({ data: { userId, projectId } });
    res.json({ following: true });

    await checkAndAwardAchievementsForUser(userId).catch((err) =>
      console.error('[achievements project follow]', err),
    );
    await checkAndAwardAchievementsForUser(project.authorId).catch((err) =>
      console.error('[achievements project author followers]', err),
    );
  }),
);

socialRouter.post(
  '/projects/:projectId/bookmark',
  requireAuth,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.projectId);
    const userId = req.currentUser!.id;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, publicationStatus: true },
    });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');

    const existing = await prisma.bookmark.findUnique({
      where: { userId_projectId: { userId, projectId } },
    });

    if (existing) {
      await prisma.bookmark.delete({
        where: { userId_projectId: { userId, projectId } },
      });
      res.json({ bookmarked: false });
      return;
    }

    if (project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Нельзя добавить заблокированный проект в закладки');
    }

    await prisma.bookmark.create({ data: { userId, projectId } });
    res.json({ bookmarked: true });
  }),
);

socialRouter.post(
  '/users/:userId/follow',
  requireAuth,
  asyncHandler(async (req, res) => {
    const followedId = String(req.params.userId);
    const followerId = req.currentUser!.id;

    if (followedId === followerId) {
      throw new AppError(400, 'SELF_FOLLOW_FORBIDDEN', 'Нельзя подписаться на собственный аккаунт');
    }

    const target = await prisma.user.findUnique({
      where: { id: followedId },
      select: { id: true },
    });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Пользователь не найден');

    const existing = await prisma.userFollow.findUnique({
      where: { followerId_followedId: { followerId, followedId } },
    });

    if (existing) {
      await prisma.userFollow.delete({
        where: { followerId_followedId: { followerId, followedId } },
      });
      res.json({ following: false });
      return;
    }

    await prisma.userFollow.create({ data: { followerId, followedId } });
    res.json({ following: true });

    await checkAndAwardAchievementsForUser(followerId).catch((err) =>
      console.error('[achievements user follow]', err),
    );
    await checkAndAwardAchievementsForUser(followedId).catch((err) =>
      console.error('[achievements followed user]', err),
    );
  }),
);

socialRouter.get(
  '/feed',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 15));
    const skip = (page - 1) * limit;

    const [projectFollows, userFollows] = await Promise.all([
      prisma.projectFollow.findMany({
        where: { userId },
        select: { projectId: true },
      }),
      prisma.userFollow.findMany({
        where: { followerId: userId },
        select: { followedId: true },
      }),
    ]);

    const followedProjectIds = projectFollows.map((f) => f.projectId);
    const followedAuthorIds = userFollows.map((f) => f.followedId);

    if (followedProjectIds.length === 0 && followedAuthorIds.length === 0) {
      res.json({
        items: [],
        pagination: { page, limit, total: 0, totalPages: 1 },
      });
      return;
    }

    const where = {
      project: {
        publicationStatus: 'published' as const,
        OR: [
          ...(followedProjectIds.length > 0 ? [{ id: { in: followedProjectIds } }] : []),
          ...(followedAuthorIds.length > 0 ? [{ authorId: { in: followedAuthorIds } }] : []),
        ],
      },
    };

    const [items, total] = await Promise.all([
      prisma.blogPost.findMany({
        where,
        include: {
          project: {
            select: {
              id: true,
              title: true,
              slug: true,
              author: {
                select: { id: true, username: true, displayName: true, avatarPath: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.blogPost.count({ where }),
    ]);

    let likedPostIds = new Set<string>();
    if (items.length > 0) {
      const likes = await prisma.blogPostLike.findMany({
        where: {
          userId,
          blogPostId: { in: items.map((p) => p.id) },
        },
        select: { blogPostId: true },
      });
      likedPostIds = new Set(likes.map((l) => l.blogPostId));
    }

    res.json({
      items: items.map((p) => ({ ...p, isLiked: likedPostIds.has(p.id) })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }),
);
