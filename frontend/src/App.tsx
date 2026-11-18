import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { CabinetPage } from '@/pages/CabinetPage';
import { ProfilePage } from '@/pages/ProfilePage';

const queryClient = new QueryClient();

function Placeholder({ title }: { title: string }) {
  return (
    <div className="rounded-xl border p-8 text-center text-muted-foreground">
      Раздел «{title}» будет реализован на следующих этапах.
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/cabinet" element={<CabinetPage />} />
            <Route path="/users/:username" element={<ProfilePage />} />
            <Route path="/projects" element={<Placeholder title="Каталог проектов" />} />
            <Route path="/projects/new" element={<Placeholder title="Создание проекта" />} />
            <Route path="/projects/:slug" element={<Placeholder title="Страница проекта" />} />
            <Route path="/moderation" element={<Placeholder title="Модерация" />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
