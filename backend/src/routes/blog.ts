import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth, requireNotBanned } from '../middleware/auth.js';
import { appendUniqueSuffix, slugify } from '../lib/slug.js';
import { notifyNewBlogPost } from '../services/notifications.js';
import { checkAndAwardAchievementsForUser } from '../services/achievements.js';

export const blogRouter = Router();

const createPostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Заголовок публикации должен содержать минимум 2 символа')
    .max(250, 'Заголовок публикации не должен превышать 250 символов'),
  content: z.string().trim().min(5, 'Добавьте текст публикации (минимум 5 символов)'),
  isPinned: z.boolean().optional().default(false),
});

const updatePostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Заголовок публикации должен содержать минимум 2 символа')
    .max(250, 'Заголовок публикации не должен превышать 250 символов')
    .optional(),
  content: z.string().trim().min(5, 'Добавьте текст публикации (минимум 5 символов)').optional(),
});

async function checkBlockedProjectViewAccess(projectId: string, authorId: string, viewer: Express.Request['currentUser']) {
  if (!viewer) {
    throw new AppError(403, 'PROJECT_BLOCKED', 'Проект заблокирован модерацией');
  }
  const isStaff = viewer.roles.some((r) => r === 'moderator' || r === 'admin');
  if (isStaff || viewer.id === authorId) return;

  const [follow, pledge, order] = await Promise.all([
    prisma.projectFollow.findUnique({
      where: { userId_projectId: { userId: viewer.id, projectId } },
    }),
    prisma.pledge.findFirst({ where: { userId: viewer.id, projectId }, select: { id: true } }),
    prisma.rewardOrder.findFirst({ where: { userId: viewer.id, projectId }, select: { id: true } }),
  ]);

  if (!follow && !pledge && !order) {
    throw new AppError(403, 'PROJECT_BLOCKED', 'Проект заблокирован модерацией');
  }
}

blogRouter.get(
  '/projects/:slug/blog',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug);
    const project = await prisma.project.findUnique({
      where: { slug },
      select: {
        id: true,
        title: true,
        slug: true,
        authorId: true,
        publicationStatus: true,
        author: { select: { id: true, username: true, displayName: true, avatarPath: true } },
      },
    });

    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.publicationStatus === 'blocked') {
      await checkBlockedProjectViewAccess(project.id, project.authorId, req.currentUser);
    }

    const posts = await prisma.blogPost.findMany({
      where: { projectId: project.id },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    });

    let likedSet = new Set<string>();
    if (req.currentUser && posts.length > 0) {
      const likes = await prisma.blogPostLike.findMany({
        where: {
          userId: req.currentUser.id,
          blogPostId: { in: posts.map((p) => p.id) },
        },
        select: { blogPostId: true },
      });
      likedSet = new Set(likes.map((l) => l.blogPostId));
    }

    res.json({
      project,
      posts: posts.map((p) => ({ ...p, isLiked: likedSet.has(p.id) })),
    });
  }),
);

blogRouter.get(
  '/projects/:slug/blog/:postSlug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug);
    const postSlug = String(req.params.postSlug);

    const project = await prisma.project.findUnique({
      where: { slug },
      select: {
        id: true,
        title: true,
        slug: true,
        authorId: true,
        publicationStatus: true,
        fundingStatus: true,
        commentsEnabled: true,
        repliesEnabled: true,
        author: { select: { id: true, username: true, displayName: true, avatarPath: true } },
      },
    });

    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.publicationStatus === 'blocked') {
      await checkBlockedProjectViewAccess(project.id, project.authorId, req.currentUser);
    }

    const post = await prisma.blogPost.findUnique({
      where: { projectId_slug: { projectId: project.id, slug: postSlug } },
    });

    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Публикация не найдена');

    let isLiked = false;
    if (req.currentUser) {
      const like = await prisma.blogPostLike.findUnique({
        where: { userId_blogPostId: { userId: req.currentUser.id, blogPostId: post.id } },
      });
      isLiked = Boolean(like);
    }

    res.json({ project, post: { ...post, isLiked } });
  }),
);

blogRouter.post(
  '/projects/:projectId/blog',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.projectId);
    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректные данные публикации';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Публиковать записи может только автор проекта');
    }
    if (project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Нельзя публиковать записи в заблокированном проекте');
    }

    const baseSlug = slugify(parsed.data.title, 220);
    const existingSlug = await prisma.blogPost.findUnique({
      where: { projectId_slug: { projectId, slug: baseSlug } },
      select: { id: true },
    });
    const postSlug = existingSlug ? appendUniqueSuffix(baseSlug) : baseSlug;

    const post = await prisma.$transaction(async (tx) => {
      if (parsed.data.isPinned) {
        await tx.blogPost.updateMany({
          where: { projectId, isPinned: true },
          data: { isPinned: false },
        });
      }

      return tx.blogPost.create({
        data: {
          projectId,
          title: parsed.data.title,
          slug: postSlug,
          content: parsed.data.content,
          isPinned: parsed.data.isPinned,
        },
      });
    });

    res.status(201).json({ post });

    await notifyNewBlogPost(projectId, post.id, post.title).catch((err) =>
      console.error('[notifyNewBlogPost]', err),
    );
    await checkAndAwardAchievementsForUser(req.currentUser!.id).catch((err) =>
      console.error('[achievements blog post]', err),
    );
  }),
);

blogRouter.patch(
  '/blog/:postId',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const postId = String(req.params.postId);
    const parsed = updatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректные данные публикации';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const post = await prisma.blogPost.findUnique({
      where: { id: postId },
      include: { project: true },
    });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Публикация не найдена');
    if (post.project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Редактировать публикацию может только автор');
    }
    if (post.project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Проект заблокирован');
    }

    const updated = await prisma.blogPost.update({
      where: { id: postId },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.content !== undefined ? { content: parsed.data.content } : {}),
      },
    });

    res.json({ post: updated });
  }),
);

blogRouter.delete(
  '/blog/:postId',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const postId = String(req.params.postId);
    const post = await prisma.blogPost.findUnique({
      where: { id: postId },
      include: { project: true },
    });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Публикация не найдена');
    if (post.project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Удалить публикацию может только автор');
    }
    if (post.project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Проект заблокирован');
    }

    await prisma.blogPost.delete({ where: { id: postId } });
    res.json({ ok: true });
  }),
);

blogRouter.post(
  '/blog/:postId/pin',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const postId = String(req.params.postId);
    const post = await prisma.blogPost.findUnique({
      where: { id: postId },
      include: { project: true },
    });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Публикация не найдена');
    if (post.project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Закреплять публикации может только автор');
    }
    if (post.project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Проект заблокирован');
    }

    const nextPinned = !post.isPinned;
    const updated = await prisma.$transaction(async (tx) => {
      await tx.blogPost.updateMany({
        where: { projectId: post.projectId, isPinned: true },
        data: { isPinned: false },
      });
      return tx.blogPost.update({
        where: { id: postId },
        data: { isPinned: nextPinned },
      });
    });

    res.json({ post: updated });
  }),
);

blogRouter.post(
  '/blog/:postId/like',
  requireAuth,
  asyncHandler(async (req, res) => {
    const postId = String(req.params.postId);
    const userId = req.currentUser!.id;

    const post = await prisma.blogPost.findUnique({ where: { id: postId } });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Публикация не найдена');

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.blogPostLike.findUnique({
        where: { userId_blogPostId: { userId, blogPostId: postId } },
      });

      if (existing) {
        await tx.blogPostLike.delete({
          where: { userId_blogPostId: { userId, blogPostId: postId } },
        });
        const updated = await tx.blogPost.update({
          where: { id: postId },
          data: { likesCount: { decrement: 1 } },
        });
        return { liked: false, likesCount: updated.likesCount };
      }

      await tx.blogPostLike.create({ data: { userId, blogPostId: postId } });
      const updated = await tx.blogPost.update({
        where: { id: postId },
        data: { likesCount: { increment: 1 } },
      });
      return { liked: true, likesCount: updated.likesCount };
    });

    res.json(result);
    if (result.liked) {
      await checkAndAwardAchievementsForUser(userId).catch((err) =>
        console.error('[achievements blog like]', err),
      );
    }
  }),
);
