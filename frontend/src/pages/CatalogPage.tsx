import { useState } from 'react';
import { Search } from 'lucide-react';
import { useCatalogProjects } from '@/hooks/useProjects';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ProjectCard } from '@/components/ProjectCard';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Активный сбор' },
  { value: 'overfunded', label: 'Сбор сверх цели' },
  { value: 'completed', label: 'Завершённые' },
];

const PROGRESS_OPTIONS = [
  { value: 'lt25', label: '< 25%' },
  { value: '25_50', label: '25–50%' },
  { value: '50_75', label: '50–75%' },
  { value: '75_100', label: '75–100%' },
  { value: 'gt100', label: '> 100%' },
];

const SORT_OPTIONS = [
  { value: 'relevant', label: 'Релевантные' },
  { value: 'newest', label: 'Сначала новые' },
  { value: 'oldest', label: 'Сначала старые' },
  { value: 'popular', label: 'Популярные' },
  { value: 'most_funded', label: 'Наиболее прибыльные' },
  { value: 'ending_soon', label: 'Истекающие' },
];

export function CatalogPage() {
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('relevant');
  const [status, setStatus] = useState<string[]>(['active', 'overfunded']);
  const [progress, setProgress] = useState<string[]>([]);
  const [goalMin, setGoalMin] = useState('');
  const [goalMax, setGoalMax] = useState('');
  const [collectedMin, setCollectedMin] = useState('');
  const [collectedMax, setCollectedMax] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useCatalogProjects({
    q: q || undefined,
    sort,
    status,
    progress,
    goalMin: goalMin || undefined,
    goalMax: goalMax || undefined,
    collectedMin: collectedMin || undefined,
    collectedMax: collectedMax || undefined,
    page,
  });

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setPage(1);
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setQ(searchInput.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Каталог проектов</h1>
        <form onSubmit={handleSearch} className="flex w-full max-w-md gap-2">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Поиск проектов и авторов..."
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" />
          </Button>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-5 rounded-xl border bg-card p-4 h-fit">
          <div className="space-y-2">
            <label className="text-sm font-semibold">Сортировка</label>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value);
              }}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold">Статус сбора</div>
            {STATUS_OPTIONS.map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={status.includes(opt.value)}
                  onChange={() => toggleItem(status, opt.value, setStatus)}
                />
                {opt.label}
              </label>
            ))}
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold">Процент сбора</div>
            {PROGRESS_OPTIONS.map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={progress.includes(opt.value)}
                  onChange={() => toggleItem(progress, opt.value, setProgress)}
                />
                {opt.label}
              </label>
            ))}
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold">Целевая сумма (₽)</div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="От"
                value={goalMin}
                onChange={(e) => {
                  setPage(1);
                  setGoalMin(e.target.value);
                }}
              />
              <Input
                type="number"
                placeholder="До"
                value={goalMax}
                onChange={(e) => {
                  setPage(1);
                  setGoalMax(e.target.value);
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold">Собранная сумма (₽)</div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="От"
                value={collectedMin}
                onChange={(e) => {
                  setPage(1);
                  setCollectedMin(e.target.value);
                }}
              />
              <Input
                type="number"
                placeholder="До"
                value={collectedMax}
                onChange={(e) => {
                  setPage(1);
                  setCollectedMax(e.target.value);
                }}
              />
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => {
              setSearchInput('');
              setQ('');
              setSort('relevant');
              setStatus(['active', 'overfunded']);
              setProgress([]);
              setGoalMin('');
              setGoalMax('');
              setCollectedMin('');
              setCollectedMax('');
              setPage(1);
            }}
          >
            Сбросить фильтры
          </Button>
        </aside>

        <div className="space-y-6">
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">Загрузка каталога...</div>
          ) : !data?.items.length ? (
            <div className="rounded-xl border p-12 text-center text-muted-foreground">
              Проекты по заданным критериям не найдены.
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map((p) => (
                  <ProjectCard key={p.id} project={p} />
                ))}
              </div>

              {data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Назад
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Страница {data.pagination.page} из {data.pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Вперёд
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
