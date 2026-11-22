import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { notifyProjectFundingCompleted } from './notifications.js';
import { checkAndAwardAchievementsForUser } from './achievements.js';

export async function recalculateActiveProjectAggregates(
  tx: Prisma.TransactionClient,
  projectId: string,
) {
  const [pledgeSum, orderSum, userPledges, guestPledges, userOrders] = await Promise.all([
    tx.pledge.aggregate({
      where: { projectId, status: { in: ['pending', 'confirmed'] } },
      _sum: { amount: true },
    }),
    tx.rewardOrder.aggregate({
      where: { projectId, status: { in: ['pending', 'confirmed'] } },
      _sum: { totalAmount: true },
    }),
    tx.pledge.findMany({
      where: { projectId, status: { in: ['pending', 'confirmed'] }, userId: { not: null } },
      select: { userId: true },
      distinct: ['userId'],
    }),
    tx.pledge.findMany({
      where: {
        projectId,
        status: { in: ['pending', 'confirmed'] },
        userId: null,
        guestEmail: { not: null },
      },
      select: { guestEmail: true },
      distinct: ['guestEmail'],
    }),
    tx.rewardOrder.findMany({
      where: { projectId, status: { in: ['pending', 'confirmed'] } },
      select: { userId: true },
      distinct: ['userId'],
    }),
  ]);

  const totalPledges = Number(pledgeSum._sum.amount ?? 0);
  const totalOrders = Number(orderSum._sum.totalAmount ?? 0);
  const collectedAmount = Math.round((totalPledges + totalOrders) * 100) / 100;

  const uniqueParticipants = new Set<string>();
  for (const p of userPledges) {
    if (p.userId) uniqueParticipants.add(`u:${p.userId}`);
  }
  for (const g of guestPledges) {
    if (g.guestEmail) uniqueParticipants.add(`g:${g.guestEmail.toLowerCase()}`);
  }
  for (const o of userOrders) {
    uniqueParticipants.add(`u:${o.userId}`);
  }

  return tx.project.update({
    where: { id: projectId },
    data: {
      collectedAmount,
      supportersCount: uniqueParticipants.size,
    },
  });
}

export async function finalizeProjectFunding(
  projectId: string,
  closedReason: 'deadline' | 'author',
  actorId: string | null = null,
) {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`;

    const project = await tx.project.findUnique({ where: { id: projectId } });
    if (!project || project.fundingStatus !== 'active') {
      return { project, transitionedTo: null as 'successful' | 'failed' | null };
    }

    const updatedAgg = await recalculateActiveProjectAggregates(tx, projectId);
    const isSuccessful = Number(updatedAgg.collectedAmount) >= Number(project.goalAmount);
    const nextFundingStatus = isSuccessful ? 'successful' : 'failed';
    const nextOpStatus = isSuccessful ? 'confirmed' : 'cancelled';
    const reasonText =
      closedReason === 'deadline'
        ? 'Завершение сбора по истечении срока'
        : 'Досрочное завершение сбора автором';

    const pendingPledges = await tx.pledge.findMany({
      where: { projectId, status: 'pending' },
      select: { id: true },
    });

    if (pendingPledges.length > 0) {
      await tx.pledge.updateMany({
        where: { projectId, status: 'pending' },
        data: { status: nextOpStatus },
      });
      await tx.pledgeEvent.createMany({
        data: pendingPledges.map((p) => ({
          pledgeId: p.id,
          oldStatus: 'pending',
          newStatus: nextOpStatus,
          reason: reasonText,
          actorId,
        })),
      });
    }

    const pendingOrders = await tx.rewardOrder.findMany({
      where: { projectId, status: 'pending' },
      select: { id: true },
    });

    if (pendingOrders.length > 0) {
      await tx.rewardOrder.updateMany({
        where: { projectId, status: 'pending' },
        data: { status: nextOpStatus },
      });
      await tx.rewardOrderEvent.createMany({
        data: pendingOrders.map((o) => ({
          rewardOrderId: o.id,
          oldStatus: 'pending',
          newStatus: nextOpStatus,
          reason: reasonText,
          actorId,
        })),
      });
    }

    const finalized = await tx.project.update({
      where: { id: projectId },
      data: {
        fundingStatus: nextFundingStatus,
        closedReason,
      },
    });

    await tx.projectStatusHistory.create({
      data: {
        projectId,
        oldPublicationStatus: project.publicationStatus,
        newPublicationStatus: project.publicationStatus,
        oldFundingStatus: project.fundingStatus,
        newFundingStatus: nextFundingStatus,
        reason: reasonText,
        changedBy: actorId,
      },
    });

    return { project: finalized, transitionedTo: nextFundingStatus as 'successful' | 'failed' };
  });

  if (result.transitionedTo && result.project) {
    await notifyProjectFundingCompleted(projectId, result.transitionedTo).catch((err) =>
      console.error('[notifyProjectFundingCompleted]', err),
    );

    if (result.transitionedTo === 'successful') {
      try {
        const [pledgeUsers, orderUsers] = await Promise.all([
          prisma.pledge.findMany({
            where: { projectId, status: 'confirmed', userId: { not: null } },
            select: { userId: true },
            distinct: ['userId'],
          }),
          prisma.rewardOrder.findMany({
            where: { projectId, status: 'confirmed' },
            select: { userId: true },
            distinct: ['userId'],
          }),
        ]);
        const userIds = new Set<string>([result.project.authorId]);
        for (const p of pledgeUsers) if (p.userId) userIds.add(p.userId);
        for (const o of orderUsers) userIds.add(o.userId);

        for (const uid of userIds) {
          await checkAndAwardAchievementsForUser(uid);
        }
      } catch (err) {
        console.error('[achievements after successful funding]', err);
      }
    }
  }

  return result.project;
}

export async function finalizeExpiredProjectIfNeeded(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, fundingStatus: true, deadline: true },
  });

  if (project && project.fundingStatus === 'active' && project.deadline <= new Date()) {
    await finalizeProjectFunding(project.id, 'deadline', null);
  }
}
