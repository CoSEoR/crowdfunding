import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';

export const usersRouter = Router();

const updateProfileSchema = z.object({
  displayName: z.string().trim().max(100).nullable().optional(),
  bio: z.string().trim().max(2000).nullable().optional(),
  socialLinks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(100),
        url: z.string().trim().min(1).max(1000),
      }),
    )
    .max(10)
    .optional(),
  settings: z
    .object({
      supportedProjectsPublic: z.boolean().optional(),
      achievementsHidden: z.boolean().optional(),
      allProjectCommentNotificationsDisabled: z.boolean().optional(),
    })
    .optional(),
});

usersRouter.get(
  '/me/cabinet',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;

    const [
      profile,
      myProjects,
      myDrafts,
      pledges,
      rewardOrders,
      followedProjects,
      followingAuthors,
      bookmarks,
    ] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          username: true,
          displayName: true,
          avatarPath: true,
          bio: true,
          isBanned: true,
          createdAt: true,
          socialLinks: { orderBy: { position: 'asc' } },
          settings: true,
        },
      }),
      prisma.project.findMany({
        where: { authorId: userId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.projectDraft.findMany({
        where: { authorId: userId },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.pledge.findMany({
        where: { userId },
        include: {
          project: {
            select: {
              id: true,
              title: true,
              slug: true,
              coverPath: true,
              fundingStatus: true,
              publicationStatus: true,
              collectedAmount: true,
              goalAmount: true,
              deadline: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.rewardOrder.findMany({
        where: { userId },
        include: {
          rewardItem: { select: { id: true, title: true } },
          project: {
            select: {
              id: true,
              title: true,
              slug: true,
              coverPath: true,
              fundingStatus: true,
              publicationStatus: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.projectFollow.findMany({
        where: { userId },
        include: {
          project: {
            select: {
              id: true,
              title: true,
              slug: true,
              shortDescription: true,
              coverPath: true,
              collectedAmount: true,
              goalAmount: true,
              supportersCount: true,
              deadline: true,
              fundingStatus: true,
              publicationStatus: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.userFollow.findMany({
        where: { followerId: userId },
        include: {
          followed: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarPath: true,
              bio: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.bookmark.findMany({
        where: { userId },
        include: {
          project: {
            select: {
              id: true,
              title: true,
              slug: true,
              shortDescription: true,
              coverPath: true,
              collectedAmount: true,
              goalAmount: true,
              supportersCount: true,
              deadline: true,
              fundingStatus: true,
              publicationStatus: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      profile,
      myProjects,
      myDrafts,
      pledges,
      rewardOrders,
      followedProjects: followedProjects.map((f) => f.project),
      followingAuthors: followingAuthors.map((f) => f.followed),
      bookmarks: bookmarks.map((b) => b.project),
    });
  }),
);

usersRouter.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные профиля', parsed.error.flatten());
    }

    const userId = req.currentUser!.id;
    const { displayName, bio, socialLinks, settings } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      if (displayName !== undefined || bio !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: {
            ...(displayName !== undefined ? { displayName: displayName || null } : {}),
            ...(bio !== undefined ? { bio: bio || null } : {}),
          },
        });
      }

      if (socialLinks !== undefined) {
        await tx.userSocialLink.deleteMany({ where: { userId } });
        if (socialLinks.length > 0) {
          await tx.userSocialLink.createMany({
            data: socialLinks.map((link, index) => ({
              userId,
              title: link.title,
              url: link.url,
              position: index,
            })),
          });
        }
      }

      if (settings !== undefined) {
        await tx.userSettings.upsert({
          where: { userId },
          create: {
            userId,
            supportedProjectsPublic: settings.supportedProjectsPublic ?? false,
            achievementsHidden: settings.achievementsHidden ?? false,
            allProjectCommentNotificationsDisabled:
              settings.allProjectCommentNotificationsDisabled ?? false,
          },
          update: {
            ...(settings.supportedProjectsPublic !== undefined
              ? { supportedProjectsPublic: settings.supportedProjectsPublic }
              : {}),
            ...(settings.achievementsHidden !== undefined
              ? { achievementsHidden: settings.achievementsHidden }
              : {}),
            ...(settings.allProjectCommentNotificationsDisabled !== undefined
              ? {
                  allProjectCommentNotificationsDisabled:
                    settings.allProjectCommentNotificationsDisabled,
                }
              : {}),
          },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          username: true,
          displayName: true,
          avatarPath: true,
          bio: true,
          isBanned: true,
          socialLinks: { orderBy: { position: 'asc' } },
          settings: true,
        },
      });
    });

    res.json({ user: updated });
  }),
);

usersRouter.get(
  '/:username',
  asyncHandler(async (req, res) => {
    const username = String(req.params.username).toLowerCase();

    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarPath: true,
        bio: true,
        isBanned: true,
        createdAt: true,
        socialLinks: { orderBy: { position: 'asc' } },
        settings: true,
        projects: {
          where: { publicationStatus: 'published' },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            slug: true,
            shortDescription: true,
            coverPath: true,
            goalAmount: true,
            collectedAmount: true,
            supportersCount: true,
            deadline: true,
            fundingStatus: true,
            publicationStatus: true,
            createdAt: true,
          },
        },
        achievements: {
          include: { achievement: true },
          orderBy: { achievement: { sortOrder: 'asc' } },
        },
        showcase: {
          include: { achievement: true },
          orderBy: { position: 'asc' },
          take: 2,
        },
      },
    });

    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Пользователь не найден');
    }

    const blogPosts = await prisma.blogPost.findMany({
      where: {
        project: {
          authorId: user.id,
          publicationStatus: 'published',
        },
      },
      include: {
        project: { select: { id: true, title: true, slug: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    let supportedProjects: Array<{
      id: string;
      title: string;
      slug: string;
      coverPath: string | null;
      fundingStatus: string;
    }> = [];

    if (user.settings?.supportedProjectsPublic) {
      const [pledgeProjects, orderProjects] = await Promise.all([
        prisma.pledge.findMany({
          where: { userId: user.id, status: { in: ['pending', 'confirmed'] } },
          select: {
            project: {
              select: {
                id: true,
                title: true,
                slug: true,
                coverPath: true,
                fundingStatus: true,
                publicationStatus: true,
              },
            },
          },
        }),
        prisma.rewardOrder.findMany({
          where: { userId: user.id, status: { in: ['pending', 'confirmed'] } },
          select: {
            project: {
              select: {
                id: true,
                title: true,
                slug: true,
                coverPath: true,
                fundingStatus: true,
                publicationStatus: true,
              },
            },
          },
        }),
      ]);

      const map = new Map<string, (typeof supportedProjects)[number]>();
      for (const item of [...pledgeProjects, ...orderProjects]) {
        if (item.project.publicationStatus === 'published' && !map.has(item.project.id)) {
          map.set(item.project.id, {
            id: item.project.id,
            title: item.project.title,
            slug: item.project.slug,
            coverPath: item.project.coverPath,
            fundingStatus: item.project.fundingStatus,
          });
        }
      }
      supportedProjects = Array.from(map.values());
    }

    let isFollowing = false;
    if (req.currentUser && req.currentUser.id !== user.id) {
      const follow = await prisma.userFollow.findUnique({
        where: {
          followerId_followedId: {
            followerId: req.currentUser.id,
            followedId: user.id,
          },
        },
      });
      isFollowing = Boolean(follow);
    }

    const achievementsHidden = user.settings?.achievementsHidden ?? false;

    res.json({
      profile: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarPath: user.avatarPath,
        bio: user.bio,
        isBanned: user.isBanned,
        createdAt: user.createdAt,
        socialLinks: user.socialLinks,
        projects: user.projects,
        blogPosts,
        showcase: achievementsHidden ? [] : user.showcase.map((s) => s.achievement),
        achievements: achievementsHidden
          ? []
          : user.achievements.map((ua) => ({
              ...ua.achievement,
              awardedAt: ua.awardedAt,
            })),
        achievementsHidden,
        supportedProjectsPublic: user.settings?.supportedProjectsPublic ?? false,
        supportedProjects,
        isFollowing,
      },
    });
  }),
);

usersRouter.get(
  '/:username/blog',
  asyncHandler(async (req, res) => {
    const username = String(req.params.username).toLowerCase();
    const user = await prisma.user.findUnique({
      where: { username },
      select: { id: true, username: true, displayName: true, avatarPath: true },
    });

    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Пользователь не найден');
    }

    const posts = await prisma.blogPost.findMany({
      where: {
        project: {
          authorId: user.id,
          publicationStatus: 'published',
        },
      },
      include: {
        project: {
          select: { id: true, title: true, slug: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ author: user, posts });
  }),
);
