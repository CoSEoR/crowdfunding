import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireNotBanned } from '../middleware/auth.js';

export const draftsRouter = Router();

const draftSchema = z.object({
  title: z.string().trim().max(200).nullable().optional(),
  shortDescription: z.string().trim().max(500).nullable().optional(),
  description: z.string().nullable().optional(),
  coverPath: z.string().trim().max(500).nullable().optional(),
  goalAmount: z.number().min(0).max(100_000_000).nullable().optional(),
  deadline: z.string().max(40).nullable().optional(),
  commentsEnabled: z.boolean().optional().default(true),
  repliesEnabled: z.boolean().optional().default(true),
  images: z
    .array(
      z.union([
        z.string().trim().max(500),
        z.object({
          filePath: z.string().trim().min(1).max(500),
          mediaType: z.enum(['image', 'video']).default('image'),
        }),
      ]),
    )
    .max(20)
    .optional()
    .default([]),
  stages: z
    .array(
      z.object({
        title: z.string().max(200),
        description: z.string().max(2000).nullable().optional(),
      }),
    )
    .max(30)
    .optional()
    .default([]),
  faq: z
    .array(
      z.object({
        question: z.string().max(1000),
        answer: z.string().max(4000),
      }),
    )
    .max(30)
    .optional()
    .default([]),
});

draftsRouter.get(
  '/',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const drafts = await prisma.projectDraft.findMany({
      where: { authorId: req.currentUser!.id },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ drafts });
  }),
);

draftsRouter.get(
  '/:id',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const draft = await prisma.projectDraft.findUnique({ where: { id } });
    if (!draft || draft.authorId !== req.currentUser!.id) {
      throw new AppError(404, 'DRAFT_NOT_FOUND', 'Черновик не найден');
    }
    res.json({ draft });
  }),
);

draftsRouter.post(
  '/',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const parsed = draftSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные черновика', parsed.error.flatten());
    }

    const data = parsed.data;
    const draft = await prisma.projectDraft.create({
      data: {
        authorId: req.currentUser!.id,
        title: data.title || null,
        shortDescription: data.shortDescription || null,
        description: data.description ?? null,
        coverPath: data.coverPath || null,
        goalAmount: data.goalAmount ?? null,
        deadline: data.deadline || null,
        commentsEnabled: data.commentsEnabled,
        repliesEnabled: data.repliesEnabled,
        images: data.images,
        stages: data.stages,
        faq: data.faq,
      },
    });

    res.status(201).json({ draft });
  }),
);

draftsRouter.patch(
  '/:id',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const parsed = draftSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные черновика', parsed.error.flatten());
    }

    const existing = await prisma.projectDraft.findUnique({ where: { id } });
    if (!existing || existing.authorId !== req.currentUser!.id) {
      throw new AppError(404, 'DRAFT_NOT_FOUND', 'Черновик не найден');
    }

    const data = parsed.data;
    const draft = await prisma.projectDraft.update({
      where: { id },
      data: {
        title: data.title || null,
        shortDescription: data.shortDescription || null,
        description: data.description ?? null,
        coverPath: data.coverPath || null,
        goalAmount: data.goalAmount ?? null,
        deadline: data.deadline || null,
        commentsEnabled: data.commentsEnabled,
        repliesEnabled: data.repliesEnabled,
        images: data.images,
        stages: data.stages,
        faq: data.faq,
      },
    });

    res.json({ draft });
  }),
);

draftsRouter.delete(
  '/:id',
  requireNotBanned,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const existing = await prisma.projectDraft.findUnique({ where: { id } });
    if (!existing || existing.authorId !== req.currentUser!.id) {
      throw new AppError(404, 'DRAFT_NOT_FOUND', 'Черновик не найден');
    }

    await prisma.projectDraft.delete({ where: { id } });
    res.json({ ok: true });
  }),
);
