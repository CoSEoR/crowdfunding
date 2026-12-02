import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireNotBanned } from '../middleware/auth.js';
import { appendUniqueSuffix, slugify } from '../lib/slug.js';
import {
  finalizeExpiredProjectIfNeeded,
  finalizeProjectFunding,
} from '../services/projectFunding.js';

export const projectsRouter = Router();

const galleryItemSchema = z.union([
  z.string().trim().max(500).transform((filePath) => ({ filePath, mediaType: 'image' as const })),
  z.object({
    filePath: z.string().trim().min(1).max(500),
    mediaType: z.enum(['image', 'video']).default('image'),
  }),
]);

const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Название проекта должно содержать минимум 3 символа')
    .max(200, 'Название проекта не должно превышать 200 символов'),
  shortDescription: z
    .string()
    .trim()
    .min(10, 'Краткое описание должно содержать минимум 10 символов')
    .max(500, 'Краткое описание не должно превышать 500 символов'),
  description: z.string().trim().min(10, 'Добавьте описание проекта (минимум 10 символов)'),
  coverPath: z.string().trim().max(500).nullable().optional(),
  goalAmount: z
    .number()
    .min(1000, 'Минимальная целевая сумма — 1 000 ₽')
    .max(100_000_000, 'Максимальная целевая сумма — 100 000 000 ₽'),
  deadline: z.string().datetime({ message: 'Некорректная дата завершения' }),
  commentsEnabled: z.boolean().optional().default(true),
  repliesEnabled: z.boolean().optional().default(true),
  images: z.array(galleryItemSchema).max(20).optional().default([]),
  stages: z
    .array(
      z.object({
        title: z
          .string()
          .trim()
          .min(1, 'Укажите заголовок этапа')
          .max(200, 'Заголовок этапа не должен превышать 200 символов'),
        description: z
          .string()
          .trim()
          .max(2000, 'Описание этапа не должно превышать 2000 символов')
          .nullable()
          .optional(),
      }),
    )
    .max(30)
    .optional()
    .default([]),
  faq: z
    .array(
      z.object({
        question: z
          .string()
          .trim()
          .min(1, 'Укажите вопрос')
          .max(1000, 'Вопрос не должен превышать 1000 символов'),
        answer: z
          .string()
          .trim()
          .min(1, 'Укажите ответ')
          .max(4000, 'Ответ не должен превышать 4000 символов'),
      }),
    )
    .max(30)
    .optional()
    .default([]),
  draftId: z.string().uuid().optional(),
});

const updateProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Название проекта должно содержать минимум 3 символа')
    .max(200, 'Название проекта не должно превышать 200 символов')
    .optional(),
  shortDescription: z
    .string()
    .trim()
    .min(10, 'Краткое описание должно содержать минимум 10 символов')
    .max(500, 'Краткое описание не должно превышать 500 символов')
    .optional(),
  description: z.string().trim().min(10, 'Добавьте описание проекта (минимум 10 символов)').optional(),
  coverPath: z.string().trim().max(500).nullable().optional(),
  commentsEnabled: z.boolean().optional(),
  repliesEnabled: z.boolean().optional(),
  images: z.array(galleryItemSchema).max(20).optional(),
});

const stagesPayloadSchema = z.object({
  stages: z
    .array(
      z.object({
        title: z
          .string()
          .trim()
          .min(1, 'Укажите заголовок этапа')
          .max(200, 'Заголовок этапа не должен превышать 200 символов'),
        description: z
          .string()
          .trim()
          .max(2000, 'Описание этапа не должно превышать 2000 символов')
          .nullable()
          .optional(),
      }),
    )
    .max(30),
});

const faqPayloadSchema = z.object({
  faq: z
    .array(
      z.object({
        question: z
          .string()
          .trim()
          .min(1, 'Укажите вопрос')
          .max(1000, 'Вопрос не должен превышать 1000 символов'),
        answer: z
          .string()
          .trim()
          .min(1, 'Укажите ответ')
          .max(4000, 'Ответ не должен превышать 4000 символов'),
      }),
    )
    .max(30),
});

function validateDeadlineRange(deadlineDate: Date) {
  const now = Date.now();
  const diffMs = deadlineDate.getTime() - now;
  const minMs = 24 * 60 * 60 * 1000 - 60_000; // ~1 day
  const maxMs = 60 * 24 * 60 * 60 * 1000 + 60_000; // ~60 days
  if (diffMs < minMs || diffMs > maxMs) {
    throw new AppError(
      400,
      'INVALID_DEADLINE',
      'Срок сбора должен составлять от 1 до 60 дней с момента создания',
    );
  }
}

async function generateUniqueProjectSlug(title: string): Promise<string> {
  const base = slugify(title);
  const existing = await prisma.project.findUnique({ where: { slug: base }, select: { id: true } });
  if (!existing) return base;
  return appendUniqueSuffix(base);
}

projectsRouter.get(
  '/home',
  asyncHandler(async (_req, res) => {
    const popular = await prisma.project.findMany({
      where: { publicationStatus: 'published', fundingStatus: 'active' },
      orderBy: [{ supportersCount: 'desc' }, { createdAt: 'desc' }],
      take: 4,
      include: {
        author: { select: { id: true, username: true, displayName: true, avatarPath: true } },
      },
    });

    const popularIds = popular.map((p) => p.id);
    const random = await prisma.$queryRaw<
      Array<{
        id: string;
        title: string;
        slug: string;
        shortDescription: string;
        coverPath: string | null;
        goalAmount: string;
        collectedAmount: string;
        supportersCount: number;
        deadline: Date;
        fundingStatus: string;
        authorUsername: string;
        authorDisplayName: string | null;
        authorAvatarPath: string | null;
      }>
    >(Prisma.sql`
      SELECT
        p.id,
        p.title,
        p.slug,
        p.short_description AS "shortDescription",
        p.cover_path AS "coverPath",
        p.goal_amount::text AS "goalAmount",
        p.collected_amount::text AS "collectedAmount",
        p.supporters_count AS "supportersCount",
        p.deadline,
        p.funding_status::text AS "fundingStatus",
        u.username AS "authorUsername",
        u.display_name AS "authorDisplayName",
        u.avatar_path AS "authorAvatarPath"
      FROM projects p
      JOIN users u ON u.id = p.author_id
      WHERE p.publication_status = 'published'
        ${popularIds.length > 0 ? Prisma.sql`AND p.id NOT IN (${Prisma.join(popularIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.empty}
      ORDER BY RANDOM()
      LIMIT 4
    `);

    res.json({
      popular,
      random: random.map((r) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        shortDescription: r.shortDescription,
        coverPath: r.coverPath,
        goalAmount: r.goalAmount,
        collectedAmount: r.collectedAmount,
        supportersCount: r.supportersCount,
        deadline: r.deadline,
        fundingStatus: r.fundingStatus,
        author: {
          username: r.authorUsername,
          displayName: r.authorDisplayName,
          avatarPath: r.authorAvatarPath,
        },
      })),
    });
  }),
);

projectsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'relevant';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 12));
    const offset = (page - 1) * limit;

    const statusParam = typeof req.query.status === 'string' ? req.query.status : '';
    const statuses = statusParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const progressParam = typeof req.query.progress === 'string' ? req.query.progress : '';
    const progressBuckets = progressParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const goalMin = req.query.goalMin ? Number(req.query.goalMin) : null;
    const goalMax = req.query.goalMax ? Number(req.query.goalMax) : null;
    const collectedMin = req.query.collectedMin ? Number(req.query.collectedMin) : null;
    const collectedMax = req.query.collectedMax ? Number(req.query.collectedMax) : null;

    const conditions: Prisma.Sql[] = [Prisma.sql`p.publication_status = 'published'`];

    // Status filter: by default show active (including overfunded), exclude completed unless selected
    if (statuses.length === 0) {
      conditions.push(Prisma.sql`p.funding_status = 'active'`);
    } else {
      const statusClauses: Prisma.Sql[] = [];
      if (statuses.includes('active')) {
        statusClauses.push(Prisma.sql`p.funding_status = 'active'`);
      }
      if (statuses.includes('overfunded')) {
        statusClauses.push(
          Prisma.sql`(p.funding_status = 'active' AND p.collected_amount > p.goal_amount)`,
        );
      }
      if (statuses.includes('completed')) {
        statusClauses.push(Prisma.sql`p.funding_status IN ('successful', 'failed')`);
      }
      if (statusClauses.length > 0) {
        conditions.push(Prisma.sql`(${Prisma.join(statusClauses, ' OR ')})`);
      }
    }

    if (goalMin !== null && !Number.isNaN(goalMin)) {
      conditions.push(Prisma.sql`p.goal_amount >= ${goalMin}`);
    }
    if (goalMax !== null && !Number.isNaN(goalMax)) {
      conditions.push(Prisma.sql`p.goal_amount <= ${goalMax}`);
    }
    if (collectedMin !== null && !Number.isNaN(collectedMin)) {
      conditions.push(Prisma.sql`p.collected_amount >= ${collectedMin}`);
    }
    if (collectedMax !== null && !Number.isNaN(collectedMax)) {
      conditions.push(Prisma.sql`p.collected_amount <= ${collectedMax}`);
    }

    if (progressBuckets.length > 0) {
      const bucketClauses: Prisma.Sql[] = [];
      const pctExpr = Prisma.sql`(p.collected_amount / p.goal_amount) * 100`;
      if (progressBuckets.includes('lt25')) bucketClauses.push(Prisma.sql`${pctExpr} < 25`);
      if (progressBuckets.includes('25_50'))
        bucketClauses.push(Prisma.sql`(${pctExpr} >= 25 AND ${pctExpr} < 50)`);
      if (progressBuckets.includes('50_75'))
        bucketClauses.push(Prisma.sql`(${pctExpr} >= 50 AND ${pctExpr} < 75)`);
      if (progressBuckets.includes('75_100'))
        bucketClauses.push(Prisma.sql`(${pctExpr} >= 75 AND ${pctExpr} <= 100)`);
      if (progressBuckets.includes('gt100')) bucketClauses.push(Prisma.sql`${pctExpr} > 100`);

      if (bucketClauses.length > 0) {
        conditions.push(Prisma.sql`(${Prisma.join(bucketClauses, ' OR ')})`);
      }
    }

    let searchRankExpr = Prisma.sql`0`;
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        Prisma.sql`(
          p.title ILIKE ${pattern}
          OR p.short_description ILIKE ${pattern}
          OR p.description ILIKE ${pattern}
          OR u.username ILIKE ${pattern}
          OR COALESCE(u.display_name, '') ILIKE ${pattern}
        )`,
      );
      searchRankExpr = Prisma.sql`(
        CASE
          WHEN p.title ILIKE ${pattern} THEN 3
          WHEN p.short_description ILIKE ${pattern} OR p.description ILIKE ${pattern} THEN 2
          ELSE 1
        END
      )`;
    }

    const whereSql = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;

    let orderBySql: Prisma.Sql;
    switch (sort) {
      case 'newest':
        orderBySql = Prisma.sql`p.created_at DESC`;
        break;
      case 'oldest':
        orderBySql = Prisma.sql`p.created_at ASC`;
        break;
      case 'popular':
        orderBySql = Prisma.sql`p.supporters_count DESC, p.created_at DESC`;
        break;
      case 'most_funded':
        orderBySql = Prisma.sql`p.collected_amount DESC, p.created_at DESC`;
        break;
      case 'ending_soon':
        orderBySql = Prisma.sql`(CASE WHEN p.funding_status = 'active' THEN 0 ELSE 1 END) ASC, p.deadline ASC`;
        break;
      case 'relevant':
      default:
        orderBySql = Prisma.sql`
          ${q ? Prisma.sql`${searchRankExpr} DESC,` : Prisma.empty}
          (CASE WHEN p.funding_status = 'active' THEN 0 ELSE 1 END) ASC,
          (
            LEAST((p.collected_amount / p.goal_amount)::double precision, 2.0) * 0.4 +
            LN(1.0 + (p.collected_amount::double precision / GREATEST(EXTRACT(EPOCH FROM (NOW() - p.created_at)) / 86400.0, 1.0))) * 0.35 +
            (1.0 / GREATEST(EXTRACT(EPOCH FROM (p.deadline - NOW())) / 86400.0, 0.5)) * 0.25
          ) DESC,
          p.created_at DESC
        `;
        break;
    }

    const [rows, countResult] = await Promise.all([
      prisma.$queryRaw<
        Array<{
          id: string;
          title: string;
          slug: string;
          shortDescription: string;
          coverPath: string | null;
          goalAmount: string;
          collectedAmount: string;
          supportersCount: number;
          deadline: Date;
          fundingStatus: string;
          createdAt: Date;
          authorId: string;
          authorUsername: string;
          authorDisplayName: string | null;
          authorAvatarPath: string | null;
        }>
      >(Prisma.sql`
        SELECT
          p.id,
          p.title,
          p.slug,
          p.short_description AS "shortDescription",
          p.cover_path AS "coverPath",
          p.goal_amount::text AS "goalAmount",
          p.collected_amount::text AS "collectedAmount",
          p.supporters_count AS "supportersCount",
          p.deadline,
          p.funding_status::text AS "fundingStatus",
          p.created_at AS "createdAt",
          u.id AS "authorId",
          u.username AS "authorUsername",
          u.display_name AS "authorDisplayName",
          u.avatar_path AS "authorAvatarPath"
        FROM projects p
        JOIN users u ON u.id = p.author_id
        ${whereSql}
        ORDER BY ${orderBySql}
        LIMIT ${limit} OFFSET ${offset}
      `),
      prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
        SELECT COUNT(*)::bigint AS total
        FROM projects p
        JOIN users u ON u.id = p.author_id
        ${whereSql}
      `),
    ]);

    const total = Number(countResult[0]?.total ?? 0);

    let authors: Array<{
      id: string;
      username: string;
      displayName: string | null;
      avatarPath: string | null;
      showcase: Array<{
        id: string;
        title: string;
        description: string;
        iconName: string;
        colorKey: string;
        tier: number;
      }>;
    }> = [];

    if (q) {
      const userQ = q.replace(/^@+/, '') || q;
      const matchedUsers = await prisma.user.findMany({
        where: {
          isBanned: false,
          OR: [
            { username: { contains: userQ, mode: 'insensitive' } },
            { displayName: { contains: userQ, mode: 'insensitive' } },
          ],
        },
        take: 12,
        orderBy: [{ username: 'asc' }],
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarPath: true,
          settings: { select: { achievementsHidden: true } },
          showcase: {
            include: { achievement: true },
            orderBy: { position: 'asc' },
            take: 2,
          },
        },
      });

      authors = matchedUsers.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatarPath: u.avatarPath,
        showcase: u.settings?.achievementsHidden
          ? []
          : u.showcase.map((s) => s.achievement),
      }));
    }

    res.json({
      items: rows.map((r) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        shortDescription: r.shortDescription,
        coverPath: r.coverPath,
        goalAmount: r.goalAmount,
        collectedAmount: r.collectedAmount,
        supportersCount: r.supportersCount,
        deadline: r.deadline,
        fundingStatus: r.fundingStatus,
        createdAt: r.createdAt,
        author: {
          id: r.authorId,
          username: r.authorUsername,
          displayName: r.authorDisplayName,
          avatarPath: r.authorAvatarPath,
        },
      })),
      authors,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }),
);

projectsRouter.post(
  '/',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректные данные проекта';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const data = parsed.data;
    const deadlineDate = new Date(data.deadline);
    validateDeadlineRange(deadlineDate);

    const slug = await generateUniqueProjectSlug(data.title);
    const authorId = req.currentUser!.id;

    const project = await prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          authorId,
          title: data.title,
          slug,
          shortDescription: data.shortDescription,
          description: data.description,
          coverPath: data.coverPath || null,
          goalAmount: data.goalAmount,
          deadline: deadlineDate,
          commentsEnabled: data.commentsEnabled,
          repliesEnabled: data.repliesEnabled,
          images: {
            create: data.images.map((item, idx) => ({
              filePath: item.filePath,
              mediaType: item.mediaType,
              position: idx,
            })),
          },
          stages: {
            create: data.stages.map((s, idx) => ({
              title: s.title,
              description: s.description || null,
              position: idx,
            })),
          },
          faq: {
            create: data.faq.map((f, idx) => ({
              question: f.question,
              answer: f.answer,
              position: idx,
            })),
          },
        },
      });

      await tx.projectStatusHistory.create({
        data: {
          projectId: created.id,
          oldPublicationStatus: null,
          newPublicationStatus: created.publicationStatus,
          oldFundingStatus: null,
          newFundingStatus: created.fundingStatus,
          reason: 'Создание проекта',
          changedBy: authorId,
        },
      });

      if (data.draftId) {
        await tx.projectDraft.deleteMany({
          where: { id: data.draftId, authorId },
        });
      }

      return created;
    });

    res.status(201).json({ project });
  }),
);

projectsRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug);
    const found = await prisma.project.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (!found) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    }

    await finalizeExpiredProjectIfNeeded(found.id);

    const project = await prisma.project.findUniqueOrThrow({
      where: { id: found.id },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarPath: true,
            bio: true,
            isBanned: true,
            settings: { select: { achievementsHidden: true } },
            showcase: {
              include: { achievement: true },
              orderBy: { position: 'asc' },
              take: 2,
            },
          },
        },
        images: { orderBy: { position: 'asc' } },
        stages: { orderBy: { position: 'asc' } },
        faq: { orderBy: { position: 'asc' } },
        rewardItems: {
          orderBy: { price: 'asc' },
        },
        _count: {
          select: { followers: true, blogPosts: true },
        },
      },
    });

    const viewer = req.currentUser;
    const isStaff = viewer?.roles.some((r) => r === 'moderator' || r === 'admin') ?? false;
    const isAuthor = viewer?.id === project.authorId;

    let isFollowing = false;
    let isBookmarked = false;
    let isSupporter = false;
    let commentsNotificationsDisabled = false;

    if (viewer) {
      const [follow, bookmark, pledge, order, notifPref] = await Promise.all([
        prisma.projectFollow.findUnique({
          where: { userId_projectId: { userId: viewer.id, projectId: project.id } },
        }),
        prisma.bookmark.findUnique({
          where: { userId_projectId: { userId: viewer.id, projectId: project.id } },
        }),
        prisma.pledge.findFirst({
          where: { userId: viewer.id, projectId: project.id },
          select: { id: true },
        }),
        prisma.rewardOrder.findFirst({
          where: { userId: viewer.id, projectId: project.id },
          select: { id: true },
        }),
        isAuthor
          ? prisma.projectNotificationSettings.findUnique({
              where: { userId_projectId: { userId: viewer.id, projectId: project.id } },
            })
          : Promise.resolve(null),
      ]);

      isFollowing = Boolean(follow);
      isBookmarked = Boolean(bookmark);
      isSupporter = Boolean(pledge || order);
      commentsNotificationsDisabled = notifPref?.commentsDisabled ?? false;
    }

    if (project.publicationStatus === 'blocked') {
      const canViewBlocked = isStaff || isAuthor || isFollowing || isSupporter;
      if (!canViewBlocked) {
        throw new AppError(
          403,
          'PROJECT_BLOCKED',
          'Проект заблокирован модерацией и недоступен для просмотра',
        );
      }
    }

    // Count unique users per reward item
    const rewardOrderUsers = await prisma.rewardOrder.findMany({
      where: {
        projectId: project.id,
        status: { in: ['pending', 'confirmed'] },
      },
      select: { rewardItemId: true, userId: true },
      distinct: ['rewardItemId', 'userId'],
    });
    const rewardSupportersMap = new Map<string, number>();
    const viewerOrderedRewards = new Set<string>();
    for (const row of rewardOrderUsers) {
      rewardSupportersMap.set(
        row.rewardItemId,
        (rewardSupportersMap.get(row.rewardItemId) ?? 0) + 1,
      );
      if (viewer && row.userId === viewer.id) {
        viewerOrderedRewards.add(row.rewardItemId);
      }
    }

    res.json({
      project: {
        ...project,
        author: {
          id: project.author.id,
          username: project.author.username,
          displayName: project.author.displayName,
          avatarPath: project.author.avatarPath,
          bio: project.author.bio,
          isBanned: project.author.isBanned,
          showcase: project.author.settings?.achievementsHidden
            ? []
            : project.author.showcase.map((s) => s.achievement),
        },
        rewardItems: project.rewardItems
          .filter((r) => r.isActive || isAuthor || isStaff)
          .map((r) => ({
            ...r,
            uniqueBuyersCount: rewardSupportersMap.get(r.id) ?? 0,
            viewerHasOrdered: viewerOrderedRewards.has(r.id),
          })),
        viewerState: {
          isAuthor,
          isStaff,
          isFollowing,
          isBookmarked,
          isSupporter,
          commentsNotificationsDisabled,
        },
      },
    });
  }),
);

projectsRouter.patch(
  '/:id',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректные данные проекта';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    }
    if (project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Редактировать проект может только его автор');
    }
    if (project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Заблокированный проект нельзя редактировать');
    }
    if (project.fundingStatus !== 'active') {
      throw new AppError(400, 'FUNDING_CLOSED', 'Завершённый проект нельзя редактировать');
    }

    const { images, ...fields } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      if (images !== undefined) {
        await tx.projectImage.deleteMany({ where: { projectId: id } });
        if (images.length > 0) {
          await tx.projectImage.createMany({
            data: images.map((item, idx) => ({
              projectId: id,
              filePath: item.filePath,
              mediaType: item.mediaType,
              position: idx,
            })),
          });
        }
      }

      return tx.project.update({
        where: { id },
        data: {
          ...(fields.title !== undefined ? { title: fields.title } : {}),
          ...(fields.shortDescription !== undefined
            ? { shortDescription: fields.shortDescription }
            : {}),
          ...(fields.description !== undefined ? { description: fields.description } : {}),
          ...(fields.coverPath !== undefined ? { coverPath: fields.coverPath } : {}),
          ...(fields.commentsEnabled !== undefined
            ? { commentsEnabled: fields.commentsEnabled }
            : {}),
          ...(fields.repliesEnabled !== undefined
            ? { repliesEnabled: fields.repliesEnabled }
            : {}),
        },
        include: {
          images: { orderBy: { position: 'asc' } },
          stages: { orderBy: { position: 'asc' } },
          faq: { orderBy: { position: 'asc' } },
        },
      });
    });

    res.json({ project: updated });
  }),
);

projectsRouter.put(
  '/:id/stages',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const parsed = stagesPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректные данные этапов';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Только автор может управлять этапами');
    }
    if (project.publicationStatus === 'blocked' || project.fundingStatus !== 'active') {
      throw new AppError(400, 'EDIT_NOT_ALLOWED', 'Редактирование этапов недоступно');
    }

    const stages = await prisma.$transaction(async (tx) => {
      await tx.projectStage.deleteMany({ where: { projectId: id } });
      if (parsed.data.stages.length > 0) {
        await tx.projectStage.createMany({
          data: parsed.data.stages.map((s, idx) => ({
            projectId: id,
            title: s.title,
            description: s.description || null,
            position: idx,
          })),
        });
      }
      return tx.projectStage.findMany({
        where: { projectId: id },
        orderBy: { position: 'asc' },
      });
    });

    res.json({ stages });
  }),
);

projectsRouter.put(
  '/:id/faq',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const parsed = faqPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректные данные FAQ';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Только автор может управлять FAQ');
    }
    if (project.publicationStatus === 'blocked' || project.fundingStatus !== 'active') {
      throw new AppError(400, 'EDIT_NOT_ALLOWED', 'Редактирование FAQ недоступно');
    }

    const faq = await prisma.$transaction(async (tx) => {
      await tx.projectFaq.deleteMany({ where: { projectId: id } });
      if (parsed.data.faq.length > 0) {
        await tx.projectFaq.createMany({
          data: parsed.data.faq.map((f, idx) => ({
            projectId: id,
            question: f.question,
            answer: f.answer,
            position: idx,
          })),
        });
      }
      return tx.projectFaq.findMany({
        where: { projectId: id },
        orderBy: { position: 'asc' },
      });
    });

    res.json({ faq });
  }),
);

projectsRouter.post(
  '/:id/close',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    if (project.authorId !== req.currentUser!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Только автор может завершить сбор');
    }
    if (project.publicationStatus === 'blocked') {
      throw new AppError(400, 'PROJECT_BLOCKED', 'Заблокированный проект нельзя завершить');
    }
    if (project.fundingStatus !== 'active') {
      throw new AppError(400, 'ALREADY_CLOSED', 'Сбор уже завершён');
    }

    const finalized = await finalizeProjectFunding(id, 'author', req.currentUser!.id);
    res.json({ project: finalized });
  }),
);
