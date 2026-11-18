import { Link, Outlet, useNavigate } from 'react-router-dom';
import { Bell, Compass, LogOut, PlusCircle, ShieldAlert, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const isStaff = user?.roles.some((r) => r === 'moderator' || r === 'admin');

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
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link to="/cabinet?tab=notifications" title="Уведомления">
                  <Button variant="ghost" size="icon">
                    <Bell className="h-4 w-4" />
                  </Button>
                </Link>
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
