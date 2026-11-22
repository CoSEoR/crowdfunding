import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

interface SeedAchievement {
  code: string;
  title: string;
  description: string;
  category: string;
  tier: number;
  iconName: string;
  colorKey: string;
  sortOrder: number;
  conditionType: string;
  operator: '>=' | '<=';
  threshold: number;
}

const ACHIEVEMENTS: SeedAchievement[] = [
  // 1. Завершённые успешные проекты (emerald, Rocket)
  {
    code: 'successful_projects_1',
    title: 'Первопроходец',
    description: 'Завершите 1 проект с успешным сбором',
    category: 'author_successful_projects',
    tier: 1,
    iconName: 'Rocket',
    colorKey: 'emerald',
    sortOrder: 101,
    conditionType: 'successful_projects_count',
    operator: '>=',
    threshold: 1,
  },
  {
    code: 'successful_projects_2',
    title: 'Созидатель',
    description: 'Завершите 2 проекта с успешным сбором',
    category: 'author_successful_projects',
    tier: 2,
    iconName: 'Rocket',
    colorKey: 'emerald',
    sortOrder: 102,
    conditionType: 'successful_projects_count',
    operator: '>=',
    threshold: 2,
  },
  {
    code: 'successful_projects_3',
    title: 'Магистр идей',
    description: 'Завершите 5 проектов с успешным сбором',
    category: 'author_successful_projects',
    tier: 3,
    iconName: 'Rocket',
    colorKey: 'emerald',
    sortOrder: 103,
    conditionType: 'successful_projects_count',
    operator: '>=',
    threshold: 5,
  },

  // 2. Мои подписчики (indigo, Compass)
  {
    code: 'user_followers_1',
    title: 'Ориентир',
    description: 'Наберите 5 подписчиков профиля',
    category: 'author_followers',
    tier: 1,
    iconName: 'Compass',
    colorKey: 'indigo',
    sortOrder: 201,
    conditionType: 'user_followers_count',
    operator: '>=',
    threshold: 5,
  },
  {
    code: 'user_followers_2',
    title: 'Новатор',
    description: 'Наберите 15 подписчиков профиля',
    category: 'author_followers',
    tier: 2,
    iconName: 'Compass',
    colorKey: 'indigo',
    sortOrder: 202,
    conditionType: 'user_followers_count',
    operator: '>=',
    threshold: 15,
  },
  {
    code: 'user_followers_3',
    title: 'Идеолог',
    description: 'Наберите 50 подписчиков профиля',
    category: 'author_followers',
    tier: 3,
    iconName: 'Compass',
    colorKey: 'indigo',
    sortOrder: 203,
    conditionType: 'user_followers_count',
    operator: '>=',
    threshold: 50,
  },

  // 3. Подписчики проекта (violet, Magnet)
  {
    code: 'project_followers_1',
    title: 'Магнит',
    description: 'Соберите 10 подписчиков на одном проекте',
    category: 'author_project_followers',
    tier: 1,
    iconName: 'Magnet',
    colorKey: 'violet',
    sortOrder: 301,
    conditionType: 'max_project_followers_count',
    operator: '>=',
    threshold: 10,
  },
  {
    code: 'project_followers_2',
    title: 'Авангард',
    description: 'Соберите 30 подписчиков на одном проекте',
    category: 'author_project_followers',
    tier: 2,
    iconName: 'Magnet',
    colorKey: 'violet',
    sortOrder: 302,
    conditionType: 'max_project_followers_count',
    operator: '>=',
    threshold: 30,
  },
  {
    code: 'project_followers_3',
    title: 'Эпицентр',
    description: 'Соберите 80 подписчиков на одном проекте',
    category: 'author_project_followers',
    tier: 3,
    iconName: 'Magnet',
    colorKey: 'violet',
    sortOrder: 303,
    conditionType: 'max_project_followers_count',
    operator: '>=',
    threshold: 80,
  },

  // 4. Поддержавшие проект (amber, Crown)
  {
    code: 'project_supporters_1',
    title: 'Рулевой',
    description: '5 подтверждённых бэкеров в одном проекте',
    category: 'author_project_supporters',
    tier: 1,
    iconName: 'Crown',
    colorKey: 'amber',
    sortOrder: 401,
    conditionType: 'max_project_supporters_count',
    operator: '>=',
    threshold: 5,
  },
  {
    code: 'project_supporters_2',
    title: 'Лидер',
    description: '20 подтверждённых бэкеров в одном проекте',
    category: 'author_project_supporters',
    tier: 2,
    iconName: 'Crown',
    colorKey: 'amber',
    sortOrder: 402,
    conditionType: 'max_project_supporters_count',
    operator: '>=',
    threshold: 20,
  },
  {
    code: 'project_supporters_3',
    title: 'Вождь',
    description: '50 подтверждённых бэкеров в одном проекте',
    category: 'author_project_supporters',
    tier: 3,
    iconName: 'Crown',
    colorKey: 'amber',
    sortOrder: 403,
    conditionType: 'max_project_supporters_count',
    operator: '>=',
    threshold: 50,
  },

  // 5. Посты в блоге (sky, Feather)
  {
    code: 'blog_posts_1',
    title: 'Спикер',
    description: 'Опубликуйте 3 поста в блогах проектов',
    category: 'author_blog_posts',
    tier: 1,
    iconName: 'Feather',
    colorKey: 'sky',
    sortOrder: 501,
    conditionType: 'blog_posts_count',
    operator: '>=',
    threshold: 3,
  },
  {
    code: 'blog_posts_2',
    title: 'Публицист',
    description: 'Опубликуйте 7 постов в блогах проектов',
    category: 'author_blog_posts',
    tier: 2,
    iconName: 'Feather',
    colorKey: 'sky',
    sortOrder: 502,
    conditionType: 'blog_posts_count',
    operator: '>=',
    threshold: 7,
  },
  {
    code: 'blog_posts_3',
    title: 'Летописец',
    description: 'Опубликуйте 15 постов в блогах проектов',
    category: 'author_blog_posts',
    tier: 3,
    iconName: 'Feather',
    colorKey: 'sky',
    sortOrder: 503,
    conditionType: 'blog_posts_count',
    operator: '>=',
    threshold: 15,
  },

  // 6. Оверфинансированный проект (rose, TrendingUp)
  {
    code: 'overfunded_1',
    title: 'Фаворит',
    description: 'Завершите проект со сбором от 150% цели',
    category: 'author_overfunded',
    tier: 1,
    iconName: 'TrendingUp',
    colorKey: 'rose',
    sortOrder: 601,
    conditionType: 'max_overfunded_percent',
    operator: '>=',
    threshold: 150,
  },
  {
    code: 'overfunded_2',
    title: 'Феномен',
    description: 'Завершите проект со сбором от 400% цели',
    category: 'author_overfunded',
    tier: 2,
    iconName: 'TrendingUp',
    colorKey: 'rose',
    sortOrder: 602,
    conditionType: 'max_overfunded_percent',
    operator: '>=',
    threshold: 400,
  },
  {
    code: 'overfunded_3',
    title: 'Триумфатор',
    description: 'Завершите проект со сбором от 1000% цели',
    category: 'author_overfunded',
    tier: 3,
    iconName: 'TrendingUp',
    colorKey: 'rose',
    sortOrder: 603,
    conditionType: 'max_overfunded_percent',
    operator: '>=',
    threshold: 1000,
  },

  // 7. Сумма поддержки чужих проектов (teal, Coins)
  {
    code: 'contribution_1',
    title: 'Меценат',
    description: 'Поддержите чужие проекты на сумму от 1 500 ₽',
    category: 'user_contribution_total',
    tier: 1,
    iconName: 'Coins',
    colorKey: 'teal',
    sortOrder: 701,
    conditionType: 'contribution_total',
    operator: '>=',
    threshold: 1500,
  },
  {
    code: 'contribution_2',
    title: 'Покровитель',
    description: 'Поддержите чужие проекты на сумму от 5 000 ₽',
    category: 'user_contribution_total',
    tier: 2,
    iconName: 'Coins',
    colorKey: 'teal',
    sortOrder: 702,
    conditionType: 'contribution_total',
    operator: '>=',
    threshold: 5000,
  },
  {
    code: 'contribution_3',
    title: 'Филантроп',
    description: 'Поддержите чужие проекты на сумму от 10 000 ₽',
    category: 'user_contribution_total',
    tier: 3,
    iconName: 'Coins',
    colorKey: 'teal',
    sortOrder: 703,
    conditionType: 'contribution_total',
    operator: '>=',
    threshold: 10000,
  },

  // 8. Прокомментированные чужие проекты (blue, MessageSquare)
  {
    code: 'commented_projects_1',
    title: 'Слушатель',
    description: 'Оставьте комментарии в 10 чужих проектах',
    category: 'user_commented_projects',
    tier: 1,
    iconName: 'MessageSquare',
    colorKey: 'blue',
    sortOrder: 801,
    conditionType: 'commented_projects_count',
    operator: '>=',
    threshold: 10,
  },
  {
    code: 'commented_projects_2',
    title: 'Собеседник',
    description: 'Оставьте комментарии в 25 чужих проектах',
    category: 'user_commented_projects',
    tier: 2,
    iconName: 'MessageSquare',
    colorKey: 'blue',
    sortOrder: 802,
    conditionType: 'commented_projects_count',
    operator: '>=',
    threshold: 25,
  },
  {
    code: 'commented_projects_3',
    title: 'Критик',
    description: 'Оставьте комментарии в 50 чужих проектах',
    category: 'user_commented_projects',
    tier: 3,
    iconName: 'MessageSquare',
    colorKey: 'blue',
    sortOrder: 803,
    conditionType: 'commented_projects_count',
    operator: '>=',
    threshold: 50,
  },

  // 9. Ответы на чужие комментарии (cyan, MessagesSquare)
  {
    code: 'replies_1',
    title: 'Советник',
    description: 'Оставьте 10 ответов на чужие комментарии',
    category: 'user_replies',
    tier: 1,
    iconName: 'MessagesSquare',
    colorKey: 'cyan',
    sortOrder: 901,
    conditionType: 'replies_to_others_count',
    operator: '>=',
    threshold: 10,
  },
  {
    code: 'replies_2',
    title: 'Дипломат',
    description: 'Оставьте 25 ответов на чужие комментарии',
    category: 'user_replies',
    tier: 2,
    iconName: 'MessagesSquare',
    colorKey: 'cyan',
    sortOrder: 902,
    conditionType: 'replies_to_others_count',
    operator: '>=',
    threshold: 25,
  },
  {
    code: 'replies_3',
    title: 'Аналитик',
    description: 'Оставьте 50 ответов на чужие комментарии',
    category: 'user_replies',
    tier: 3,
    iconName: 'MessagesSquare',
    colorKey: 'cyan',
    sortOrder: 903,
    conditionType: 'replies_to_others_count',
    operator: '>=',
    threshold: 50,
  },

  // 10. Поставленные лайки (red, Heart)
  {
    code: 'likes_1',
    title: 'Любитель',
    description: 'Поставьте 30 лайков постам и комментариям',
    category: 'user_likes_given',
    tier: 1,
    iconName: 'Heart',
    colorKey: 'red',
    sortOrder: 1001,
    conditionType: 'likes_given_count',
    operator: '>=',
    threshold: 30,
  },
  {
    code: 'likes_2',
    title: 'Ценитель',
    description: 'Поставьте 100 лайков постам и комментариям',
    category: 'user_likes_given',
    tier: 2,
    iconName: 'Heart',
    colorKey: 'red',
    sortOrder: 1002,
    conditionType: 'likes_given_count',
    operator: '>=',
    threshold: 100,
  },
  {
    code: 'likes_3',
    title: 'Эмпат',
    description: 'Поставьте 200 лайков постам и комментариям',
    category: 'user_likes_given',
    tier: 3,
    iconName: 'Heart',
    colorKey: 'red',
    sortOrder: 1003,
    conditionType: 'likes_given_count',
    operator: '>=',
    threshold: 200,
  },

  // 11. Подписки на чужих авторов или проекты (lime, Binoculars)
  {
    code: 'following_1',
    title: 'Наблюдатель',
    description: 'Оформите 5 подписок на авторов или проекты',
    category: 'user_following',
    tier: 1,
    iconName: 'Binoculars',
    colorKey: 'lime',
    sortOrder: 1101,
    conditionType: 'following_total_count',
    operator: '>=',
    threshold: 5,
  },
  {
    code: 'following_2',
    title: 'Следопыт',
    description: 'Оформите 10 подписок на авторов или проекты',
    category: 'user_following',
    tier: 2,
    iconName: 'Binoculars',
    colorKey: 'lime',
    sortOrder: 1102,
    conditionType: 'following_total_count',
    operator: '>=',
    threshold: 10,
  },
  {
    code: 'following_3',
    title: 'Детектив',
    description: 'Оформите 20 подписок на авторов или проекты',
    category: 'user_following',
    tier: 3,
    iconName: 'Binoculars',
    colorKey: 'lime',
    sortOrder: 1103,
    conditionType: 'following_total_count',
    operator: '>=',
    threshold: 20,
  },

  // 12. Уникальные купленные награды (purple, Gift)
  {
    code: 'rewards_1',
    title: 'Собиратель',
    description: 'Купите 3 уникальные награды в чужих проектах',
    category: 'user_unique_rewards',
    tier: 1,
    iconName: 'Gift',
    colorKey: 'purple',
    sortOrder: 1201,
    conditionType: 'unique_rewards_count',
    operator: '>=',
    threshold: 3,
  },
  {
    code: 'rewards_2',
    title: 'Коллекционер',
    description: 'Купите 9 уникальных наград в чужих проектах',
    category: 'user_unique_rewards',
    tier: 2,
    iconName: 'Gift',
    colorKey: 'purple',
    sortOrder: 1202,
    conditionType: 'unique_rewards_count',
    operator: '>=',
    threshold: 9,
  },
  {
    code: 'rewards_3',
    title: 'Амбассадор',
    description: 'Купите 18 уникальных наград в чужих проектах',
    category: 'user_unique_rewards',
    tier: 3,
    iconName: 'Gift',
    colorKey: 'purple',
    sortOrder: 1203,
    conditionType: 'unique_rewards_count',
    operator: '>=',
    threshold: 18,
  },

  // 13. Поддержка в числе первых (orange, Zap)
  {
    code: 'early_supporter_1',
    title: 'Ранняя пташка',
    description: 'Поддержите чужой успешный проект в числе первых 20 бэкеров',
    category: 'user_early_supporter',
    tier: 1,
    iconName: 'Zap',
    colorKey: 'orange',
    sortOrder: 1301,
    conditionType: 'early_supporter_best_rank',
    operator: '<=',
    threshold: 20,
  },
  {
    code: 'early_supporter_2',
    title: 'Провидец',
    description: 'Поддержите чужой успешный проект в числе первых 5 бэкеров',
    category: 'user_early_supporter',
    tier: 3,
    iconName: 'Zap',
    colorKey: 'orange',
    sortOrder: 1302,
    conditionType: 'early_supporter_best_rank',
    operator: '<=',
    threshold: 5,
  },

  // 14. За 12 часов до дедлайна (fuchsia, Hourglass, средняя насыщенность tier 2)
  {
    code: 'last_minute_1',
    title: 'Замыкающий',
    description: 'Поддержите чужой успешный проект за 12 часов до дедлайна',
    category: 'user_last_minute',
    tier: 2,
    iconName: 'Hourglass',
    colorKey: 'fuchsia',
    sortOrder: 1401,
    conditionType: 'last_minute_supporter_count',
    operator: '>=',
    threshold: 1,
  },
];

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

  // Remove obsolete initial placeholder achievements
  const validCodes = ACHIEVEMENTS.map((a) => a.code);
  await prisma.achievement.deleteMany({
    where: { code: { notIn: validCodes } },
  });

  for (const ach of ACHIEVEMENTS) {
    const existing = await prisma.achievement.findUnique({ where: { code: ach.code } });
    if (existing) {
      await prisma.achievement.update({
        where: { id: existing.id },
        data: {
          title: ach.title,
          description: ach.description,
          category: ach.category,
          tier: ach.tier,
          iconName: ach.iconName,
          colorKey: ach.colorKey,
          sortOrder: ach.sortOrder,
        },
      });
      await prisma.achievementCondition.deleteMany({ where: { achievementId: existing.id } });
      await prisma.achievementCondition.create({
        data: {
          achievementId: existing.id,
          conditionType: ach.conditionType,
          operator: ach.operator,
          threshold: ach.threshold,
        },
      });
    } else {
      await prisma.achievement.create({
        data: {
          code: ach.code,
          title: ach.title,
          description: ach.description,
          category: ach.category,
          tier: ach.tier,
          iconName: ach.iconName,
          colorKey: ach.colorKey,
          sortOrder: ach.sortOrder,
          conditions: {
            create: {
              conditionType: ach.conditionType,
              operator: ach.operator,
              threshold: ach.threshold,
            },
          },
        },
      });
    }
  }

  console.log(`Seed completed successfully (${ACHIEVEMENTS.length} achievements).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
