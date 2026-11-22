import { prisma } from '../lib/prisma.js';

interface CreateNotificationInput {
  recipientId: string;
  actorId?: string | null;
  type: string;
  entityType: string;
  entityId: string;
  message: string;
  deduplicationKey?: string;
}

export async function createNotificationSafe(input: CreateNotificationInput) {
  if (input.deduplicationKey) {
    await prisma.notification.upsert({
      where: { deduplicationKey: input.deduplicationKey },
      update: {},
      create: {
        recipientId: input.recipientId,
        actorId: input.actorId ?? null,
        type: input.type,
        entityType: input.entityType,
        entityId: input.entityId,
        message: input.message,
        deduplicationKey: input.deduplicationKey,
      },
    });
    return;
  }

  await prisma.notification.create({
    data: {
      recipientId: input.recipientId,
      actorId: input.actorId ?? null,
      type: input.type,
      entityType: input.entityType,
      entityId: input.entityId,
      message: input.message,
    },
  });
}

export async function notifyGoalReachedIfNeeded(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      title: true,
      authorId: true,
      collectedAmount: true,
      goalAmount: true,
      goalReachedNotifiedAt: true,
      publicationStatus: true,
    },
  });

  if (
    !project ||
    project.publicationStatus === 'blocked' ||
    project.goalReachedNotifiedAt !== null ||
    Number(project.collectedAmount) < Number(project.goalAmount)
  ) {
    return;
  }

  const updated = await prisma.project.updateMany({
    where: { id: projectId, goalReachedNotifiedAt: null },
    data: { goalReachedNotifiedAt: new Date() },
  });
  if (updated.count === 0) return;

  await createNotificationSafe({
    recipientId: project.authorId,
    type: 'project_goal_reached',
    entityType: 'project',
    entityId: project.id,
    message: `Ваш проект «${project.title}» достиг 100% целевой суммы!`,
    deduplicationKey: `goal_reached:${project.id}:${project.authorId}`,
  });

  const followers = await prisma.projectFollow.findMany({
    where: { projectId: project.id },
    select: { userId: true },
  });

  for (const f of followers) {
    if (f.userId === project.authorId) continue;
    await createNotificationSafe({
      recipientId: f.userId,
      type: 'followed_project_goal_reached',
      entityType: 'project',
      entityId: project.id,
      message: `Проект «${project.title}», на который вы подписаны, достиг цели сбора!`,
      deduplicationKey: `goal_reached:${project.id}:${f.userId}`,
    });
  }
}

export async function notifyProjectFundingCompleted(
  projectId: string,
  outcome: 'successful' | 'failed',
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, title: true, authorId: true },
  });
  if (!project) return;

  const outcomeLabel =
    outcome === 'successful' ? 'успешно завершён' : 'завершён без достижения цели';

  await createNotificationSafe({
    recipientId: project.authorId,
    type: 'project_funding_completed',
    entityType: 'project',
    entityId: project.id,
    message: `Сбор средств для вашего проекта «${project.title}» ${outcomeLabel}.`,
    deduplicationKey: `funding_done:${project.id}:${project.authorId}`,
  });

  const followers = await prisma.projectFollow.findMany({
    where: { projectId: project.id },
    select: { userId: true },
  });

  for (const f of followers) {
    if (f.userId === project.authorId) continue;
    await createNotificationSafe({
      recipientId: f.userId,
      type: 'followed_project_funding_completed',
      entityType: 'project',
      entityId: project.id,
      message: `Сбор средств для отслеживаемого проекта «${project.title}» ${outcomeLabel}.`,
      deduplicationKey: `funding_done:${project.id}:${f.userId}`,
    });
  }
}

export async function notifyNewBlogPost(projectId: string, postId: string, postTitle: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, title: true, authorId: true },
  });
  if (!project) return;

  const [projectFollowers, authorFollowers] = await Promise.all([
    prisma.projectFollow.findMany({
      where: { projectId },
      select: { userId: true },
    }),
    prisma.userFollow.findMany({
      where: { followedId: project.authorId },
      select: { followerId: true },
    }),
  ]);

  const recipients = new Set<string>();
  for (const f of projectFollowers) recipients.add(f.userId);
  for (const f of authorFollowers) recipients.add(f.followerId);
  recipients.delete(project.authorId);

  for (const recipientId of recipients) {
    await createNotificationSafe({
      recipientId,
      actorId: project.authorId,
      type: 'new_blog_post',
      entityType: 'blog_post',
      entityId: postId,
      message: `Новая публикация «${postTitle}» в проекте «${project.title}»`,
      deduplicationKey: `blog_post:${postId}:${recipientId}`,
    });
  }
}

export async function notifyOnCommentCreated(params: {
  commentId: string;
  commentAuthorId: string;
  projectId: string;
  blogPostId: string | null;
  parentId: string | null;
}) {
  const project = await prisma.project.findUnique({
    where: { id: params.projectId },
    select: {
      id: true,
      title: true,
      authorId: true,
      author: {
        select: {
          settings: { select: { allProjectCommentNotificationsDisabled: true } },
        },
      },
      notificationSettings: {
        where: { userId: undefined },
        select: { userId: true, commentsDisabled: true },
      },
    },
  });
  if (!project) return;

  // Notify parent comment author if replying to someone else
  let parentAuthorId: string | null = null;
  if (params.parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: params.parentId },
      select: { authorId: true },
    });
    if (parent && parent.authorId !== params.commentAuthorId) {
      parentAuthorId = parent.authorId;
      await createNotificationSafe({
        recipientId: parent.authorId,
        actorId: params.commentAuthorId,
        type: 'comment_reply',
        entityType: 'comment',
        entityId: params.commentId,
        message: `Новый ответ на ваш комментарий в проекте «${project.title}»`,
        deduplicationKey: `comment_reply:${params.commentId}:${parent.authorId}`,
      });
    }
  }

  // Notify project author unless disabled or same user or already notified as parent author
  if (
    project.authorId !== params.commentAuthorId &&
    project.authorId !== parentAuthorId
  ) {
    const globalDisabled =
      project.author.settings?.allProjectCommentNotificationsDisabled ?? false;
    const projectPref = await prisma.projectNotificationSettings.findUnique({
      where: {
        userId_projectId: { userId: project.authorId, projectId: project.id },
      },
    });
    const projectDisabled = projectPref?.commentsDisabled ?? false;

    if (!globalDisabled && !projectDisabled) {
      const entityType = params.blogPostId ? 'blog_post' : 'project';
      const entityId = params.blogPostId ?? project.id;
      const msg = params.blogPostId
        ? `Новый комментарий к публикации в проекте «${project.title}»`
        : `Новый комментарий к вашему проекту «${project.title}»`;

      await createNotificationSafe({
        recipientId: project.authorId,
        actorId: params.commentAuthorId,
        type: params.blogPostId ? 'new_post_comment' : 'new_project_comment',
        entityType,
        entityId,
        message: msg,
        deduplicationKey: `author_comment:${params.commentId}:${project.authorId}`,
      });
    }
  }
}
