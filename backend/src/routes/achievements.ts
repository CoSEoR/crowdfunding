import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import {
  checkAndAwardAchievementsForUser,
  getUserAchievementsWithProgress,
} from '../services/achievements.js';

export const achievementsRouter = Router();

const showcaseSchema = z.object({
  achievementIds: z.array(z.string().uuid()).max(2, 'Можно выбрать не более двух достижений'),
});

achievementsRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    await checkAndAwardAchievementsForUser(userId);
    const items = await getUserAchievementsWithProgress(userId);
    res.json({ achievements: items });
  }),
);

achievementsRouter.put(
  '/showcase',
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = showcaseSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Можно выбрать не более двух достижений', parsed.error.flatten());
    }

    const userId = req.currentUser!.id;
    const uniqueIds = Array.from(new Set(parsed.data.achievementIds)).slice(0, 2);

    await prisma.$transaction(async (tx) => {
      if (uniqueIds.length > 0) {
        const owned = await tx.userAchievement.findMany({
          where: { userId, achievementId: { in: uniqueIds } },
          select: { achievementId: true },
        });
        if (owned.length !== uniqueIds.length) {
          throw new AppError(400, 'ACHIEVEMENT_NOT_OWNED', 'Можно закрепить только полученные достижения');
        }
      }

      await tx.userShowcase.deleteMany({ where: { userId } });
      if (uniqueIds.length > 0) {
        await tx.userShowcase.createMany({
          data: uniqueIds.map((achievementId, index) => ({
            userId,
            achievementId,
            position: index,
          })),
        });
      }
    });

    res.json({ showcaseIds: uniqueIds });
  }),
);
