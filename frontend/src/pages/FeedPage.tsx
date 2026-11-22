import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Heart, MessageSquare, Rss } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useFeed } from '@/hooks/useSocial';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function FeedPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useFeed(page, Boolean(user));

  if (authLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-2">
        <Rss className="h-6 w-6" />
        <h1 className="text-2xl font-bold tracking-tight">Лента подписок</h1>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-muted-foreground">Загрузка ленты...</div>
      ) : !data?.items.length ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            В вашей ленте пока нет публикаций. Подпишитесь на интересные{' '}
            <Link to="/projects" className="underline">
              проекты
            </Link>{' '}
            или авторов!
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {data.items.map((post) => (
            <Card key={post.id}>
              <CardContent className="space-y-2 p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Link
                    to={`/projects/${post.project.slug}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {post.project.title}
                  </Link>
                  <span>·</span>
                  <Link
                    to={`/users/${post.project.author.username}`}
                    className="hover:underline"
                  >
                    {post.project.author.displayName || post.project.author.username}
                  </Link>
                  <span>·</span>
                  <span>{new Date(post.createdAt).toLocaleString('ru-RU')}</span>
                </div>

                <Link
                  to={`/projects/${post.project.slug}/blog/${post.slug}`}
                  className="block text-lg font-semibold hover:underline"
                >
                  {post.title}
                </Link>

                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Heart className="h-3.5 w-3.5" /> {post.likesCount}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5" /> {post.commentsCount}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}

          {data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Назад
              </Button>
              <span className="text-sm text-muted-foreground">
                Страница {data.pagination.page} из {data.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Вперёд
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
