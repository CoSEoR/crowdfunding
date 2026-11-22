import cron from 'node-cron';
import { prisma } from '../lib/prisma.js';
import { finalizeProjectFunding } from '../services/projectFunding.js';

export function startFundingCron() {
  // Check expired active projects every minute
  cron.schedule('* * * * *', async () => {
    try {
      const expiredProjects = await prisma.project.findMany({
        where: {
          fundingStatus: 'active',
          deadline: { lte: new Date() },
        },
        select: { id: true },
      });

      for (const project of expiredProjects) {
        await finalizeProjectFunding(project.id, 'deadline', null);
      }
    } catch (err) {
      console.error('[fundingCron] Error finalizing expired projects:', err);
    }
  });
}
