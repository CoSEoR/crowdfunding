import { Link } from 'react-router-dom';
import { ArrowRight, Compass, HeartHandshake, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useHomeProjects } from '@/hooks/useProjects';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProjectCard } from '@/components/ProjectCard';

export function HomePage() {
  const { user } = useAuth();
  const { data, isLoading } = useHomeProjects();

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border bg-card p-8 text-center shadow-sm sm:p-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Поддерживайте идеи и запускайте свои проекты
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Локальная демонстрационная краудфандинговая платформа для создания проектов, публикации
          обновлений, заказа наград и общения с сообществом.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link to="/projects">
            <Button size="lg" className="gap-2">
              <Compass className="h-4 w-4" />
              Перейти в каталог
            </Button>
          </Link>
          {user ? (
            !user.isBanned && (
              <Link to="/projects/new">
                <Button size="lg" variant="outline">
                  Создать проект
                </Button>
              </Link>
            )
          ) : (
            <Link to="/register">
              <Button size="lg" variant="outline">
                Зарегистрироваться
              </Button>
            </Link>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <HeartHandshake className="h-5 w-5 text-primary" />
              Прозрачные сборы и награды
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Следите за прогрессом в реальном времени, поддерживайте проекты безвозмездно или
            оформляйте награды от авторов.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Живое сообщество и блоги авторов
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Обсуждайте проекты в древовидных комментариях, подписывайтесь на авторов и получайте
            достижения.
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">Популярные проекты</h2>
          <Link
            to="/projects?sort=popular"
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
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

      {data?.random && data.random.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">Случайная подборка</h2>
            <Link
              to="/projects"
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              Открыть каталог <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.random.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
