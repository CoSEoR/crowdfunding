import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth, requireNotBanned } from '../middleware/auth.js';
import { notifyOnCommentCreated } from '../services/notifications.js';
import { checkAndAwardAchievementsForUser } from '../services/achievements.js';

export const commentsRouter = Router();

const EDIT_WINDOW_MS = 5 * 60 * 1000;

const createCommentSchema = z.object({
  projectId: z.string().uuid(),
  blogPostId: z.string().uuid().nullable().optional(),
  parentId: z.string().uuid().nullable().optional(),
  content: z
    .string()
    .trim()
    .min(1, 'Введите текст комментария')
    .max(4000, 'Комментарий не должен превышать 4000 символов'),
});

const updateCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Введите текст комментария')
    .max(4000, 'Комментарий не должен превышать 4000 символов'),
});

async function assertCanCommentOnProject(
  projectId: string,
  userId: string,
  project: { authorId: string; fundingStatus: string; publicationStatus: string; commentsEnabled: boolean },
) {
  if (project.publicationStatus === 'blocked') {
    throw new AppError(403, 'PROJECT_BLOCKED', 'Комментарии в заблокированном проекте закрыты');
  }
  if (!project.commentsEnabled) {
    throw new AppError(403, 'COMMENTS_DISABLED', 'Автор отключил комментарии в этом проекте');
  }
  if (project.authorId === userId || project.fundingStatus === 'active') {
    return;
  }

  const allowedStatuses =
    project.fundingStatus === 'successful'
      ? (['confirmed'] as const)
      : (['cancelled', 'confirmed'] as const);

  const [pledge, order] = await Promise.all([
    prisma.pledge.findFirst({
      where: { projectId, userId, status: { in: [...allowedStatuses] } },
      select: { id: true },
    }),
    prisma.rewardOrder.findFirst({
      where: { projectId, userId, status: { in: [...allowedStatuses] } },
      select: { id: true },
    }),
  ]);

  if (!pledge && !order) {
    throw new AppError(
      403,
      'PARTICIPATION_REQUIRED',
      'После завершения сбора комментировать могут только участники проекта',
    );
  }
}

async function listFormattedComments(
  where: { projectId?: string; blogPostId?: string | null },
  viewer: Express.Request['currentUser'],
) {
  const isStaff = viewer?.roles.some((r) => r === 'moderator' || r === 'admin') ?? false;
  const rows = await prisma.comment.findMany({
    where,
    include: {
      author: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarPath: true,
          isBanned: true,
          settings: { select: { achievementsHidden: true } },
          showcase: {
            include: { achievement: true },
            orderBy: { position: 'asc' },
            take: 2,
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  let likedSet = new Set<string>();
  if (viewer && rows.length > 0) {
    const likes = await prisma.commentLike.findMany({
      where: { userId: viewer.id, commentId: { in: rows.map((r) => r.id) } },
      select: { commentId: true },
    });
    likedSet = new Set(likes.map((l) => l.commentId));
  }

  const now = Date.now();
  return rows.map((c) => {
    const authorMasked = !isStaff && c.author.isBanned;
    const contentMasked = !isStaff && c.isHidden;
    const canEdit =
      Boolean(viewer) &&
      !viewer!.isBanned &&
      c.authorId === viewer!.id &&
      !c.isHidden &&
      now - c.createdAt.getTime() <= EDIT_WINDOW_MS;

    return {
      id: c.id,
      projectId: c.projectId,
      blogPostId: c.blogPostId,
      parentId: c.parentId,
      content: contentMasked ? 'Комментарий скрыт модератором' : c.content,
      isHidden: c.isHidden,
      hiddenReason: isStaff ? c.hiddenReason : null,
      likesCount: c.likesCount,
      isLiked: likedSet.has(c.id),
      editedAt: c.editedAt,
      canEdit,
      createdAt: c.createdAt,
      author: authorMasked
        ? {
            id: null,
            username: null,
            displayName: 'Заблокированный пользователь',
            avatarPath: null,
            isBanned: true,
            showcase: [],
          }
        : {
            id: c.author.id,
            username: c.author.username,
            displayName: c.author.displayName,
            avatarPath: c.author.avatarPath,
            isBanned: c.author.isBanned,
            showcase: c.author.settings?.achievementsHidden
              ? []
              : c.author.showcase.map((s) => ({
                  id: s.achievement.id,
                  title: s.achievement.title,
                  description: s.achievement.description,
                  iconName: s.achievement.iconName,
                  colorKey: s.achievement.colorKey,
                  tier: s.achievement.tier,
                })),
          },
    };
  });
}

commentsRouter.get(
  '/projects/:projectId/comments',
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.projectId);
    const comments = await listFormattedComments(
      { projectId, blogPostId: null },
      req.currentUser,
    );
    res.json({ comments });
  }),
);

commentsRouter.get(
  '/blog/:postId/comments',
  asyncHandler(async (req, res) => {
    const postId = String(req.params.postId);
    const comments = await listFormattedComments({ blogPostId: postId }, req.currentUser);
    res.json({ comments });
  }),
);

commentsRouter.post(
  '/comments',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const parsed = createCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректные данные комментария';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const { projectId, blogPostId, parentId, content } = parsed.data;
    const userId = req.currentUser!.id;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        authorId: true,
        fundingStatus: true,
        publicationStatus: true,
        commentsEnabled: true,
        repliesEnabled: true,
      },
    });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');

    await assertCanCommentOnProject(projectId, userId, project);

    if (blogPostId) {
      const post = await prisma.blogPost.findUnique({
        where: { id: blogPostId },
        select: { projectId: true },
      });
      if (!post || post.projectId !== projectId) {
        throw new AppError(400, 'INVALID_BLOG_POST', 'Публикация не принадлежит указанному проекту');
      }
    }

    if (parentId) {
      if (!project.repliesEnabled) {
        throw new AppError(403, 'REPLIES_DISABLED', 'Ответы на комментарии отключены автором проекта');
      }
      const parent = await prisma.comment.findUnique({
        where: { id: parentId },
        select: { projectId: true, blogPostId: true },
      });
      if (
        !parent ||
        parent.projectId !== projectId ||
        (parent.blogPostId ?? null) !== (blogPostId ?? null)
      ) {
        throw new AppError(400, 'INVALID_PARENT', 'Некорректный родительский комментарий');
      }
    }

    const comment = await prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: {
          authorId: userId,
          projectId,
          blogPostId: blogPostId ?? null,
          parentId: parentId ?? null,
          content,
        },
        include: {
          author: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarPath: true,
              isBanned: true,
              settings: { select: { achievementsHidden: true } },
              showcase: {
                include: { achievement: true },
                orderBy: { position: 'asc' },
                take: 2,
              },
            },
          },
        },
      });

      if (blogPostId) {
        await tx.blogPost.update({
          where: { id: blogPostId },
          data: { commentsCount: { increment: 1 } },
        });
      }

      return created;
    });

    const { settings: authorSettings, showcase: authorShowcase, ...authorBase } = comment.author;

    res.status(201).json({
      comment: {
        ...comment,
        author: {
          ...authorBase,
          showcase: authorSettings?.achievementsHidden
            ? []
            : authorShowcase.map((s) => ({
                id: s.achievement.id,
                title: s.achievement.title,
                description: s.achievement.description,
                iconName: s.achievement.iconName,
                colorKey: s.achievement.colorKey,
                tier: s.achievement.tier,
              })),
        },
        isLiked: false,
        canEdit: true,
      },
    });

    await notifyOnCommentCreated({
      commentId: comment.id,
      commentAuthorId: userId,
      projectId,
      blogPostId: blogPostId ?? null,
      parentId: parentId ?? null,
    }).catch((err) => console.error('[notifyOnCommentCreated]', err));
    await checkAndAwardAchievementsForUser(userId).catch((err) =>
      console.error('[achievements comment]', err),
    );
  }),
);

commentsRouter.patch(
  '/comments/:id',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const parsed = updateCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректный текст комментария';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const comment = await prisma.comment.findUnique({
      where: { id },
      include: { project: { select: { publicationStatus: true } } },
    });
    if (!comment) throw new AppError(404, 'COMMENT_NOT_FOUND', 'Комментарий не найден');
    if (comment.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Редактировать можно только свой комментарий');
    }
    if (comment.isHidden) {
      throw new AppError(400, 'COMMENT_HIDDEN', 'Скрытый комментарий нельзя редактировать');
    }
    if (comment.project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Проект заблокирован');
    }
    if (Date.now() - comment.createdAt.getTime() > EDIT_WINDOW_MS) {
      throw new AppError(
        403,
        'EDIT_WINDOW_EXPIRED',
        'Редактирование комментария доступно только в течение 5 минут после создания',
      );
    }

    const updated = await prisma.comment.update({
      where: { id },
      data: {
        content: parsed.data.content,
        editedAt: new Date(),
      },
    });

    res.json({ comment: updated });
  }),
);

commentsRouter.post(
  '/comments/:id/like',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const userId = req.currentUser!.id;

    const comment = await prisma.comment.findUnique({ where: { id } });
    if (!comment) throw new AppError(404, 'COMMENT_NOT_FOUND', 'Комментарий не найден');

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.commentLike.findUnique({
        where: { userId_commentId: { userId, commentId: id } },
      });

      if (existing) {
        await tx.commentLike.delete({
          where: { userId_commentId: { userId, commentId: id } },
        });
        const updated = await tx.comment.update({
          where: { id },
          data: { likesCount: { decrement: 1 } },
        });
        return { liked: false, likesCount: updated.likesCount };
      }

      await tx.commentLike.create({ data: { userId, commentId: id } });
      const updated = await tx.comment.update({
        where: { id },
        data: { likesCount: { increment: 1 } },
      });
      return { liked: true, likesCount: updated.likesCount };
    });

    res.json(result);
    if (result.liked) {
      await checkAndAwardAchievementsForUser(userId).catch((err) =>
        console.error('[achievements comment like]', err),
      );
    }
  }),
);
