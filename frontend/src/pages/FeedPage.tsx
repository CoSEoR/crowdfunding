import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart, MessageSquare, Rss, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useFeed } from '@/hooks/useSocial';
import { apiFetch } from '@/lib/api';
import { getThumbUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MarkdownContent } from '@/components/MarkdownContent';

export function FeedPage() {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useFeed(page, Boolean(user));

  const likePostMutation = useMutation({
    mutationFn: (postId: string) => apiFetch(`/api/blog/${postId}/like`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });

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
          {data.items.map((post) => {
            const postUrl = `/projects/${post.project.slug}/blog/${post.slug}`;
            const authorName = post.project.author.displayName || post.project.author.username;

            return (
              <Card
                key={post.id}
                onClick={() => navigate(postUrl)}
                className="cursor-pointer transition-shadow hover:shadow-md"
              >
                <CardContent className="space-y-4 p-5">
                  <div className="min-w-0 space-y-2">
                    {post.isPinned && <Badge>Закреплено</Badge>}
                    <div>
                      <h2 className="text-lg font-semibold leading-snug">{post.title}</h2>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {post.project.title}
                      </p>
                    </div>

                    <Link
                      to={`/users/${post.project.author.username}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-2.5 rounded-md py-1 pr-2 transition-colors hover:bg-accent/60"
                    >
                      {post.project.author.avatarPath ? (
                        <img
                          src={getThumbUrl(post.project.author.avatarPath)}
                          alt=""
                          className="h-8 w-8 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                          <User className="h-4 w-4" />
                        </span>
                      )}
                      <div className="min-w-0 text-left">
                        <div className="truncate text-sm font-medium">{authorName}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(post.createdAt).toLocaleString('ru-RU')}
                        </div>
                      </div>
                    </Link>
                  </div>

                  <div className="border-t" />

                  <div className="relative max-h-36 overflow-hidden">
                    <MarkdownContent content={post.content} />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-card to-transparent" />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-4 text-xs">
                      <button
                        type="button"
                        disabled={likePostMutation.isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          likePostMutation.mutate(post.id);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:bg-accent ${
                          post.isLiked
                            ? 'font-semibold text-primary'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Heart className="h-4 w-4" />
                        {post.likesCount}
                      </button>
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <MessageSquare className="h-4 w-4" />
                        {post.commentsCount}
                      </span>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(postUrl);
                      }}
                    >
                      Подробнее
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}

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
