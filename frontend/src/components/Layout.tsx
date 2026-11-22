import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Compass, LogOut, PlusCircle, Rss, ShieldAlert, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/hooks/useNotificationsAndAchievements';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);

  const notifQuery = useNotifications(Boolean(user));
  const markReadMutation = useMarkNotificationRead();
  const markAllMutation = useMarkAllNotificationsRead();

  const isStaff = user?.roles.some((r) => r === 'moderator' || r === 'admin');
  const unreadCount = notifQuery.data?.unreadCount ?? 0;
  const moderationTargetsCount = notifQuery.data?.moderationTargetsCount ?? 0;

  const handleLogout = async () => {
    await logout.mutateAsync();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="text-lg font-bold tracking-tight">
              CrowdDemo
            </Link>
            <nav className="hidden items-center gap-4 text-sm sm:flex">
              <Link
                to="/projects"
                className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <Compass className="h-4 w-4" />
                Каталог
              </Link>
              {user && (
                <Link
                  to="/feed"
                  className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <Rss className="h-4 w-4" />
                  Лента
                </Link>
              )}
              {user && !user.isBanned && (
                <Link
                  to="/projects/new"
                  className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <PlusCircle className="h-4 w-4" />
                  Создать проект
                </Link>
              )}
              {isStaff && (
                <Link
                  to="/moderation"
                  className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <ShieldAlert className="h-4 w-4" />
                  Модерация
                  {moderationTargetsCount > 0 && (
                    <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                      {moderationTargetsCount}
                    </Badge>
                  )}
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <div className="relative">
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Уведомления"
                    onClick={() => setNotifOpen((v) => !v)}
                    className="relative"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </Button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-xl border bg-card p-3 shadow-lg z-50">
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="text-sm font-semibold">Уведомления</span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllMutation.mutate()}
                            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                          >
                            <CheckCheck className="h-3.5 w-3.5" /> Прочитать все
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 space-y-2 overflow-y-auto py-2">
                        {!notifQuery.data?.notifications.length ? (
                          <p className="py-4 text-center text-xs text-muted-foreground">
                            Уведомлений нет
                          </p>
                        ) : (
                          notifQuery.data.notifications.slice(0, 8).map((n) => (
                            <div
                              key={n.id}
                              onClick={() => {
                                if (!n.isRead) markReadMutation.mutate(n.id);
                              }}
                              className={`cursor-pointer rounded-lg border p-2 text-xs transition-colors ${
                                n.isRead ? 'bg-background text-muted-foreground' : 'bg-accent/50 font-medium'
                              }`}
                            >
                              <p>{n.message}</p>
                              <p className="mt-1 text-[10px] text-muted-foreground">
                                {new Date(n.createdAt).toLocaleString('ru-RU')}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="border-t pt-2 text-center">
                        <Link
                          to="/cabinet?tab=notifications"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Все уведомления
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <Link to="/cabinet">
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <User className="h-4 w-4" />
                    <span className="max-w-[140px] truncate">
                      {user.displayName || user.username}
                    </span>
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  disabled={logout.isPending}
                  title="Выйти"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Войти
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Регистрация</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {user?.isBanned && (
        <div className="border-b bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
          Ваш аккаунт заблокирован. Вы можете просматривать платформу, читать уведомления и
          поддерживать проекты, но создание проектов, публикаций, комментариев и жалоб недоступно.
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        Демонстрационная краудфандинговая платформа · Реальные платежи не выполняются
      </footer>
    </div>
  );
}
