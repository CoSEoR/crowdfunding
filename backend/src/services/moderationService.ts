import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';
import { createNotificationSafe } from './notifications.js';

export async function blockProjectWithRefunds(
  projectId: string,
  reason: string,
  moderatorId: string,
) {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`;

    const project = await tx.project.findUnique({ where: { id: projectId } });
    if (!project) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Проект не найден');
    }
    if (project.publicationStatus === 'blocked') {
      return { project, alreadyBlocked: true, affectedUserIds: [] as string[] };
    }

    const activePledges = await tx.pledge.findMany({
      where: { projectId, status: { in: ['pending', 'confirmed'] } },
      select: { id: true, userId: true, status: true },
    });

    for (const p of activePledges) {
      await tx.pledge.update({
        where: { id: p.id },
        data: { status: 'refunded' },
      });
      await tx.pledgeEvent.create({
        data: {
          pledgeId: p.id,
          oldStatus: p.status,
          newStatus: 'refunded',
          reason: `Блокировка проекта: ${reason}`,
          actorId: moderatorId,
        },
      });
    }

    const activeOrders = await tx.rewardOrder.findMany({
      where: { projectId, status: { in: ['pending', 'confirmed'] } },
      select: { id: true, userId: true, status: true },
    });

    for (const o of activeOrders) {
      await tx.rewardOrder.update({
        where: { id: o.id },
        data: { status: 'refunded' },
      });
      await tx.rewardOrderEvent.create({
        data: {
          rewardOrderId: o.id,
          oldStatus: o.status,
          newStatus: 'refunded',
          reason: `Блокировка проекта: ${reason}`,
          actorId: moderatorId,
        },
      });
    }

    await tx.rewardItem.updateMany({
      where: { projectId },
      data: { quantityOrdered: 0 },
    });

    const updatedProject = await tx.project.update({
      where: { id: projectId },
      data: {
        publicationStatus: 'blocked',
        blockedReason: reason,
        blockedAt: new Date(),
        collectedAmount: 0,
        supportersCount: 0,
      },
    });

    await tx.projectStatusHistory.create({
      data: {
        projectId,
        oldPublicationStatus: project.publicationStatus,
        newPublicationStatus: 'blocked',
        oldFundingStatus: project.fundingStatus,
        newFundingStatus: project.fundingStatus,
        reason,
        changedBy: moderatorId,
      },
    });

    await tx.moderationAction.create({
      data: {
        moderatorId,
        actionType: 'block_project',
        projectId,
        reason,
      },
    });

    const affectedUserIds = new Set<string>();
    for (const p of activePledges) if (p.userId) affectedUserIds.add(p.userId);
    for (const o of activeOrders) affectedUserIds.add(o.userId);
    affectedUserIds.delete(project.authorId);

    return {
      project: updatedProject,
      alreadyBlocked: false,
      affectedUserIds: Array.from(affectedUserIds),
    };
  });

  if (!result.alreadyBlocked) {
    await createNotificationSafe({
      recipientId: result.project.authorId,
      actorId: moderatorId,
      type: 'project_blocked',
      entityType: 'project',
      entityId: result.project.id,
      message: `Ваш проект «${result.project.title}» заблокирован модерацией. Причина: ${reason}`,
      deduplicationKey: `project_blocked:${result.project.id}`,
    }).catch((err) => console.error('[notify project_blocked]', err));

    for (const uid of result.affectedUserIds) {
      await createNotificationSafe({
        recipientId: uid,
        actorId: moderatorId,
        type: 'project_blocked_refund',
        entityType: 'project',
        entityId: result.project.id,
        message: `Проект «${result.project.title}» был заблокирован. По вашим операциям оформлен демонстрационный возврат.`,
        deduplicationKey: `project_blocked_refund:${result.project.id}:${uid}`,
      }).catch((err) => console.error('[notify project_blocked_refund]', err));
    }
  }

  return result.project;
}
