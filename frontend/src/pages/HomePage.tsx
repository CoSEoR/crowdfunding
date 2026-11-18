import { Link } from 'react-router-dom';
import { Compass, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function HomePage() {
  const { user } = useAuth();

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

      <section className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        <Sparkles className="mx-auto mb-2 h-5 w-5" />
        Блоки «Популярные проекты» и «Случайная подборка» появятся сразу после реализации Этапа 3 (Проекты и каталог).
      </section>
    </div>
  );
}
