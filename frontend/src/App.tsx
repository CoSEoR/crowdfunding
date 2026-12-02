import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider, useRouteError } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { DialogProvider } from '@/components/ui/dialog-provider';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { CabinetPage } from '@/pages/CabinetPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { CatalogPage } from '@/pages/CatalogPage';
import { ProjectFormPage } from '@/pages/ProjectFormPage';
import { ProjectDetailPage } from '@/pages/ProjectDetailPage';
import { ProjectBlogPage } from '@/pages/ProjectBlogPage';
import { BlogPostPage } from '@/pages/BlogPostPage';
import { FeedPage } from '@/pages/FeedPage';
import { ModerationPage } from '@/pages/ModerationPage';

const queryClient = new QueryClient();

function RootErrorBoundary() {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : 'Неизвестная ошибка интерфейса';
  return (
    <div className="mx-auto my-12 max-w-lg rounded-xl border border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
      <h2 className="text-lg font-semibold text-destructive">Произошла ошибка при отображении страницы</h2>
      <p className="text-sm text-muted-foreground">{message}</p>
      <div className="flex justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
        >
          Назад
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
        >
          Обновить
        </button>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <RootErrorBoundary />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/cabinet', element: <CabinetPage /> },
      { path: '/users/:username', element: <ProfilePage /> },
      { path: '/users/:username/blog', element: <ProfilePage /> },
      { path: '/projects', element: <CatalogPage /> },
      { path: '/projects/new', element: <ProjectFormPage mode="create" /> },
      { path: '/projects/:slug', element: <ProjectDetailPage /> },
      { path: '/projects/:slug/edit', element: <ProjectFormPage mode="edit" /> },
      { path: '/projects/:slug/blog', element: <ProjectBlogPage /> },
      { path: '/projects/:slug/blog/:postSlug', element: <BlogPostPage /> },
      { path: '/feed', element: <FeedPage /> },
      { path: '/moderation', element: <ModerationPage /> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DialogProvider>
        <RouterProvider router={router} />
      </DialogProvider>
    </QueryClientProvider>
  );
}

export default App;
