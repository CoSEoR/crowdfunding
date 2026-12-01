import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Compass, PlusCircle, Rss, ShieldAlert, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/hooks/useNotificationsAndAchievements';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getThumbUrl } from '@/lib/utils';

export function Layout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [notifOpen]);

  const notifQuery = useNotifications(Boolean(user));
  const markReadMutation = useMarkNotificationRead();
  const markAllMutation = useMarkAllNotificationsRead();

  const isStaff = user?.roles.some((r) => r === 'moderator' || r === 'admin');
  const unreadCount = notifQuery.data?.unreadCount ?? 0;
  const moderationTargetsCount = notifQuery.data?.moderationTargetsCount ?? 0;

  const mobileTabs = [
    { to: '/projects', label: 'Каталог', icon: Compass, active: location.pathname.startsWith('/projects') && location.pathname !== '/projects/new' },
    { to: user ? '/feed' : '/login', label: 'Лента', icon: Rss, active: location.pathname === '/feed' },
    {
      to: user ? (user.isBanned ? '/cabinet' : '/projects/new') : '/login',
      label: 'Создать',
      icon: PlusCircle,
      active: location.pathname === '/projects/new',
    },
    { to: user ? '/cabinet' : '/login', label: 'Кабинет', icon: User, active: location.pathname === '/cabinet' },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight hover:text-[#720026]">
              <img src="/SkyRocket_logo.svg" alt="SkyRocket" className="h-7 w-7" />
              <span>SkyRocket</span>
            </Link>
            <nav className="hidden items-center gap-4 text-sm sm:flex">
              <Link
                to="/projects"
                className="flex items-center gap-1.5 text-[#4f000b] hover:text-[#720026]"
              >
                <Compass className="h-4 w-4" />
                Каталог
              </Link>
              {user && (
                <Link
                  to="/feed"
                  className="flex items-center gap-1.5 text-[#4f000b] hover:text-[#720026]"
                >
                  <Rss className="h-4 w-4" />
                  Лента
                </Link>
              )}
              {user && !user.isBanned && (
                <Link
                  to="/projects/new"
                  className="flex items-center gap-1.5 text-[#4f000b] hover:text-[#720026]"
                >
                  <PlusCircle className="h-4 w-4" />
                  Создать проект
                </Link>
              )}
              {isStaff && (
                <Link
                  to="/moderation"
                  className="flex items-center gap-1.5 text-[#4f000b] hover:text-[#720026]"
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
                {isStaff && (
                  <Link to="/moderation" className="sm:hidden relative" title="Модерация">
                    <Button variant="ghost" size="icon">
                      <ShieldAlert className="h-4 w-4" />
                      {moderationTargetsCount > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                          {moderationTargetsCount}
                        </span>
                      )}
                    </Button>
                  </Link>
                )}

                <div ref={notifRef} className="relative">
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
                    <div className="fixed inset-x-3 top-16 z-50 rounded-xl border bg-card p-3 shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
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
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                if (!n.isRead) markReadMutation.mutate(n.id);
                                setNotifOpen(false);
                                if (n.link) {
                                  navigate(n.link);
                                }
                              }}
                              className={`block w-full cursor-pointer rounded-lg border p-2 text-left text-xs transition-colors hover:bg-accent/60 ${
                                n.isRead ? 'bg-background text-muted-foreground' : 'bg-accent/50 font-medium'
                              }`}
                            >
                              <p>{n.message}</p>
                              <p className="mt-1 text-[10px] text-muted-foreground">
                                {new Date(n.createdAt).toLocaleString('ru-RU')}
                              </p>
                            </button>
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

                <Link to="/cabinet" className="hidden sm:inline-flex">
                  <Button variant="outline" size="sm" className="gap-1.5 border-none shadow-none">
                    {user.avatarPath ? (
                      <img
                        src={getThumbUrl(user.avatarPath)}
                        alt=""
                        className="h-6 w-6 rounded-full object-cover"
                      />
                    ) : (
                      <User className="h-4 w-4" />
                    )}
                    <span className="max-w-[140px] truncate">
                      {user.displayName || user.username}
                    </span>
                  </Button>
                </Link>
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

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-20 sm:pb-6">
        <Outlet />
      </main>

      <footer className="hidden border-t py-6 text-center text-xs text-muted-foreground sm:block">
        Реальные платежи не выполняются
      </footer>

      <nav
        aria-label="Мобильная навигация"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-background/95 backdrop-blur sm:hidden"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.label}
              to={tab.to}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] transition-colors ${
                tab.active ? 'font-semibold text-primary' : 'text-muted-foreground'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
