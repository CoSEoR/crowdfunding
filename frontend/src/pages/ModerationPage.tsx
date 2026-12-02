import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  useAdminUsers,
  useBanUser,
  useUnbanUser,
  useBlockProject,
  useHideComment,
  useModerationActions,
  useModerationQueue,
  useToggleModerator,
  useUpdateTargetReportStatus,
  useWarnUser,
} from '@/hooks/useModeration';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useDialog } from '@/components/ui/dialog-provider';

export function ModerationPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [tab, setTab] = useState<'queue' | 'actions' | 'users'>('queue');
  const [statusFilter, setStatusFilter] = useState<'active' | 'resolved' | 'all'>('active');
  const [userSearch, setUserSearch] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const isStaff = user?.roles.some((r) => r === 'moderator' || r === 'admin') ?? false;
  const isAdmin = user?.roles.includes('admin') ?? false;

  const queueQuery = useModerationQueue(statusFilter, isStaff && tab === 'queue');
  const actionsQuery = useModerationActions(isStaff && tab === 'actions');
  const usersQuery = useAdminUsers(userSearch, isStaff && tab === 'users');

  const updateStatusMutation = useUpdateTargetReportStatus();
  const blockProjectMutation = useBlockProject();
  const banUserMutation = useBanUser();
  const unbanUserMutation = useUnbanUser();
  const warnUserMutation = useWarnUser();
  const hideCommentMutation = useHideComment();
  const toggleModeratorMutation = useToggleModerator();
  const dialog = useDialog();

  if (authLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка...</div>;
  }

  if (!user || !isStaff) {
    return <Navigate to="/" replace />;
  }

  const promptReason = async (title: string): Promise<string | null> => {
    const r = await dialog.prompt(title, {
      title: 'Модерация',
      placeholder: 'Укажите причину...',
      minLength: 3,
      confirmText: 'Подтвердить',
    });
    if (!r || r.trim().length < 3) return null;
    return r.trim();
  };

  const runAction = async (fn: () => Promise<unknown>) => {
    setErrMsg(null);
    try {
      await fn();
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Ошибка выполнения действия');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-6 w-6" />
        <h1 className="text-2xl font-bold tracking-tight">Панель модерации</h1>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        <Button
          size="sm"
          variant={tab === 'queue' ? 'default' : 'ghost'}
          onClick={() => setTab('queue')}
        >
          Очередь жалоб
        </Button>
        <Button
          size="sm"
          variant={tab === 'actions' ? 'default' : 'ghost'}
          onClick={() => setTab('actions')}
        >
          Журнал действий
        </Button>
        <Button
          size="sm"
          variant={tab === 'users' ? 'default' : 'ghost'}
          onClick={() => setTab('users')}
        >
          Пользователи и роли
        </Button>
      </div>

      {errMsg && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{errMsg}</div>
      )}

      {tab === 'queue' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['active', 'resolved', 'all'] as const).map((f) => (
              <Button
                key={f}
                size="sm"
                variant={statusFilter === f ? 'default' : 'outline'}
                onClick={() => setStatusFilter(f)}
              >
                {f === 'active' ? 'Активные' : f === 'resolved' ? 'Рассмотренные' : 'Все'}
              </Button>
            ))}
          </div>

          {queueQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Загрузка очереди...</p>
          ) : !queueQuery.data?.items.length ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Жалоб в выбранной категории нет.
              </CardContent>
            </Card>
          ) : (
            queueQuery.data.items.map((item) => {
              const t = item.target as Record<string, any> | null;
              const isAcceptedOrRejected =
                item.statuses.length > 0 &&
                item.statuses.every((s) => s === 'accepted' || s === 'rejected');
              const isInReview =
                !isAcceptedOrRejected &&
                item.statuses.includes('in_review') &&
                !item.statuses.includes('new');
              return (
                <Card key={`${item.targetType}:${item.targetId}`}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">
                          {item.targetType === 'project'
                            ? 'Проект'
                            : item.targetType === 'user'
                              ? 'Пользователь'
                              : 'Комментарий'}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="border-destructive text-destructive"
                        >
                          Жалоб: {item.uniqueReportersCount}
                        </Badge>
                        {item.statuses.map((s) => (
                          <Badge key={s} variant="secondary">
                            {s}
                          </Badge>
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(item.latestCreatedAt).toLocaleString('ru-RU')}
                      </span>
                    </div>
                    <CardTitle className="text-base">
                      {item.targetType === 'project' && t && (
                        <Link to={`/projects/${t.slug}`} className="underline">
                          {t.title} ({t.publicationStatus})
                        </Link>
                      )}
                      {item.targetType === 'user' && t && (
                        <Link to={`/users/${t.username}`} className="underline">
                          {t.displayName || t.username} (@{t.username})
                          {t.isBanned ? ' · ЗАБЛОКИРОВАН' : ''}
                        </Link>
                      )}
                      {item.targetType === 'comment' && t && (
                        <span>
                          Комментарий от{' '}
                          <Link to={`/users/${t.author?.username}`} className="underline">
                            @{t.author?.username}
                          </Link>{' '}
                          в{' '}
                          <Link to={`/projects/${t.project?.slug}`} className="underline">
                            «{t.project?.title}»
                          </Link>
                          {t.isHidden ? ' · СКРЫТ' : ''}
                        </span>
                      )}
                    </CardTitle>
                    {item.targetType === 'comment' && t && (
                      <CardDescription className="rounded bg-muted p-2 text-foreground">
                        {t.content}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-muted-foreground">
                        Причины жалоб:
                      </div>
                      {item.reports.map((r) => (
                        <div key={r.id} className="rounded border p-2 text-xs">
                          <Link
                            to={`/users/${r.reporter.username}`}
                            className="font-medium underline"
                          >
                            @{r.reporter.username}
                          </Link>
                          : {r.reason}{' '}
                          <span className="text-muted-foreground">({r.status})</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isAcceptedOrRejected || isInReview || updateStatusMutation.isPending}
                        onClick={() =>
                          runAction(() =>
                            updateStatusMutation.mutateAsync({
                              targetType: item.targetType,
                              targetId: item.targetId,
                              status: 'in_review',
                            }),
                          )
                        }
                      >
                        Взять в работу
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isAcceptedOrRejected || updateStatusMutation.isPending}
                        onClick={() =>
                          runAction(() =>
                            updateStatusMutation.mutateAsync({
                              targetType: item.targetType,
                              targetId: item.targetId,
                              status: 'rejected',
                            }),
                          )
                        }
                      >
                        Отклонить жалобы
                      </Button>

                      {item.targetType === 'project' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-destructive text-destructive hover:bg-destructive/10"
                          onClick={async () => {
                            const reason = await promptReason('Причина блокировки проекта:');
                            if (reason) {
                              await runAction(() =>
                                blockProjectMutation.mutateAsync({ id: item.targetId, reason }),
                              );
                            }
                          }}
                        >
                          Заблокировать проект
                        </Button>
                      )}

                      {item.targetType === 'user' && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={async () => {
                              const reason = await promptReason('Причина предупреждения:');
                              if (reason) {
                                await runAction(() =>
                                  warnUserMutation.mutateAsync({ id: item.targetId, reason }),
                                );
                              }
                            }}
                          >
                            Предупредить
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-destructive text-destructive hover:bg-destructive/10"
                            onClick={async () => {
                              const reason = await promptReason('Причина блокировки пользователя:');
                              if (reason) {
                                await runAction(() =>
                                  banUserMutation.mutateAsync({ id: item.targetId, reason }),
                                );
                              }
                            }}
                          >
                            Заблокировать аккаунт
                          </Button>
                        </>
                      )}

                      {item.targetType === 'comment' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-destructive text-destructive hover:bg-destructive/10"
                          onClick={async () => {
                            const reason = await promptReason('Причина скрытия комментария:');
                            if (reason) {
                              await runAction(() =>
                                hideCommentMutation.mutateAsync({ id: item.targetId, reason }),
                              );
                            }
                          }}
                        >
                          Скрыть комментарий
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {tab === 'actions' && (
        <Card>
          <CardHeader>
            <CardTitle>Журнал действий модерации</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {actionsQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Загрузка журнала...</p>
            ) : !actionsQuery.data?.actions.length ? (
              <p className="text-sm text-muted-foreground">Действий пока не зафиксировано.</p>
            ) : (
              actionsQuery.data.actions.map((a) => (
                <div key={a.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{a.actionType}</Badge>
                      <Link
                        to={`/users/${a.moderator.username}`}
                        className="font-medium underline"
                      >
                        @{a.moderator.username}
                      </Link>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(a.createdAt).toLocaleString('ru-RU')}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Причина: {a.reason}</p>
                  {a.project && (
                    <p className="mt-1 text-xs">
                      Проект:{' '}
                      <Link to={`/projects/${a.project.slug}`} className="underline">
                        {a.project.title}
                      </Link>
                    </p>
                  )}
                  {a.targetUser && (
                    <p className="mt-1 text-xs">
                      Пользователь:{' '}
                      <Link to={`/users/${a.targetUser.username}`} className="underline">
                        @{a.targetUser.username}
                      </Link>
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'users' && (
        <Card>
          <CardHeader>
            <CardTitle>Пользователи и роли</CardTitle>
            <CardDescription>
              Поиск пользователей, выдача предупреждений, блокировка и управление ролью модератора
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Поиск по username, email или имени..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            <div className="space-y-2">
              {usersQuery.data?.users.map((u) => {
                const hasMod = u.roles.includes('moderator');
                const hasAdmin = u.roles.includes('admin');
                const isTargetStaff = hasMod || hasAdmin;
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 font-medium">
                        <Link to={`/users/${u.username}`} className="underline">
                          {u.displayName || u.username} (@{u.username})
                        </Link>
                        {u.isBanned && (
                          <Badge variant="outline" className="border-destructive text-destructive">
                            Заблокирован
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {u.email} · Роли: {u.roles.join(', ')}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isAdmin && !hasAdmin && (
                        <Button
                          size="sm"
                          variant={hasMod ? 'outline' : 'default'}
                          disabled={toggleModeratorMutation.isPending}
                          onClick={() =>
                            runAction(() =>
                              toggleModeratorMutation.mutateAsync({
                                id: u.id,
                                isModerator: !hasMod,
                              }),
                            )
                          }
                        >
                          {hasMod ? 'Снять модератора' : 'Назначить модератором'}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const reason = await promptReason('Причина предупреждения:');
                          if (reason) {
                            await runAction(() =>
                              warnUserMutation.mutateAsync({ id: u.id, reason }),
                            );
                          }
                        }}
                      >
                        Предупредить
                      </Button>
                      {u.isBanned && u.id !== user.id && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={unbanUserMutation.isPending}
                          onClick={async () => {
                            if (await dialog.confirm(`Разблокировать пользователя @${u.username}?`)) {
                              await runAction(() => unbanUserMutation.mutateAsync(u.id));
                            }
                          }}
                        >
                          Разблокировать
                        </Button>
                      )}
                      {!u.isBanned && !isTargetStaff && u.id !== user.id && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-destructive text-destructive hover:bg-destructive/10"
                          onClick={async () => {
                            const reason = await promptReason('Причина блокировки пользователя:');
                            if (reason) {
                              await runAction(() =>
                                banUserMutation.mutateAsync({ id: u.id, reason }),
                              );
                            }
                          }}
                        >
                          Заблокировать
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
