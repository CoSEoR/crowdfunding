import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Calendar, ExternalLink } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface PublicProfileResponse {
  profile: {
    id: string;
    username: string;
    displayName: string | null;
    avatarPath: string | null;
    bio: string | null;
    isBanned: boolean;
    createdAt: string;
    socialLinks: Array<{ id: string; title: string; url: string }>;
    projects: Array<{
      id: string;
      title: string;
      slug: string;
      shortDescription: string;
      collectedAmount: string;
      goalAmount: string;
      supportersCount: number;
      fundingStatus: string;
    }>;
    blogPosts: Array<{
      id: string;
      title: string;
      slug: string;
      createdAt: string;
      project: { id: string; title: string; slug: string };
    }>;
    achievements: Array<{ id: string; title: string; description: string }>;
    showcase: Array<{ id: string; title: string }>;
    achievementsHidden: boolean;
    supportedProjectsPublic: boolean;
    supportedProjects: Array<{
      id: string;
      title: string;
      slug: string;
      fundingStatus: string;
    }>;
    isFollowing: boolean;
  };
}

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['profile', username],
    queryFn: () => apiFetch<PublicProfileResponse>(`/api/users/${username}`),
    enabled: Boolean(username),
  });

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка профиля...</div>;
  }

  if (error || !data) {
    return <div className="py-12 text-center text-destructive">Пользователь не найден</div>;
  }

  const { profile } = data;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{profile.displayName || profile.username}</h1>
              <span className="text-sm text-muted-foreground">@{profile.username}</span>
              {profile.isBanned && <Badge variant="destructive">Заблокирован</Badge>}
              {profile.showcase.map((ach) => (
                <Badge key={ach.id} variant="secondary">
                  {ach.title}
                </Badge>
              ))}
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              На платформе с {new Date(profile.createdAt).toLocaleDateString('ru-RU')}
            </p>
            {profile.bio && <p className="max-w-2xl text-sm">{profile.bio}</p>}

            {profile.socialLinks.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {profile.socialLinks.map((link) => (
                  <a
                    key={link.id}
                    href={link.url.startsWith('http') ? link.url : undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs hover:bg-accent"
                  >
                    <span>{link.title}</span>
                    {link.url.startsWith('http') ? (
                      <ExternalLink className="h-3 w-3" />
                    ) : (
                      <span className="text-muted-foreground">: {link.url}</span>
                    )}
                  </a>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Опубликованные проекты ({profile.projects.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {profile.projects.length === 0 ? (
              <p className="text-sm text-muted-foreground">Проектов пока нет.</p>
            ) : (
              <div className="space-y-3">
                {profile.projects.map((p) => (
                  <Link
                    key={p.id}
                    to={`/projects/${p.slug}`}
                    className="block rounded-lg border p-3 hover:bg-accent/50"
                  >
                    <div className="font-medium">{p.title}</div>
                    <div className="text-xs text-muted-foreground">{p.shortDescription}</div>
                    <div className="mt-1 text-xs font-medium">
                      {p.collectedAmount} ₽ / {p.goalAmount} ₽ · {p.supportersCount} поддержавших
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Блог автора ({profile.blogPosts.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {profile.blogPosts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Публикаций пока нет.</p>
            ) : (
              <div className="space-y-3">
                {profile.blogPosts.map((post) => (
                  <Link
                    key={post.id}
                    to={`/projects/${post.project.slug}/blog/${post.slug}`}
                    className="block rounded-lg border p-3 hover:bg-accent/50"
                  >
                    <div className="font-medium">{post.title}</div>
                    <div className="text-xs text-muted-foreground">
                      Проект: {post.project.title} ·{' '}
                      {new Date(post.createdAt).toLocaleDateString('ru-RU')}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {profile.supportedProjectsPublic && (
        <Card>
          <CardHeader>
            <CardTitle>Поддержанные проекты</CardTitle>
          </CardHeader>
          <CardContent>
            {profile.supportedProjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">Список пуст.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {profile.supportedProjects.map((p) => (
                  <Link
                    key={p.id}
                    to={`/projects/${p.slug}`}
                    className="rounded-lg border p-3 hover:bg-accent/50"
                  >
                    <div className="font-medium">{p.title}</div>
                    <Badge variant="outline" className="mt-1">
                      {p.fundingStatus}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
