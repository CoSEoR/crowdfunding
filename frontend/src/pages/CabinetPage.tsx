import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useDeleteDraft } from '@/hooks/useProjects';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useMyAchievements,
  useNotifications,
  useUpdateShowcase,
} from '@/hooks/useNotificationsAndAchievements';
import { AchievementGridCard } from '@/components/AchievementUI';
import { apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type TabKey =
  | 'profile'
  | 'my-projects'
  | 'supported'
  | 'followed'
  | 'following'
  | 'bookmarks'
  | 'achievements'
  | 'notifications';

interface CabinetData {
  profile: {
    id: string;
    email: string;
    username: string;
    displayName: string | null;
    avatarPath: string | null;
    bio: string | null;
    isBanned: boolean;
    createdAt: string;
    socialLinks: Array<{ id: string; title: string; url: string }>;
    settings: {
      supportedProjectsPublic: boolean;
      achievementsHidden: boolean;
      allProjectCommentNotificationsDisabled: boolean;
    } | null;
  };
  myProjects: Array<{
    id: string;
    title: string;
    slug: string;
    collectedAmount: string;
    goalAmount: string;
    fundingStatus: string;
    publicationStatus: string;
  }>;
  myDrafts: Array<{
    id: string;
    title: string | null;
    shortDescription: string | null;
    updatedAt: string;
  }>;
  pledges: Array<{
    id: string;
    amount: string;
    status: string;
    createdAt: string;
    project: { id: string; title: string; slug: string; fundingStatus: string };
  }>;
  rewardOrders: Array<{
    id: string;
    quantity: number;
    totalAmount: string;
    status: string;
    rewardItem: { id: string; title: string };
    project: { id: string; title: string; slug: string };
  }>;
  followedProjects: Array<{
    id: string;
    title: string;
    slug: string;
    shortDescription: string;
    collectedAmount: string;
    goalAmount: string;
  }>;
  followingAuthors: Array<{
    id: string;
    username: string;
    displayName: string | null;
    bio: string | null;
  }>;
  bookmarks: Array<{
    id: string;
    title: string;
    slug: string;
    shortDescription: string;
  }>;
}

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'profile', label: 'Мой профиль' },
  { key: 'my-projects', label: 'Мои проекты' },
  { key: 'supported', label: 'Поддержанные проекты' },
  { key: 'followed', label: 'Отслеживаемые проекты' },
  { key: 'following', label: 'Подписки на авторов' },
  { key: 'bookmarks', label: 'Закладки' },
  { key: 'achievements', label: 'Достижения' },
  { key: 'notifications', label: 'Уведомления' },
];

export function CabinetPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const initialTab = (searchParams.get('tab') as TabKey) || 'profile';
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);

  const deleteDraftMutation = useDeleteDraft();
  const achievementsQuery = useMyAchievements(Boolean(user) && activeTab === 'achievements');
  const updateShowcaseMutation = useUpdateShowcase();
  const notifQuery = useNotifications(Boolean(user));
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  useEffect(() => {
    const t = searchParams.get('tab') as TabKey | null;
    if (t && TABS.some((item) => item.key === t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const cabinetQuery = useQuery({
    queryKey: ['cabinet'],
    queryFn: () => apiFetch<CabinetData>('/api/users/me/cabinet'),
    enabled: Boolean(user),
  });

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [socialLinks, setSocialLinks] = useState<Array<{ title: string; url: string }>>([]);
  const [supportedProjectsPublic, setSupportedProjectsPublic] = useState(false);
  const [achievementsHidden, setAchievementsHidden] = useState(false);
  const [allNotificationsDisabled, setAllNotificationsDisabled] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cabinetQuery.data) {
      const p = cabinetQuery.data.profile;
      setDisplayName(p.displayName ?? '');
      setBio(p.bio ?? '');
      setSocialLinks(p.socialLinks.map((l) => ({ title: l.title, url: l.url })));
      setSupportedProjectsPublic(p.settings?.supportedProjectsPublic ?? false);
      setAchievementsHidden(p.settings?.achievementsHidden ?? false);
      setAllNotificationsDisabled(p.settings?.allProjectCommentNotificationsDisabled ?? false);
    }
  }, [cabinetQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: displayName.trim() || null,
          bio: bio.trim() || null,
          socialLinks: socialLinks.filter((l) => l.title.trim() && l.url.trim()),
          settings: {
            supportedProjectsPublic,
            achievementsHidden,
            allProjectCommentNotificationsDisabled: allNotificationsDisabled,
          },
        }),
      }),
    onSuccess: () => {
      setSavedMsg('Изменения сохранены');
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      setTimeout(() => setSavedMsg(null), 3000);
    },
  });

  if (authLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const selectTab = (key: TabKey) => {
    setActiveTab(key);
    setSearchParams({ tab: key });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Личный кабинет</h1>
          <p className="text-sm text-muted-foreground">
            @{user.username} ·{' '}
            <Link to={`/users/${user.username}`} className="underline hover:text-foreground">
              Открыть публичный профиль
            </Link>
          </p>
        </div>
        <div className="flex gap-2">
          {user.roles.map((r) => (
            <Badge key={r} variant="secondary">
              {r}
            </Badge>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        {TABS.map((tab) => (
          <Button
            key={tab.key}
            variant={activeTab === tab.key ? 'default' : 'ghost'}
            size="sm"
            onClick={() => selectTab(tab.key)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {cabinetQuery.isLoading ? (
        <div className="py-8 text-center text-muted-foreground">Загрузка данных кабинета...</div>
      ) : (
        <>
          {activeTab === 'profile' && (
            <Card>
              <CardHeader>
                <CardTitle>Настройки профиля и приватности</CardTitle>
                <CardDescription>
                  Управляйте отображаемым именем, описанием, контактами и приватностью
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Отображаемое имя</label>
                    <Input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Например, Анна Смирнова"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Email</label>
                    <Input value={user.email} disabled />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium">О себе (bio)</label>
                  <Textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Расскажите о себе и своих проектах..."
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Контакты и социальные сети</label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSocialLinks([...socialLinks, { title: '', url: '' }])}
                    >
                      <Plus className="h-4 w-4" /> Добавить
                    </Button>
                  </div>
                  {socialLinks.map((link, idx) => (
                    <div key={idx} className="flex gap-2">
                      <Input
                        placeholder="Название (Telegram, GitHub...)"
                        value={link.title}
                        onChange={(e) => {
                          const next = [...socialLinks];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setSocialLinks(next);
                        }}
                      />
                      <Input
                        placeholder="Ссылка или контакт"
                        value={link.url}
                        onChange={(e) => {
                          const next = [...socialLinks];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setSocialLinks(next);
                        }}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setSocialLinks(socialLinks.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t pt-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={supportedProjectsPublic}
                      onChange={(e) => setSupportedProjectsPublic(e.target.checked)}
                    />
                    Показывать список поддержанных проектов в публичном профиле
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={achievementsHidden}
                      onChange={(e) => setAchievementsHidden(e.target.checked)}
                    />
                    Скрыть все достижения в публичном профиле
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={allNotificationsDisabled}
                      onChange={(e) => setAllNotificationsDisabled(e.target.checked)}
                    />
                    Отключить уведомления о комментариях для всех моих проектов
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? 'Сохранение...' : 'Сохранить изменения'}
                  </Button>
                  {savedMsg && <span className="text-sm text-green-600">{savedMsg}</span>}
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'my-projects' && (
            <div className="space-y-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Мои проекты</CardTitle>
                    <CardDescription>Опубликованные вами проекты</CardDescription>
                  </div>
                  {!user.isBanned && (
                    <Link to="/projects/new">
                      <Button size="sm">Создать проект</Button>
                    </Link>
                  )}
                </CardHeader>
                <CardContent>
                  {cabinetQuery.data?.myProjects.length === 0 ? (
                    <p className="text-sm text-muted-foreground">У вас пока нет опубликованных проектов.</p>
                  ) : (
                    <div className="space-y-3">
                      {cabinetQuery.data?.myProjects.map((p) => (
                        <div key={p.id} className="flex items-center justify-between rounded-lg border p-3">
                          <div>
                            <Link to={`/projects/${p.slug}`} className="font-medium hover:underline">
                              {p.title}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              Собрано {p.collectedAmount} ₽ из {p.goalAmount} ₽
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Badge variant="outline">{p.fundingStatus}</Badge>
                            {p.publicationStatus === 'blocked' && (
                              <Badge variant="destructive">blocked</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Черновики</CardTitle>
                  <CardDescription>
                    Незавершённые проекты, доступные только вам
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {!cabinetQuery.data?.myDrafts?.length ? (
                    <p className="text-sm text-muted-foreground">Черновиков пока нет.</p>
                  ) : (
                    <div className="space-y-3">
                      {cabinetQuery.data.myDrafts.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <Link
                            to={`/projects/new?draft=${d.id}`}
                            className="flex-1 hover:underline"
                          >
                            <div className="font-medium">
                              {d.title || 'Черновик без названия'}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {d.shortDescription || 'Без краткого описания'} · Обновлён{' '}
                              {new Date(d.updatedAt).toLocaleString('ru-RU')}
                            </div>
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={deleteDraftMutation.isPending}
                            title="Удалить черновик"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Удалить черновик «${d.title || 'без названия'}»?`,
                                )
                              ) {
                                deleteDraftMutation.mutate(d.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'supported' && (
            <Card>
              <CardHeader>
                <CardTitle>Поддержанные проекты и заказы наград</CardTitle>
                <CardDescription>Приватный список ваших операций</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {cabinetQuery.data?.pledges.length === 0 &&
                cabinetQuery.data?.rewardOrders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Вы ещё не поддерживали проекты.</p>
                ) : (
                  <>
                    {cabinetQuery.data?.pledges.map((pl) => (
                      <div key={pl.id} className="flex items-center justify-between rounded-lg border p-3">
                        <div>
                          <Link
                            to={`/projects/${pl.project.slug}`}
                            className="font-medium hover:underline"
                          >
                            {pl.project.title}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            Безвозмездная поддержка: {pl.amount} ₽
                          </p>
                        </div>
                        <Badge variant="outline">{pl.status}</Badge>
                      </div>
                    ))}
                    {cabinetQuery.data?.rewardOrders.map((ro) => (
                      <div key={ro.id} className="flex items-center justify-between rounded-lg border p-3">
                        <div>
                          <Link
                            to={`/projects/${ro.project.slug}`}
                            className="font-medium hover:underline"
                          >
                            {ro.project.title}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            Награда «{ro.rewardItem.title}» × {ro.quantity}: {ro.totalAmount} ₽
                          </p>
                        </div>
                        <Badge variant="outline">{ro.status}</Badge>
                      </div>
                    ))}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'followed' && (
            <Card>
              <CardHeader>
                <CardTitle>Отслеживаемые проекты</CardTitle>
              </CardHeader>
              <CardContent>
                {cabinetQuery.data?.followedProjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Вы не подписаны ни на один проект.</p>
                ) : (
                  <div className="space-y-3">
                    {cabinetQuery.data?.followedProjects.map((p) => (
                      <Link
                        key={p.id}
                        to={`/projects/${p.slug}`}
                        className="block rounded-lg border p-3 hover:bg-accent/50"
                      >
                        <div className="font-medium">{p.title}</div>
                        <div className="text-xs text-muted-foreground">{p.shortDescription}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'following' && (
            <Card>
              <CardHeader>
                <CardTitle>Подписки на авторов</CardTitle>
              </CardHeader>
              <CardContent>
                {cabinetQuery.data?.followingAuthors.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Вы не подписаны ни на одного автора.</p>
                ) : (
                  <div className="space-y-3">
                    {cabinetQuery.data?.followingAuthors.map((a) => (
                      <Link
                        key={a.id}
                        to={`/users/${a.username}`}
                        className="block rounded-lg border p-3 hover:bg-accent/50"
                      >
                        <div className="font-medium">{a.displayName || a.username}</div>
                        <div className="text-xs text-muted-foreground">@{a.username}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'bookmarks' && (
            <Card>
              <CardHeader>
                <CardTitle>Закладки</CardTitle>
              </CardHeader>
              <CardContent>
                {cabinetQuery.data?.bookmarks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Список закладок пуст.</p>
                ) : (
                  <div className="space-y-3">
                    {cabinetQuery.data?.bookmarks.map((p) => (
                      <Link
                        key={p.id}
                        to={`/projects/${p.slug}`}
                        className="block rounded-lg border p-3 hover:bg-accent/50"
                      >
                        <div className="font-medium">{p.title}</div>
                        <div className="text-xs text-muted-foreground">{p.shortDescription}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'achievements' && (
            <Card>
              <CardHeader>
                <CardTitle>Достижения</CardTitle>
                <CardDescription>
                  Выберите до 2 полученных достижений для отображения возле имени в публичном профиле.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {achievementsQuery.isLoading ? (
                  <p className="text-sm text-muted-foreground">Загрузка достижений...</p>
                ) : (
                  (() => {
                    const list = achievementsQuery.data?.achievements ?? [];
                    const showcaseIds = list.filter((a) => a.inShowcase).map((a) => a.id);
                    return (
                      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                        {list.map((ach) => (
                          <AchievementGridCard
                            key={ach.id}
                            title={ach.title}
                            description={ach.description}
                            iconName={ach.iconName}
                            colorKey={ach.colorKey}
                            tier={ach.tier}
                            awarded={ach.awarded}
                            awardedAt={ach.awardedAt}
                            progressPercent={ach.progressPercent}
                            showProgress
                            isCabinet
                            inShowcase={ach.inShowcase}
                            canSelectShowcase={showcaseIds.length < 2}
                            onToggleShowcase={() => {
                              const nextIds = ach.inShowcase
                                ? showcaseIds.filter((id) => id !== ach.id)
                                : [...showcaseIds, ach.id].slice(0, 2);
                              updateShowcaseMutation.mutate(nextIds);
                            }}
                          />
                        ))}
                      </div>
                    );
                  })()
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Уведомления</CardTitle>
                  <CardDescription>
                    Непрочитанных: {notifQuery.data?.unreadCount ?? 0}
                  </CardDescription>
                </div>
                {(notifQuery.data?.unreadCount ?? 0) > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => markAllReadMutation.mutate()}
                    disabled={markAllReadMutation.isPending}
                  >
                    Отметить все прочитанными
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-2">
                {!notifQuery.data?.notifications.length ? (
                  <p className="text-sm text-muted-foreground">Уведомлений пока нет.</p>
                ) : (
                  notifQuery.data.notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-sm ${
                        n.isRead ? 'text-muted-foreground' : 'bg-accent/40 font-medium'
                      }`}
                    >
                      <div>
                        <p>{n.message}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {new Date(n.createdAt).toLocaleString('ru-RU')}
                        </p>
                      </div>
                      {!n.isRead && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => markReadMutation.mutate(n.id)}
                        >
                          Прочитано
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
