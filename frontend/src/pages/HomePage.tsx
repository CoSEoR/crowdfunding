import { Link } from 'react-router-dom';
import { ArrowRight, Award, Compass, Percent, ShieldCheck, Target, Trophy } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useCatalogProjects, useHomeProjects } from '@/hooks/useProjects';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProjectCard } from '@/components/ProjectCard';

export function HomePage() {
  const { user } = useAuth();
  const { data, isLoading } = useHomeProjects();
  const catalogQuery = useCatalogProjects({ sort: 'popular' });
  const showcaseProjects = (catalogQuery.data?.items ?? []).slice(0, 8);

  return (
    <div className="space-y-12">
      <section className="rounded-2xl p-8 text-center sm:p-12 my-20 justify-self-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-6xl max-w-4xl">
          Превратите идею в реальный проект<span className="text-auxiliary-accent1"> без долгов и кредитов</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Краудфандинговая платформа для создания проектов, публикации
          обновлений, заказа наград и общения с сообществом.
        </p>
        <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
          {user ? (
            !user.isBanned && (
              <Link to="/projects/new">
                <Button
                  size="lg"
                  className="bg-foreground text-white hover:bg-[#720026]"
                >
                  Создать проект
                </Button>
              </Link>
            )
          ) : (
            <Link to="/register">
              <Button
                size="lg"
                className="bg-foreground text-white hover:bg-[#720026]"
              >
                Зарегистрироваться
              </Button>
            </Link>
          )}
          <Link to="/projects">
            <Button
              size="lg"
              className="gap-2 bg-auxiliary-background1 text-foreground hover:bg-[#f6d5cb] shadow-none"
            >
              <Compass className="h-4 w-4" />
              В каталог
            </Button>
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3 my-33">
        <Card className="border-0 bg-auxiliary-background1 text-foreground shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Percent className="h-5 w-5" />
              Низкая комиссия
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-body-text">
            Минимальная комиссия платформы позволяет направить максимум собранных средств
            на реализацию вашей идеи.
          </CardContent>
        </Card>
        <Card className="border-0 bg-[#fdece7] text-foreground shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Target className="h-5 w-5" />
              &quot;Всё или ничего&quot;
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-body-text">
            Средства передаются автору только при достижении цели сбора — иначе деньги
            не будут списываться.
          </CardContent>
        </Card>
        <Card className="border-0 bg-[#fdece7] text-foreground shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Award className="h-5 w-5" />
              Достижения и награды
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-body-text">
            Получайте достижения за активность на платформе и выбирайте уникальные награды
            от авторов проектов.
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4 mb-32">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight sm:text-3xl">Популярные проекты сейчас</h2>
          <Link
            to="/projects?sort=popular"
            className="flex items-center gap-1 text-sm font-medium text-foreground hover:text-[#720026]"
          >
            Все проекты <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Загрузка проектов...</p>
        ) : data?.popular.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.popular.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">
            Пока нет опубликованных проектов. Создайте первый проект!
          </p>
        )}
      </section>

      {/* 3 alternating feature sections */}
      <section className="grid items-center gap-8 md:grid-cols-2 mb-32">
        <div className="order-2 space-y-4 md:order-1">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Низкая комиссия для авторов
          </h2>
          <p className="text-muted-foreground">
            Мы удерживаем минимальную комиссию только при успешном завершении сбора,
            чтобы почти каждый рубль от сообщества работал на создание вашего продукта.
          </p>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:text-[#720026]"
          >
            Все проекты <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="order-1 flex aspect-[16/10] items-center justify-center rounded-2xl bg-[#fdece7] p-8 md:order-2">
          <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-foreground">
            <Percent className="h-12 w-12 text-[#fff4ed]" />
          </div>
        </div>
      </section>

      <section className="grid items-center gap-8 md:grid-cols-2 mb-32">
        <div className="order-1 flex aspect-[16/10] items-center justify-center rounded-2xl bg-[#fdece7] p-8">
          <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-foreground">
            <ShieldCheck className="h-12 w-12 text-[#fff4ed]" />
          </div>
        </div>
        <div className="order-2 space-y-4">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Честная модель «Всё или ничего»
          </h2>
          <p className="text-muted-foreground">
            Сбор считается успешным, только если проект набирает полную заявленную сумму
            до дедлайна. Это защищает сторонников от недофинансированных инициатив и
            делает бюджет каждого проекта прозрачным.
          </p>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:text-[#720026]"
          >
            Все проекты <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="grid items-center gap-8 md:grid-cols-2 mb-32">
        <div className="order-2 space-y-4 md:order-1">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Достижения и признание сообщества
          </h2>
          <p className="text-muted-foreground">
            Поддерживайте авторов, делитесь комментариями и запускайте собственные
            инициативы, открывая значки достижений. Закрепляйте лучшие из них в профиле,
            чтобы ваша история на платформе была заметна всем.
          </p>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:text-[#720026]"
          >
            Все проекты <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="order-1 flex aspect-[16/10] items-center justify-center rounded-2xl bg-[#fdece7] p-8 md:order-2">
          <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-foreground">
            <Trophy className="h-12 w-12 text-[#fff4ed]" />
          </div>
        </div>
      </section>

      {/* Section with 2 rows of 4 project cards (4 on mobile) */}
      {showcaseProjects.length > 0 && (
        <section className="space-y-4 mb-32">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight sm:text-3xl">Больше проектов</h2>
            <Link
              to="/projects"
              className="flex items-center gap-1 text-sm font-medium text-foreground hover:text-[#720026]"
            >
              Все проекты <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {showcaseProjects.map((p, idx) => (
              <div key={p.id} className={idx >= 4 ? 'hidden sm:flex' : 'flex'}>
                <ProjectCard project={p} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Final CTA section */}
      <section className="rounded-2xl bg-[#fdece7] p-8 text-center sm:py-32 mb-16">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Готовы проверить свою идею на прочность?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground mb-12">
          Создайте страницу проекта за несколько минут, расскажите о своей цели и
          найдите единомышленников.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to={user ? (user.isBanned ? '/cabinet' : '/projects/new') : '/login'}>
            <Button size="lg" className="bg-foreground text-white hover:bg-[#720026]">
              Создать проект
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
