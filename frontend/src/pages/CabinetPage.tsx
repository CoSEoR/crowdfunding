import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, Pencil, Plus, Trash2, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  MAX_UPLOAD_SIZE_BYTES,
  MAX_UPLOAD_SIZE_MESSAGE,
  type ProjectSummary,
  uploadImageFile,
  useDeleteDraft,
} from '@/hooks/useProjects';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useMyAchievements,
  useNotifications,
  useUpdateShowcase,
} from '@/hooks/useNotificationsAndAchievements';
import { AchievementGridCard, AchievementPill } from '@/components/AchievementUI';
import { AvatarCropModal } from '@/components/AvatarCropModal';
import { ProjectCard } from '@/components/ProjectCard';
import { FieldLabelWithCounter } from '@/components/ui/char-counter';
import { Switch } from '@/components/ui/switch';
import { ApiError, apiFetch } from '@/lib/api';
import { getThumbUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useDialog } from '@/components/ui/dialog-provider';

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
    project: ProjectSummary;
  }>;
  rewardOrders: Array<{
    id: string;
    quantity: number;
    totalAmount: string;
    status: string;
    createdAt: string;
    rewardItem: { id: string; title: string };
    project: ProjectSummary;
  }>;
  followedProjects: ProjectSummary[];
  followingAuthors: Array<{
    id: string;
    username: string;
    displayName: string | null;
    avatarPath: string | null;
    bio: string | null;
    showcase: Array<{
      id: string;
      title: string;
      description: string;
      iconName: string;
      colorKey: string;
      tier: number;
    }>;
  }>;
  bookmarks: ProjectSummary[];
}

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'profile', label: 'Мой профиль' },
  { key: 'my-projects', label: 'Мои проекты' },
  { key: 'supported', label: 'История операций' },
  { key: 'followed', label: 'Подписки на проекты' },
  { key: 'following', label: 'Подписки на авторов' },
  { key: 'bookmarks', label: 'Закладки' },
  { key: 'achievements', label: 'Достижения' },
  { key: 'notifications', label: 'Уведомления' },
];

export function CabinetPage() {
  const { user, logout, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const dialog = useDialog();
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
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [bio, setBio] = useState('');
  const [socialLinks, setSocialLinks] = useState<Array<{ title: string; url: string }>>([]);
  const [supportedProjectsPublic, setSupportedProjectsPublic] = useState(true);
  const [achievementsHidden, setAchievementsHidden] = useState(false);
  const [allNotificationsDisabled, setAllNotificationsDisabled] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [initialSnapshot, setInitialSnapshot] = useState('');

  useEffect(() => {
    if (cabinetQuery.data) {
      const p = cabinetQuery.data.profile;
      const dn = p.displayName ?? '';
      const av = p.avatarPath ?? null;
      const b = p.bio ?? '';
      const links = p.socialLinks.map((l) => ({ title: l.title, url: l.url }));
      const spp = p.settings?.supportedProjectsPublic ?? true;
      const ah = p.settings?.achievementsHidden ?? false;
      const and = p.settings?.allProjectCommentNotificationsDisabled ?? false;

      setDisplayName(dn);
      setAvatarPath(av);
      setBio(b);
      setSocialLinks(links);
      setSupportedProjectsPublic(spp);
      setAchievementsHidden(ah);
      setAllNotificationsDisabled(and);

      setInitialSnapshot(
        JSON.stringify({
          displayName: dn,
          avatarPath: av,
          bio: b,
          socialLinks: links,
          supportedProjectsPublic: spp,
          achievementsHidden: ah,
          allNotificationsDisabled: and,
        }),
      );
    }
  }, [cabinetQuery.data]);

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        displayName,
        avatarPath,
        bio,
        socialLinks,
        supportedProjectsPublic,
        achievementsHidden,
        allNotificationsDisabled,
      }),
    [
      displayName,
      avatarPath,
      bio,
      socialLinks,
      supportedProjectsPublic,
      achievementsHidden,
      allNotificationsDisabled,
    ],
  );

  const isProfileDirty = Boolean(initialSnapshot) && currentSnapshot !== initialSnapshot;
  const isProfileDirtyRef = useRef(false);
  isProfileDirtyRef.current = isProfileDirty;

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isProfileDirtyRef.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state === 'blocked') {
      const confirmed = window.confirm(
        'У вас есть несохранённые изменения. Покинуть страницу?',
      );
      if (confirmed) {
        blocker.proceed();
      } else {
        blocker.reset();
      }
    }
  }, [blocker]);

  useEffect(() => {
    if (!isProfileDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isProfileDirty]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (displayName.trim().length > 50) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Отображаемое имя не должно превышать 50 символов');
      }
      return apiFetch('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: displayName.trim() || null,
          avatarPath,
          bio: bio.trim() || null,
          socialLinks: socialLinks.filter((l) => l.title.trim() && l.url.trim()),
          settings: {
            supportedProjectsPublic,
            achievementsHidden,
            allProjectCommentNotificationsDisabled: allNotificationsDisabled,
          },
        }),
      });
    },
    onSuccess: () => {
      setProfileErr(null);
      setSavedMsg('Изменения сохранены');
      setInitialSnapshot(currentSnapshot);
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      setTimeout(() => setSavedMsg(null), 5000);
    },
    onError: (err) => {
      setSavedMsg(null);
      setProfileErr(err instanceof ApiError ? err.message : 'Не удалось сохранить профиль');
    },
  });

  const uniqueSupportedProjects = useMemo(() => {
    if (!cabinetQuery.data) return [];
    const map = new Map<string, ProjectSummary>();
    for (const pl of cabinetQuery.data.pledges) {
      if (!map.has(pl.project.id)) map.set(pl.project.id, pl.project);
    }
    for (const ro of cabinetQuery.data.rewardOrders) {
      if (!map.has(ro.project.id)) map.set(ro.project.id, ro.project);
    }
    return Array.from(map.values());
  }, [cabinetQuery.data]);

  const operationsHistory = useMemo(() => {
    if (!cabinetQuery.data) return [];
    const pledgeItems = cabinetQuery.data.pledges.map((pl) => ({
      kind: 'pledge' as const,
      id: `pledge-${pl.id}`,
      createdAt: pl.createdAt,
      status: pl.status,
      project: pl.project,
      amount: pl.amount,
    }));
    const rewardItems = cabinetQuery.data.rewardOrders.map((ro) => ({
      kind: 'reward' as const,
      id: `reward-${ro.id}`,
      createdAt: ro.createdAt,
      status: ro.status,
      project: ro.project,
      quantity: ro.quantity,
      totalAmount: ro.totalAmount,
      rewardTitle: ro.rewardItem.title,
    }));
    return [...pledgeItems, ...rewardItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [cabinetQuery.data]);

  const formatOperationStatus = (status: string) => {
    switch (status) {
      case 'pending':
        return 'В обработке';
      case 'confirmed':
        return 'Подтверждён';
      case 'refunded':
        return 'Возвращён';
      default:
        return status;
    }
  };

  if (authLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const staffRoles = user.roles.filter((r) => r === 'moderator' || r === 'admin');

  const selectTab = (key: TabKey) => {
    setActiveTab(key);
    setSearchParams({ tab: key });
  };

  const handleLogout = async () => {
    if (!(await dialog.confirm('Вы уверены, что хотите выйти из аккаунта?'))) return;
    await logout.mutateAsync();
    navigate('/');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Личный кабинет</h1>
            {staffRoles.map((r) => (
              <Badge key={r} variant="secondary">
                {r === 'admin' ? 'Администратор' : 'Модератор'}
              </Badge>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            @{user.username} ·{' '}
            <Link to={`/users/${user.username}`} className="underline hover:text-foreground">
              Посмотреть публичный профиль
            </Link>
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleLogout}
          disabled={logout.isPending}
          className="gap-1.5 bg-card"
        >
          <LogOut className="h-4 w-4" />
          Выйти из аккаунта
        </Button>
      </div>

      {/* Narrow screens: horizontal tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3 md:hidden">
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

      <div className="md:grid md:grid-cols-[230px_1fr] md:items-start md:gap-6">
        {/* Wide screens: vertical left navigation */}
        <aside className="hidden md:sticky md:top-20 md:flex md:flex-col md:gap-1 rounded-xl border bg-card p-2">
          {TABS.map((tab) => (
            <Button
              key={tab.key}
              variant={activeTab === tab.key ? 'default' : 'ghost'}
              size="sm"
              onClick={() => selectTab(tab.key)}
              className="justify-start"
            >
              {tab.label}
            </Button>
          ))}
        </aside>

        <div className="min-w-0">
          {cabinetQuery.isLoading ? (
            <div className="py-8 text-center text-muted-foreground">Загрузка данных кабинета...</div>
          ) : (
            <>
              {activeTab === 'profile' && (
                <Card>
                  <CardHeader>
                    <CardTitle>Настройки профиля и приватности</CardTitle>
                    <CardDescription>
                      Управляйте своими публичными данными
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <label
                        className="group relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border bg-muted"
                        title="Нажмите, чтобы загрузить аватар"
                      >
                        {avatarPath ? (
                          <img
                            src={getThumbUrl(avatarPath)}
                            alt="Аватар"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <User className="h-9 w-9 text-muted-foreground" />
                        )}
                        <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
                          <Pencil className="h-5 w-5" />
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            setAvatarError(null);
                            if (!f) return;
                            if (f.size > MAX_UPLOAD_SIZE_BYTES) {
                              setAvatarError(MAX_UPLOAD_SIZE_MESSAGE);
                              return;
                            }
                            setCropFile(f);
                          }}
                        />
                      </label>

                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="space-y-1.5">
                          <FieldLabelWithCounter
                            label="Отображаемое имя"
                            htmlFor="cabinet-display-name"
                            currentLength={displayName.length}
                            maxLength={50}
                          />
                          <Input
                            id="cabinet-display-name"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Например, Анна Смирнова"
                          />
                        </div>

                        {avatarPath && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              if (await dialog.confirm('Удалить аватар?', { destructive: true, confirmText: 'Удалить' })) {
                                setAvatarPath(null);
                              }
                            }}
                          >
                            Удалить аватар
                          </Button>
                        )}

                        <div className="text-sm text-muted-foreground">
                          <span className="font-medium text-foreground">Email:</span> {user.email}
                        </div>
                      </div>
                    </div>

                    {cropFile && (
                      <AvatarCropModal
                        file={cropFile}
                        onCancel={() => setCropFile(null)}
                        onSave={async (croppedFile) => {
                          try {
                            const res = await uploadImageFile(croppedFile, 'avatar');
                            setAvatarPath(res.file.filePath);
                            setCropFile(null);
                            await apiFetch('/api/users/me', {
                              method: 'PATCH',
                              body: JSON.stringify({ avatarPath: res.file.filePath }),
                            });
                            queryClient.invalidateQueries({ queryKey: ['cabinet'] });
                            queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
                          } catch (err) {
                            setCropFile(null);
                            setAvatarError(
                              err instanceof ApiError ? err.message : 'Не удалось загрузить аватар',
                            );
                          }
                        }}
                      />
                    )}

                    {avatarError && (
                      <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                        {avatarError}
                      </div>
                    )}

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

                    <div className="space-y-3 border-t pt-4">
                      <h3 className="text-sm font-semibold">Прочие настройки</h3>

                      <div className="flex items-center justify-between gap-4">
                        <label htmlFor="switch-supported-public" className="text-sm">
                          Показывать поддержанные мной проекты в публичном профиле
                        </label>
                        <Switch
                          id="switch-supported-public"
                          checked={supportedProjectsPublic}
                          onCheckedChange={setSupportedProjectsPublic}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <label htmlFor="switch-achievements-hidden" className="text-sm">
                          Скрыть мои достижения в публичном профиле
                        </label>
                        <Switch
                          id="switch-achievements-hidden"
                          checked={achievementsHidden}
                          onCheckedChange={setAchievementsHidden}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <label htmlFor="switch-comment-notifs" className="text-sm">
                          Уведомлять о комментариях под моими проектами
                        </label>
                        <Switch
                          id="switch-comment-notifs"
                          checked={!allNotificationsDisabled}
                          onCheckedChange={(enabled) => setAllNotificationsDisabled(!enabled)}
                        />
                      </div>
                    </div>

                    {profileErr && (
                      <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                        {profileErr}
                      </div>
                    )}

                    <div className="hidden items-center gap-3 sm:flex">
                      <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                        {saveMutation.isPending ? 'Сохранение...' : 'Сохранить изменения'}
                      </Button>
                      {savedMsg && <span className="text-sm text-green-600">{savedMsg}</span>}
                    </div>

                    {savedMsg && (
                      <div className="text-sm text-green-600 sm:hidden">{savedMsg}</div>
                    )}

                    {isProfileDirty && (
                      <div className="fixed inset-x-4 bottom-16 z-30 sm:hidden">
                        <Button
                          className="w-full shadow-lg"
                          onClick={() => saveMutation.mutate()}
                          disabled={saveMutation.isPending}
                        >
                          {saveMutation.isPending ? 'Сохранение...' : 'Сохранить изменения'}
                        </Button>
                      </div>
                    )}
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
                            <div
                              key={p.id}
                              onClick={() => navigate(`/projects/${p.slug}`)}
                              className="flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors hover:bg-accent/50"
                            >
                              <div className="min-w-0">
                                <div className="font-medium">{p.title}</div>
                                <p className="text-xs text-muted-foreground">
                                  Собрано {Math.round(Number(p.collectedAmount)).toLocaleString('ru-RU')} ₽ из{' '}
                                  {Math.round(Number(p.goalAmount)).toLocaleString('ru-RU')} ₽
                                </p>
                              </div>
                              <div className="flex shrink-0 gap-2">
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
                              className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50"
                            >
                              <Link
                                to={`/projects/new?draft=${d.id}`}
                                className="min-w-0 flex-1"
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
                                onClick={async () => {
                                  if (
                                    await dialog.confirm(
                                      `Удалить черновик «${d.title || 'без названия'}»?`,
                                      { destructive: true, confirmText: 'Удалить' },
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
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Поддержанные проекты</CardTitle>
                      <CardDescription>Проекты, которые вы поддержали</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {uniqueSupportedProjects.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Вы ещё не поддерживали проекты.</p>
                      ) : (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {uniqueSupportedProjects.map((p) => (
                            <ProjectCard key={p.id} project={p} />
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {operationsHistory.length > 0 ? (
                    <Card>
                      <CardHeader>
                        <CardTitle>История операций</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {operationsHistory.map((op) => (
                          <div key={op.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                            <div>
                              <Link
                                to={`/projects/${op.project.slug}`}
                                className="font-medium hover:underline"
                              >
                                {op.project.title}
                              </Link>
                              <p className="text-xs text-muted-foreground">
                                {op.kind === 'pledge' ? (
                                  <>
                                    Безвозмездная поддержка:{' '}
                                    {Math.round(Number(op.amount)).toLocaleString('ru-RU')} ₽
                                  </>
                                ) : (
                                  <>
                                    Награда «{op.rewardTitle}» × {op.quantity}:{' '}
                                    {Math.round(Number(op.totalAmount)).toLocaleString('ru-RU')} ₽
                                  </>
                                )}
                              </p>
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {new Date(op.createdAt).toLocaleString('ru-RU')}
                              </p>
                            </div>
                            <Badge variant="outline">{formatOperationStatus(op.status)}</Badge>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  ) : null}
                </div>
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
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {cabinetQuery.data?.followedProjects.map((p) => (
                          <ProjectCard key={p.id} project={p} />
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
                            className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50"
                          >
                            {a.avatarPath ? (
                              <img
                                src={getThumbUrl(a.avatarPath)}
                                alt=""
                                className="h-11 w-11 shrink-0 rounded-full object-cover"
                              />
                            ) : (
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted">
                                <User className="h-5 w-5 text-muted-foreground" />
                              </span>
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium">{a.displayName || a.username}</span>
                                <span className="text-xs text-muted-foreground">@{a.username}</span>
                              </div>
                              {a.showcase && a.showcase.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {a.showcase.map((ach) => (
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
                              )}
                            </div>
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
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {cabinetQuery.data?.bookmarks.map((p) => (
                          <ProjectCard key={p.id} project={p} />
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
                      Вы можете закрепить до 2 полученных достижений возле своего имени, которые будут видны другим.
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
                          className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-sm transition-colors hover:bg-accent/50 ${
                            n.isRead ? 'text-muted-foreground' : 'bg-accent/40 font-medium'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!n.isRead) markReadMutation.mutate(n.id);
                              if (n.link) navigate(n.link);
                            }}
                            className="flex-1 text-left"
                          >
                            <p>{n.message}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {new Date(n.createdAt).toLocaleString('ru-RU')}
                            </p>
                          </button>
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
      </div>
    </div>
  );
}
