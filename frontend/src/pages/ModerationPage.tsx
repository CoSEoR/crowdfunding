import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  useAdminUsers,
  useBanUser,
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

export function ModerationPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [tab, setTab] = useState<'queue' | 'actions' | 'admin'>('queue');
  const [statusFilter, setStatusFilter] = useState<'active' | 'resolved' | 'all'>('active');
  const [userSearch, setUserSearch] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const isStaff = user?.roles.some((r) => r === 'moderator' || r === 'admin') ?? false;
  const isAdmin = user?.roles.includes('admin') ?? false;

  const queueQuery = useModerationQueue(statusFilter, isStaff && tab === 'queue');
  const actionsQuery = useModerationActions(isStaff && tab === 'actions');
  const adminUsersQuery = useAdminUsers(userSearch, isAdmin && tab === 'admin');

  const updateStatusMutation = useUpdateTargetReportStatus();
  const blockProjectMutation = useBlockProject();
  const banUserMutation = useBanUser();
  const warnUserMutation = useWarnUser();
  const hideCommentMutation = useHideComment();
  const toggleModeratorMutation = useToggleModerator();

  if (authLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка...</div>;
  }

  if (!user || !isStaff) {
    return <Navigate to="/" replace />;
  }

  const promptReason = (title: string): string | null => {
    const r = window.prompt(title);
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
        {isAdmin && (
          <Button
            size="sm"
            variant={tab === 'admin' ? 'default' : 'ghost'}
            onClick={() => setTab('admin')}
          >
            Управление ролями (Админ)
          </Button>
        )}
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
                variant={statusFilter === f ? 'secondary' : 'outline'}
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
              return (
                <Card key={`${item.targetType}:${item.targetId}`}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">
                          {item.targetType === 'project'
                            ? 'Проект'
                            : item.targetType === 'user'
                              ? 'Пользователь'
                              : 'Комментарий'}
                        </Badge>
                        <Badge variant="destructive">
                          Жалобщиков: {item.uniqueReportersCount}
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
                          {t.displayName || t.username} (@{t.username}){' '}
                          {t.isBanned ? '· ЗАБЛОКИРОВАН' : ''}
                        </Link>
                      )}
                      {item.targetType === 'comment' && t && (
                        <span>
                          Комментарий от @{t.author?.username} в «{t.project?.title}»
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
                          <span className="font-medium">@{r.reporter.username}:</span> {r.reason}{' '}
                          <span className="text-muted-foreground">({r.status})</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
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
                          variant="destructive"
                          onClick={() => {
                            const reason = promptReason('Причина блокировки проекта:');
                            if (reason) {
                              runAction(() =>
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
                            onClick={() => {
                              const reason = promptReason('Причина предупреждения:');
                              if (reason) {
                                runAction(() =>
                                  warnUserMutation.mutateAsync({ id: item.targetId, reason }),
                                );
                              }
                            }}
                          >
                            Предупредить
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              const reason = promptReason('Причина блокировки пользователя:');
                              if (reason) {
                                runAction(() =>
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
                          variant="destructive"
                          onClick={() => {
                            const reason = promptReason('Причина скрытия комментария:');
                            if (reason) {
                              runAction(() =>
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
                      <span className="font-medium">@{a.moderator.username}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(a.createdAt).toLocaleString('ru-RU')}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Причина: {a.reason}</p>
                  {a.project && (
                    <p className="mt-1 text-xs">Проект: {a.project.title}</p>
                  )}
                  {a.targetUser && (
                    <p className="mt-1 text-xs">Пользователь: @{a.targetUser.username}</p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'admin' && isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Управление пользователями и ролями</CardTitle>
            <CardDescription>Назначение и снятие роли модератора</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Поиск по username, email или имени..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            <div className="space-y-2">
              {adminUsersQuery.data?.users.map((u) => {
                const hasMod = u.roles.includes('moderator');
                const hasAdmin = u.roles.includes('admin');
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                  >
                    <div>
                      <div className="font-medium">
                        {u.displayName || u.username} (@{u.username})
                        {u.isBanned && (
                          <Badge variant="destructive" className="ml-2">
                            Заблокирован
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {u.email} · Роли: {u.roles.join(', ')}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!hasAdmin && (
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
                        onClick={() => {
                          const reason = promptReason('Причина предупреждения:');
                          if (reason) {
                            runAction(() =>
                              warnUserMutation.mutateAsync({ id: u.id, reason }),
                            );
                          }
                        }}
                      >
                        Предупредить
                      </Button>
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
