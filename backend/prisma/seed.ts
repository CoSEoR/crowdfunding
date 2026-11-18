import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const roles = [
    { code: 'user', name: 'Пользователь' },
    { code: 'moderator', name: 'Модератор' },
    { code: 'admin', name: 'Администратор' },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name },
      create: role,
    });
  }

  const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: 'admin' } });
  const moderatorRole = await prisma.role.findUniqueOrThrow({ where: { code: 'moderator' } });
  const userRole = await prisma.role.findUniqueOrThrow({ where: { code: 'user' } });

  const adminPasswordHash = await bcrypt.hash('admin12345', 10);
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@crowdfunding.local' },
    update: {},
    create: {
      email: 'admin@crowdfunding.local',
      username: 'admin',
      displayName: 'Администратор',
      passwordHash: adminPasswordHash,
      bio: 'Системный администратор демонстрационной платформы.',
      settings: { create: {} },
    },
  });

  for (const r of [userRole, moderatorRole, adminRole]) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: adminUser.id, roleId: r.id } },
      update: {},
      create: { userId: adminUser.id, roleId: r.id, assignedBy: adminUser.id },
    });
  }

  const achievements = [
    {
      code: 'first_contribution',
      title: 'Первый вклад',
      description: 'Поддержите хотя бы 1 успешный проект на любую сумму.',
      conditions: [{ conditionType: 'supported_projects_count', operator: '>=', threshold: 1 }],
    },
    {
      code: 'generous_patron',
      title: 'Щедрый меценат',
      description: 'Суммарно поддержите успешные проекты на 10 000 ₽ и более.',
      conditions: [{ conditionType: 'contribution_total', operator: '>=', threshold: 10000 }],
    },
    {
      code: 'active_commenter',
      title: 'Голос сообщества',
      description: 'Оставьте комментарии в 3 разных проектах.',
      conditions: [{ conditionType: 'commented_projects_count', operator: '>=', threshold: 3 }],
    },
    {
      code: 'popular_creator',
      title: 'Лидер мнений',
      description: 'Соберите не менее 5 уникальных подписчиков на профиль или проекты.',
      conditions: [{ conditionType: 'followers_count', operator: '>=', threshold: 5 }],
    },
  ];

  for (const ach of achievements) {
    const existing = await prisma.achievement.findUnique({ where: { code: ach.code } });
    if (!existing) {
      await prisma.achievement.create({
        data: {
          code: ach.code,
          title: ach.title,
          description: ach.description,
          conditions: {
            create: ach.conditions,
          },
        },
      });
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
