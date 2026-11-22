import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { createNotificationSafe } from './notifications.js';

export interface UserMetrics {
  successful_projects_count: number;
  user_followers_count: number;
  max_project_followers_count: number;
  max_project_supporters_count: number;
  blog_posts_count: number;
  max_overfunded_percent: number;
  contribution_total: number;
  commented_projects_count: number;
  replies_to_others_count: number;
  likes_given_count: number;
  following_total_count: number;
  unique_rewards_count: number;
  early_supporter_best_rank: number | null;
  last_minute_supporter_count: number;
}

export async function computeUserMetrics(userId: string): Promise<UserMetrics> {
  const [
    successfulProjects,
    userFollowersCount,
    projectFollowersRows,
    blogPostsCount,
    pledgeSum,
    orderSum,
    commentedProjectsRows,
    repliesToOthersRows,
    postLikesCount,
    commentLikesCount,
    userFollowingCount,
    projectFollowingCount,
    uniqueRewardsRows,
    earlyRankRows,
    lastMinuteRows,
  ] = await Promise.all([
    prisma.project.findMany({
      where: {
        authorId: userId,
        fundingStatus: 'successful',
        publicationStatus: 'published',
      },
      select: {
        supportersCount: true,
        collectedAmount: true,
        goalAmount: true,
      },
    }),
    prisma.userFollow.count({ where: { followedId: userId } }),
    prisma.$queryRaw<Array<{ max_followers: bigint }>>(Prisma.sql`
      SELECT COALESCE(MAX(cnt), 0)::bigint AS max_followers
      FROM (
        SELECT COUNT(pf.user_id) AS cnt
        FROM projects p
        LEFT JOIN project_follows pf ON pf.project_id = p.id
        WHERE p.author_id = ${userId}::uuid AND p.publication_status = 'published'
        GROUP BY p.id
      ) sub
    `),
    prisma.blogPost.count({
      where: {
        project: { authorId: userId, publicationStatus: 'published' },
      },
    }),
    prisma.pledge.aggregate({
      where: {
        userId,
        status: 'confirmed',
        project: { authorId: { not: userId }, publicationStatus: 'published' },
      },
      _sum: { amount: true },
    }),
    prisma.rewardOrder.aggregate({
      where: {
        userId,
        status: 'confirmed',
        project: { authorId: { not: userId }, publicationStatus: 'published' },
      },
      _sum: { totalAmount: true },
    }),
    prisma.comment.findMany({
      where: {
        authorId: userId,
        isHidden: false,
        project: { authorId: { not: userId }, publicationStatus: 'published' },
      },
      select: { projectId: true },
      distinct: ['projectId'],
    }),
    prisma.$queryRaw<Array<{ cnt: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS cnt
      FROM comments c
      JOIN comments parent ON parent.id = c.parent_id
      WHERE c.author_id = ${userId}::uuid
        AND c.is_hidden = false
        AND parent.author_id <> ${userId}::uuid
    `),
    prisma.blogPostLike.count({ where: { userId } }),
    prisma.commentLike.count({ where: { userId } }),
    prisma.userFollow.count({ where: { followerId: userId } }),
    prisma.projectFollow.count({ where: { userId } }),
    prisma.rewardOrder.findMany({
      where: {
        userId,
        status: 'confirmed',
        project: { authorId: { not: userId }, publicationStatus: 'published' },
      },
      select: { rewardItemId: true },
      distinct: ['rewardItemId'],
    }),
    // Best (minimum) rank among foreign successful projects where user had confirmed support
    prisma.$queryRaw<Array<{ best_rank: number | null }>>(Prisma.sql`
      WITH participant_first AS (
        SELECT
          op.project_id,
          COALESCE(op.user_id::text, LOWER(op.guest_email)) AS participant_key,
          op.user_id,
          MIN(op.created_at) AS first_at
        FROM (
          SELECT project_id, user_id, guest_email, created_at
          FROM pledges
          WHERE status = 'confirmed'
          UNION ALL
          SELECT project_id, user_id, NULL::varchar AS guest_email, created_at
          FROM reward_orders
          WHERE status = 'confirmed'
        ) op
        JOIN projects p ON p.id = op.project_id
        WHERE p.funding_status = 'successful'
          AND p.publication_status = 'published'
          AND p.author_id <> ${userId}::uuid
        GROUP BY op.project_id, COALESCE(op.user_id::text, LOWER(op.guest_email)), op.user_id
      ),
      ranked AS (
        SELECT
          project_id,
          user_id,
          ROW_NUMBER() OVER (PARTITION BY project_id ORDER BY first_at ASC) AS rnk
        FROM participant_first
      )
      SELECT MIN(rnk)::int AS best_rank
      FROM ranked
      WHERE user_id = ${userId}::uuid
    `),
    // Foreign successful projects supported within 12 hours before deadline
    prisma.$queryRaw<Array<{ cnt: bigint }>>(Prisma.sql`
      SELECT COUNT(DISTINCT op.project_id)::bigint AS cnt
      FROM (
        SELECT project_id, user_id, created_at
        FROM pledges
        WHERE status = 'confirmed' AND user_id = ${userId}::uuid
        UNION ALL
        SELECT project_id, user_id, created_at
        FROM reward_orders
        WHERE status = 'confirmed' AND user_id = ${userId}::uuid
      ) op
      JOIN projects p ON p.id = op.project_id
      WHERE p.funding_status = 'successful'
        AND p.publication_status = 'published'
        AND p.author_id <> ${userId}::uuid
        AND op.created_at <= p.deadline
        AND op.created_at >= (p.deadline - INTERVAL '12 hours')
    `),
  ]);

  let maxSupporters = 0;
  let maxOverfundedPct = 0;
  for (const p of successfulProjects) {
    if (p.supportersCount > maxSupporters) maxSupporters = p.supportersCount;
    const goal = Number(p.goalAmount);
    if (goal > 0) {
      const pct = (Number(p.collectedAmount) / goal) * 100;
      if (pct > maxOverfundedPct) maxOverfundedPct = pct;
    }
  }

  return {
    successful_projects_count: successfulProjects.length,
    user_followers_count: userFollowersCount,
    max_project_followers_count: Number(projectFollowersRows[0]?.max_followers ?? 0),
    max_project_supporters_count: maxSupporters,
    blog_posts_count: blogPostsCount,
    max_overfunded_percent: Math.floor(maxOverfundedPct),
    contribution_total:
      Math.round((Number(pledgeSum._sum.amount ?? 0) + Number(orderSum._sum.totalAmount ?? 0)) * 100) /
      100,
    commented_projects_count: commentedProjectsRows.length,
    replies_to_others_count: Number(repliesToOthersRows[0]?.cnt ?? 0),
    likes_given_count: postLikesCount + commentLikesCount,
    following_total_count: userFollowingCount + projectFollowingCount,
    unique_rewards_count: uniqueRewardsRows.length,
    early_supporter_best_rank: earlyRankRows[0]?.best_rank ?? null,
    last_minute_supporter_count: Number(lastMinuteRows[0]?.cnt ?? 0),
  };
}

function evaluateCondition(
  metrics: UserMetrics,
  conditionType: string,
  operator: string,
  threshold: number,
): { met: boolean; currentValue: number; progressPercent: number } {
  if (conditionType === 'early_supporter_best_rank') {
    const rank = metrics.early_supporter_best_rank;
    const met = rank !== null && rank <= threshold;
    return {
      met,
      currentValue: rank ?? 0,
      progressPercent: met ? 100 : 0,
    };
  }

  const rawValue = (metrics as unknown as Record<string, number>)[conditionType] ?? 0;
  const met = operator === '<=' ? rawValue <= threshold : rawValue >= threshold;
  const progressPercent =
    threshold > 0 ? Math.min(100, Math.max(0, Math.floor((rawValue / threshold) * 100))) : 0;

  return { met, currentValue: rawValue, progressPercent };
}

export async function checkAndAwardAchievementsForUser(userId: string) {
  const [achievements, existingAwards, metrics] = await Promise.all([
    prisma.achievement.findMany({
      include: { conditions: true },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.userAchievement.findMany({
      where: { userId },
      select: { achievementId: true },
    }),
    computeUserMetrics(userId),
  ]);

  const awardedSet = new Set(existingAwards.map((a) => a.achievementId));

  for (const ach of achievements) {
    if (awardedSet.has(ach.id) || ach.conditions.length === 0) continue;

    const allMet = ach.conditions.every((cond) => {
      const res = evaluateCondition(
        metrics,
        cond.conditionType,
        cond.operator,
        Number(cond.threshold),
      );
      return res.met;
    });

    if (allMet) {
      await prisma.userAchievement.create({
        data: { userId, achievementId: ach.id },
      });
      awardedSet.add(ach.id);

      await createNotificationSafe({
        recipientId: userId,
        type: 'achievement_awarded',
        entityType: 'achievement',
        entityId: ach.id,
        message: `Вы получили достижение «${ach.title}»!`,
        deduplicationKey: `achievement:${ach.id}:${userId}`,
      });
    }
  }
}

export async function getUserAchievementsWithProgress(userId: string) {
  const [achievements, userAwards, showcase, metrics] = await Promise.all([
    prisma.achievement.findMany({
      include: { conditions: true },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.userAchievement.findMany({
      where: { userId },
    }),
    prisma.userShowcase.findMany({
      where: { userId },
      orderBy: { position: 'asc' },
    }),
    computeUserMetrics(userId),
  ]);

  const awardsMap = new Map(userAwards.map((ua) => [ua.achievementId, ua.awardedAt]));
  const showcaseSet = new Set(showcase.map((s) => s.achievementId));

  return achievements.map((ach) => {
    const awardedAt = awardsMap.get(ach.id) ?? null;
    const cond = ach.conditions[0];
    const evalRes = cond
      ? evaluateCondition(metrics, cond.conditionType, cond.operator, Number(cond.threshold))
      : { met: false, currentValue: 0, progressPercent: 0 };

    return {
      id: ach.id,
      code: ach.code,
      title: ach.title,
      description: ach.description,
      category: ach.category,
      tier: ach.tier,
      iconName: ach.iconName,
      colorKey: ach.colorKey,
      awarded: Boolean(awardedAt),
      awardedAt,
      inShowcase: showcaseSet.has(ach.id),
      progressPercent: awardedAt ? 100 : evalRes.progressPercent,
      currentValue: evalRes.currentValue,
      threshold: cond ? Number(cond.threshold) : 0,
      conditionType: cond?.conditionType ?? '',
    };
  });
}
