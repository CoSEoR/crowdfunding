import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Bell,
  BellOff,
  Calendar,
  ExternalLink,
  Heart,
  MessageSquare,
  MoreVertical,
  Pin,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToggleUserFollow } from '@/hooks/useSocial';
import type { ProjectSummary } from '@/hooks/useProjects';
import { apiFetch } from '@/lib/api';
import { getThumbUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AchievementGridCard, AchievementPill } from '@/components/AchievementUI';
import { ReportButton } from '@/components/ReportButton';
import { ImageLightbox } from '@/components/ImageLightbox';
import { ProjectCard } from '@/components/ProjectCard';
import { MarkdownContent } from '@/components/MarkdownContent';
import { useDialog } from '@/components/ui/dialog-provider';

interface ProfileAchievement {
  id: string;
  title: string;
  description: string;
  iconName: string;
  colorKey: string;
  tier: number;
  awardedAt?: string;
}

interface ProfileBlogPost {
  id: string;
  title: string;
  slug: string;
  content: string;
  isPinned: boolean;
  likesCount: number;
  commentsCount: number;
  isLiked?: boolean;
  createdAt: string;
  project: { id: string; title: string; slug: string };
}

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
    projects: ProjectSummary[];
    blogPosts: ProfileBlogPost[];
    achievements: ProfileAchievement[];
    showcase: ProfileAchievement[];
    achievementsHidden: boolean;
    supportedProjectsPublic: boolean;
    supportedProjects: ProjectSummary[];
    isFollowing: boolean;
  };
}

type ProfileTab = 'projects' | 'supported' | 'blog' | 'achievements';

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const dialog = useDialog();

  const [tab, setTab] = useState<ProfileTab>(
    location.pathname.endsWith('/blog') ? 'blog' : 'projects',
  );
  const [avatarLightboxOpen, setAvatarLightboxOpen] = useState(false);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['profile', username],
    queryFn: () => apiFetch<PublicProfileResponse>(`/api/users/${username}`),
    enabled: Boolean(username),
  });

  const followMutation = useToggleUserFollow(
    data?.profile.id ?? '',
    username ?? '',
  );

  const likePostMutation = useMutation({
    mutationFn: (postId: string) =>
      apiFetch(`/api/blog/${postId}/like`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', username] });
    },
  });

  const pinPostMutation = useMutation({
    mutationFn: (postId: string) =>
      apiFetch(`/api/blog/${postId}/pin`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', username] });
    },
  });

  const deletePostMutation = useMutation({
    mutationFn: (postId: string) =>
      apiFetch(`/api/blog/${postId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', username] });
    },
  });

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка профиля...</div>;
  }

  if (error || !data) {
    return <div className="py-12 text-center text-destructive">Пользователь не найден</div>;
  }

  const { profile } = data;
  const authorName = profile.displayName || profile.username;
  const isOwnProfile = Boolean(user) && user!.id === profile.id && !user!.isBanned;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div
              onClick={() => {
                if (profile.avatarPath) setAvatarLightboxOpen(true);
              }}
              className={`flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted ${
                profile.avatarPath ? 'cursor-zoom-in hover:opacity-90' : ''
              }`}
              title={profile.avatarPath ? 'Нажмите, чтобы открыть аватар' : undefined}
            >
              {profile.avatarPath ? (
                <img
                  src={getThumbUrl(profile.avatarPath)}
                  alt={authorName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-8 w-8 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold">{authorName}</h1>
                <span className="text-sm text-muted-foreground">@{profile.username}</span>
                {profile.isBanned && <Badge variant="destructive">Заблокирован</Badge>}
                {!profile.achievementsHidden &&
                  profile.showcase.map((ach) => (
                    <AchievementPill
                      key={ach.id}
                      title={ach.title}
                      description={ach.description}
                      iconName={ach.iconName}
                      colorKey={ach.colorKey}
                      tier={ach.tier}
                    />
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
                      className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs"
                    >
                      <span className="text-muted-foreground">{link.title}</span>
                      {link.url.startsWith('http') ? (
                        <ExternalLink className="h-3 w-3" />
                      ) : (
                        <span>: {link.url}</span>
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {user && user.id !== profile.id && (
            <div className="flex shrink-0 flex-col items-end gap-2">
              <Button
                variant={profile.isFollowing ? 'default' : 'outline'}
                size="sm"
                className="gap-1.5"
                disabled={followMutation.isPending}
                onClick={() => followMutation.mutate()}
              >
                {profile.isFollowing ? (
                  <>
                    <BellOff className="h-4 w-4" /> Вы подписаны
                  </>
                ) : (
                  <>
                    <Bell className="h-4 w-4" /> Подписаться
                  </>
                )}
              </Button>
              <ReportButton targetType="user" targetId={profile.id} />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex w-full gap-2 overflow-x-auto border-b pb-2 whitespace-nowrap">
        <Button
          size="sm"
          variant={tab === 'projects' ? 'default' : 'ghost'}
          onClick={() => setTab('projects')}
          className="shrink-0"
        >
          Проекты ({profile.projects.length})
        </Button>
        {profile.supportedProjectsPublic && (
          <Button
            size="sm"
            variant={tab === 'supported' ? 'default' : 'ghost'}
            onClick={() => setTab('supported')}
            className="shrink-0"
          >
            Поддержанные проекты ({profile.supportedProjects.length})
          </Button>
        )}
        <Button
          size="sm"
          variant={tab === 'blog' ? 'default' : 'ghost'}
          onClick={() => setTab('blog')}
          className="shrink-0"
        >
          Блог ({profile.blogPosts.length})
        </Button>
        {!profile.achievementsHidden && (
          <Button
            size="sm"
            variant={tab === 'achievements' ? 'default' : 'ghost'}
            onClick={() => setTab('achievements')}
            className="shrink-0"
          >
            Достижения ({profile.achievements.length})
          </Button>
        )}
      </div>

      {tab === 'projects' && (
        profile.projects.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Проектов пока нет.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profile.projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        )
      )}

      {tab === 'supported' && profile.supportedProjectsPublic && (
        profile.supportedProjects.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Поддержанных проектов пока нет.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profile.supportedProjects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        )
      )}

      {tab === 'blog' && (
        <div className="space-y-4">
          {profile.blogPosts.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Публикаций пока нет.
              </CardContent>
            </Card>
          ) : (
            profile.blogPosts.map((post) => {
              const postUrl = `/projects/${post.project.slug}/blog/${post.slug}`;
              const menuOpen = openMenuPostId === post.id;
              return (
                <Card
                  key={post.id}
                  onClick={() => navigate(postUrl)}
                  className="cursor-pointer transition-shadow hover:shadow-md"
                >
                  <CardContent className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-2">
                        {post.isPinned && <Badge>Закреплено</Badge>}
                        <div>
                          <h3 className="text-lg font-semibold leading-snug">{post.title}</h3>
                          <p className="mt-0.5 text-sm text-muted-foreground">
                            {post.project.title}
                          </p>
                        </div>

                        <Link
                          to={`/users/${profile.username}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-2.5 rounded-md py-1 pr-2 transition-colors hover:bg-accent/60"
                        >
                          {profile.avatarPath ? (
                            <img
                              src={getThumbUrl(profile.avatarPath)}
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

                      {isOwnProfile && (
                        <div
                          className="relative shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => setOpenMenuPostId(menuOpen ? null : post.id)}
                            aria-label="Меню публикации"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                          {menuOpen && (
                            <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border bg-card p-1 shadow-lg">
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-accent"
                                onClick={() => {
                                  setOpenMenuPostId(null);
                                  pinPostMutation.mutate(post.id);
                                }}
                              >
                                <Pin className="h-3.5 w-3.5" />
                                {post.isPinned ? 'Открепить' : 'Закрепить'}
                              </button>
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-destructive hover:bg-destructive/10"
                                onClick={async () => {
                                  setOpenMenuPostId(null);
                                  if (await dialog.confirm(`Удалить публикацию «${post.title}»?`, { destructive: true, confirmText: 'Удалить' })) {
                                    deletePostMutation.mutate(post.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Удалить публикацию
                              </button>
                            </div>
                          )}
                        </div>
                      )}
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
                          disabled={!user || likePostMutation.isPending}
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
            })
          )}
        </div>
      )}

      {tab === 'achievements' && !profile.achievementsHidden && (
        <Card>
          <CardContent className="p-6">
            {profile.achievements.length === 0 ? (
              <p className="text-sm text-muted-foreground">У пользователя пока нет достижений.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {profile.achievements.map((ach) => (
                  <AchievementGridCard
                    key={ach.id}
                    title={ach.title}
                    description={ach.description}
                    iconName={ach.iconName}
                    colorKey={ach.colorKey}
                    tier={ach.tier}
                    awarded
                    progressPercent={100}
                    showProgress
                    isCabinet={false}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {profile.avatarPath && (
        <ImageLightbox
          images={[profile.avatarPath]}
          currentIndex={avatarLightboxOpen ? 0 : null}
          onClose={() => setAvatarLightboxOpen(false)}
        />
      )}
    </div>
  );
}
