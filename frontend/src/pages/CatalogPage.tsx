import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Search, SlidersHorizontal, User, X } from 'lucide-react';
import { useCatalogProjects } from '@/hooks/useProjects';
import { getThumbUrl } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { FormattedNumberInput } from '@/components/ui/formatted-number-input';
import { Button } from '@/components/ui/button';
import { ProjectCard } from '@/components/ProjectCard';
import { AchievementPill } from '@/components/AchievementUI';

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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [filtersResetFeedback, setFiltersResetFeedback] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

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
        <form onSubmit={handleSearch} className="flex w-full max-w-md gap-2 bg-card">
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

      <div className="lg:hidden">
        <Button
          type="button"
          variant="outline"
          className="w-full gap-2"
          onClick={() => setMobileFiltersOpen(true)}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Сортировка и фильтр
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside
          className={
            mobileFiltersOpen
              ? 'fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-background p-4 lg:static lg:inset-auto lg:z-auto lg:block lg:h-fit lg:rounded-xl lg:border lg:bg-card lg:p-4'
              : 'hidden h-fit space-y-5 rounded-xl border bg-card p-4 lg:block'
          }
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b pb-3 lg:hidden">
              <span className="text-base font-semibold">Сортировка и фильтр</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label="Закрыть фильтры"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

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
                <FormattedNumberInput
                  min={0}
                  step={1000}
                  placeholder="От"
                  value={goalMin}
                  onValueChange={(val) => {
                    setPage(1);
                    setGoalMin(val);
                  }}
                />
                <FormattedNumberInput
                  min={0}
                  step={1000}
                  placeholder="До"
                  value={goalMax}
                  onValueChange={(val) => {
                    setPage(1);
                    setGoalMax(val);
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold">Собранная сумма (₽)</div>
              <div className="grid grid-cols-2 gap-2">
                <FormattedNumberInput
                  min={0}
                  step={1000}
                  placeholder="От"
                  value={collectedMin}
                  onValueChange={(val) => {
                    setPage(1);
                    setCollectedMin(val);
                  }}
                />
                <FormattedNumberInput
                  min={0}
                  step={1000}
                  placeholder="До"
                  value={collectedMax}
                  onValueChange={(val) => {
                    setPage(1);
                    setCollectedMax(val);
                  }}
                />
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className={`w-full transition-colors ${
                filtersResetFeedback ? 'border-green-600/60 bg-green-500/10 text-green-700' : ''
              }`}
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
                setFiltersResetFeedback(true);
                if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
                resetTimerRef.current = window.setTimeout(() => {
                  setFiltersResetFeedback(false);
                }, 1500);
              }}
            >
              {filtersResetFeedback ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Фильтры сброшены
                </>
              ) : (
                'Сбросить фильтры'
              )}
            </Button>
          </div>

          <div className="mt-6 border-t pt-4 lg:hidden">
            <Button
              type="button"
              className="w-full"
              onClick={() => setMobileFiltersOpen(false)}
            >
              Смотреть результаты
            </Button>
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">Загрузка каталога...</div>
          ) : (
            <>
              {!data?.items.length ? (
                !q || !data?.authors?.length ? (
                  <div className="rounded-xl border p-12 text-center text-muted-foreground">
                    Проекты по заданным критериям не найдены.
                  </div>
                ) : (
                  <div className="rounded-xl border p-6 text-center text-sm text-muted-foreground">
                    Проекты по заданным критериям не найдены.
                  </div>
                )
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

              {q && data?.authors && data.authors.length > 0 && (
                <section className="space-y-3 pt-2">
                  <h2 className="text-lg font-semibold tracking-tight">Найденные авторы</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {data.authors.map((author) => {
                      const authorName = author.displayName || author.username;
                      return (
                        <Link
                          key={author.id}
                          to={`/users/${author.username}`}
                          className="flex flex-wrap items-center gap-2.5 rounded-xl border bg-card p-3.5 transition-shadow hover:shadow-md"
                        >
                          {author.avatarPath ? (
                            <img
                              src={getThumbUrl(author.avatarPath)}
                              alt=""
                              className="h-9 w-9 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                              <User className="h-4 w-4 text-muted-foreground" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-foreground">
                              {authorName}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              @{author.username}
                            </div>
                          </div>
                          {author.showcase.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              {author.showcase.map((ach) => (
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
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
