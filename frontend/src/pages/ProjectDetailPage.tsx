import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bell,
  BellOff,
  Bookmark,
  ChevronDown,
  Clock,
  Edit,
  Eye,
  EyeOff,
  Gift,
  Heart,
  MessageSquare,
  MoreVertical,
  Pin,
  Plus,
  Trash2,
  Upload,
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  MAX_UPLOAD_SIZE_BYTES,
  MAX_UPLOAD_SIZE_MESSAGE,
  uploadImageFile,
  useCloseProject,
  useCreateReward,
  useDeleteReward,
  useOrderReward,
  useProjectDetail,
  useUpdateReward,
} from '@/hooks/useProjects';
import { useToggleBookmark, useToggleProjectFollow } from '@/hooks/useSocial';
import { useToggleProjectCommentNotifications } from '@/hooks/useNotificationsAndAchievements';
import {
  useDeleteBlogPost,
  useLikeBlogPost,
  usePinBlogPost,
  useProjectBlog,
} from '@/hooks/useBlogAndComments';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormattedNumberInput } from '@/components/ui/formatted-number-input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MarkdownContent } from '@/components/MarkdownContent';
import { AchievementPill } from '@/components/AchievementUI';
import { CommentsSection } from '@/components/CommentsSection';
import { ReportButton } from '@/components/ReportButton';
import { ProjectMediaSlider } from '@/components/ProjectMediaSlider';
import { PledgeModal } from '@/components/PledgeModal';
import { formatMoney, getTimeLeftLabel } from '@/components/ProjectCard';
import { generateUUID, getThumbUrl } from '@/lib/utils';

type ProjectTab = 'about' | 'rewards' | 'stages' | 'blog' | 'faq' | 'comments';

export function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, isLoading, error } = useProjectDetail(slug);
  const project = data?.project;

  const projectId = project?.id ?? '';
  const projectSlug = slug ?? '';

  const [activeTab, setActiveTab] = useState<ProjectTab>('about');
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});

  const closeMutation = useCloseProject(projectId, projectSlug);
  const followMutation = useToggleProjectFollow(projectId, projectSlug);
  const bookmarkMutation = useToggleBookmark(projectId, projectSlug);
  const toggleCommentNotifMutation = useToggleProjectCommentNotifications(projectId, projectSlug);
  const createRewardMutation = useCreateReward(projectId, projectSlug);
  const updateRewardMutation = useUpdateReward(projectSlug);
  const deleteRewardMutation = useDeleteReward(projectSlug);
  const orderRewardMutation = useOrderReward(projectSlug);

  const blogQuery = useProjectBlog(activeTab === 'blog' ? projectSlug : undefined);
  const likePostMutation = useLikeBlogPost(projectSlug, '');
  const pinPostMutation = usePinBlogPost(projectSlug);
  const deletePostMutation = useDeleteBlogPost(projectSlug);

  // Pledge modal state
  const [showPledgeForm, setShowPledgeForm] = useState(false);
  const [pledgeMsg, setPledgeMsg] = useState<string | null>(null);

  // Reward creation form state
  const [showAddReward, setShowAddReward] = useState(false);
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDesc, setRewardDesc] = useState('');
  const [rewardPrice, setRewardPrice] = useState('1000');
  const [rewardLimit, setRewardLimit] = useState('');
  const [rewardImage, setRewardImage] = useState<string | null>(null);
  const [rewardErr, setRewardErr] = useState<string | null>(null);

  // Reward editing state
  const [editingRewardId, setEditingRewardId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editLimit, setEditLimit] = useState('');

  // Reward ordering state
  const [orderingRewardId, setOrderingRewardId] = useState<string | null>(null);
  const [orderQty, setOrderQty] = useState(1);
  const [orderKey, setOrderKey] = useState(() => generateUUID());
  const [orderMsg, setOrderMsg] = useState<string | null>(null);
  const [orderErr, setOrderErr] = useState<string | null>(null);

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка проекта...</div>;
  }

  if (error || !project) {
    const msg =
      error instanceof ApiError ? error.message : 'Проект не найден или недоступен';
    return (
      <div className="mx-auto max-w-xl rounded-xl border p-8 text-center">
        <p className="font-medium text-destructive">{msg}</p>
        <Link to="/projects" className="mt-4 inline-block text-sm underline">
          Вернуться в каталог
        </Link>
      </div>
    );
  }

  const collected = Number(project.collectedAmount);
  const goal = Number(project.goalAmount);
  const pct = goal > 0 ? Math.round((collected / goal) * 100) : 0;
  const barWidth = Math.min(100, Math.max(0, pct));
  const isActivePublished =
    project.fundingStatus === 'active' && project.publicationStatus === 'published';

  const handleCreateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    setRewardErr(null);
    try {
      await createRewardMutation.mutateAsync({
        title: rewardTitle,
        description: rewardDesc || null,
        imagePath: rewardImage,
        price: Number(rewardPrice),
        quantityLimit: rewardLimit ? Number(rewardLimit) : null,
      });
      setRewardTitle('');
      setRewardDesc('');
      setRewardPrice('1000');
      setRewardLimit('');
      setRewardImage(null);
      setShowAddReward(false);
    } catch (err) {
      setRewardErr(err instanceof ApiError ? err.message : 'Не удалось создать награду');
    }
  };

  const handleOrderReward = async (e: React.FormEvent, rewardId: string) => {
    e.preventDefault();
    setOrderErr(null);
    setOrderMsg(null);
    try {
      await orderRewardMutation.mutateAsync({
        rewardId,
        quantity: orderQty,
        idempotencyKey: orderKey,
      });
      setOrderMsg('Заказ награды оформлен!');
      setOrderKey(generateUUID());
      setOrderingRewardId(null);
      setOrderQty(1);
    } catch (err) {
      setOrderErr(err instanceof ApiError ? err.message : 'Не удалось оформить заказ');
    }
  };

  const tabs: Array<{ key: ProjectTab; label: string }> = [
    { key: 'about', label: 'О проекте' },
    { key: 'rewards', label: `Награды (${project.rewardItems.length})` },
    { key: 'stages', label: `Этапы (${project.stages.length})` },
    { key: 'blog', label: `Блог (${project._count.blogPosts})` },
    { key: 'faq', label: `FAQ (${project.faq.length})` },
    { key: 'comments', label: 'Комментарии' },
  ];

  const authorName = project.author.displayName || project.author.username;

  return (
    <div className="space-y-6">
      {project.publicationStatus === 'blocked' && (
        <div className="rounded-xl border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
          <strong>Проект заблокирован модерацией.</strong> Причина:{' '}
          {project.blockedReason || 'не указана'}. Новые поддержки, заказы и комментарии закрыты.
        </div>
      )}

      {/* Mobile order: 1 Slider -> 2 Title/ShortDesc -> 3 Info Sidebar -> 4 Tabs + Tab Content
          Desktop (lg): Left column (Title -> Slider -> Tabs + Content), Right column (Info Sidebar) */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1fr_360px] lg:items-start lg:gap-8">
        {/* Title & Short Description: order-2 on mobile, row 1 col 1 on lg */}
        <div className="order-2 min-w-0 lg:order-none lg:col-start-1 lg:row-start-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{project.title}</h1>
            {project.fundingStatus !== 'active' && (
              <Badge variant={project.fundingStatus === 'successful' ? 'default' : 'secondary'}>
                {project.fundingStatus === 'successful'
                  ? 'Сбор успешен'
                  : 'Сбор не завершён успешно'}
              </Badge>
            )}
          </div>
          <p className="mt-2 text-muted-foreground">{project.shortDescription}</p>
        </div>

        {/* Media Slider: order-1 on mobile, row 2 col 1 on lg */}
        <div className="order-1 min-w-0 lg:order-none lg:col-start-1 lg:row-start-2">
          <ProjectMediaSlider
            coverPath={project.coverPath}
            gallery={project.images}
            title={project.title}
          />
        </div>

        {/* Info Sidebar: order-3 on mobile, col 2 row 1..3 on lg, sticky on desktop */}
        <aside className="order-3 min-w-0 lg:order-none lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:sticky lg:top-20">
          <Card>
            <CardContent className="space-y-4 p-6">
              <div className="space-y-1">
                <div className="text-2xl font-bold">{formatMoney(collected)}</div>
                <div className="text-sm text-muted-foreground">
                  из цели {formatMoney(goal)} ({pct}%)
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-gradient-to-r from-[#4f000b] to-[#720026]"
                  style={{ width: `${barWidth}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border p-2.5">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5" /> Поддержавших
                  </div>
                  <div className="font-semibold">{project.supportersCount}</div>
                </div>
                <div className="rounded-lg border p-2.5">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /> Срок
                  </div>
                  <div className="font-semibold">
                    {getTimeLeftLabel(project.deadline, project.fundingStatus)}
                  </div>
                </div>
              </div>

              {pledgeMsg && (
                <div className="rounded-md bg-green-500/10 p-2.5 text-xs text-green-700">
                  {pledgeMsg}
                </div>
              )}

              {isActivePublished && (
                <Button
                  className="w-full gap-2 bg-[#4f000b] text-white hover:bg-[#720026]"
                  onClick={() => {
                    setPledgeMsg(null);
                    setShowPledgeForm(true);
                  }}
                >
                  <Heart className="h-4 w-4" />
                  Поддержать проект
                </Button>
              )}

              {user && (
                <div className="flex gap-2">
                  {!project.viewerState.isAuthor && (
                    <Button
                      variant={project.viewerState.isFollowing ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1 gap-1.5"
                      disabled={followMutation.isPending}
                      onClick={() => followMutation.mutate()}
                    >
                      {project.viewerState.isFollowing ? (
                        <>
                          <BellOff className="h-4 w-4" /> Вы подписаны
                        </>
                      ) : (
                        <>
                          <Bell className="h-4 w-4" /> Подписаться
                        </>
                      )}
                    </Button>
                  )}
                  <Button
                    variant={project.viewerState.isBookmarked ? 'default' : 'outline'}
                    size="sm"
                    className="flex-1 gap-1.5"
                    disabled={bookmarkMutation.isPending}
                    onClick={() => bookmarkMutation.mutate()}
                  >
                    <Bookmark className="h-4 w-4" />
                    {project.viewerState.isBookmarked ? 'В закладках' : 'В закладки'}
                  </Button>
                </div>
              )}

              {project.viewerState.isAuthor && isActivePublished && (
                <div className="space-y-2 border-t pt-3">
                  <Link to={`/projects/${project.slug}/edit`} className="block">
                    <Button variant="outline" className="w-full gap-2">
                      <Edit className="h-4 w-4" />
                      Редактировать проект
                    </Button>
                  </Link>
                  <Button
                    variant="secondary"
                    className="w-full"
                    disabled={closeMutation.isPending}
                    onClick={() => {
                      if (window.confirm('Завершить сбор досрочно? Это действие необратимо.')) {
                        closeMutation.mutate();
                      }
                    }}
                  >
                    Завершить сбор досрочно
                  </Button>
                </div>
              )}

              <div className="flex items-start justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Link
                    to={`/users/${project.author.username}`}
                    className="flex min-w-0 items-center gap-2 font-medium text-foreground hover:underline"
                  >
                    {project.author.avatarPath ? (
                      <img
                        src={getThumbUrl(project.author.avatarPath)}
                        alt=""
                        className="h-7 w-7 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
                        <User className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate">{authorName}</div>
                      <div className="truncate text-[11px] font-normal text-muted-foreground">
                        @{project.author.username}
                      </div>
                    </div>
                  </Link>
                  {project.author.showcase && project.author.showcase.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {project.author.showcase.map((ach) => (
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
              </div>
            </CardContent>
          </Card>
          {!project.viewerState.isAuthor && (
            <div className="mt-2 flex justify-end text-xs">
              <ReportButton targetType="project" targetId={project.id} compact />
            </div>
          )}
        </aside>

        {/* Tabs & Tab Content: order-4 on mobile, row 3 col 1 on lg */}
        <div className="order-4 min-w-0 space-y-6 lg:order-none lg:col-start-1 lg:row-start-3">
          <div
            role="tablist"
            className="flex w-full gap-2 overflow-x-auto border-b pb-2 whitespace-nowrap"
          >
            {tabs.map((t) => (
              <Button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={activeTab === t.key}
                size="sm"
                variant={activeTab === t.key ? 'default' : 'ghost'}
                onClick={() => setActiveTab(t.key)}
                className="shrink-0"
              >
                {t.label}
              </Button>
            ))}
          </div>

          {activeTab === 'about' && (
            <Card className="border-0 bg-transparent shadow-none">
              <CardContent className="p-0">
                <MarkdownContent content={project.description} />
              </CardContent>
            </Card>
          )}

          {activeTab === 'rewards' && (
            <Card className="border-0 bg-transparent shadow-none">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 px-0 pt-0">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Gift className="h-5 w-5" /> Награды ({project.rewardItems.length})
                </CardTitle>
                {project.viewerState.isAuthor && isActivePublished && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => setShowAddReward((v) => !v)}
                  >
                    <Plus className="h-4 w-4" /> Добавить награду
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4 px-0 pb-0">
                {orderMsg && (
                  <div className="rounded-md bg-green-500/10 p-2.5 text-xs text-green-700">
                    {orderMsg}
                  </div>
                )}

                {showAddReward && (
                  <form onSubmit={handleCreateReward} className="space-y-3 rounded-lg border bg-white p-4 text-sm">
                    <div className="font-medium">Новая награда</div>
                    <Input
                      placeholder="Название"
                      value={rewardTitle}
                      onChange={(e) => setRewardTitle(e.target.value)}
                      required
                    />
                    <Textarea
                      placeholder="Описание"
                      value={rewardDesc}
                      onChange={(e) => setRewardDesc(e.target.value)}
                    />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <FormattedNumberInput
                        min={1}
                        step={100}
                        placeholder="Цена (₽)"
                        value={rewardPrice}
                        onValueChange={setRewardPrice}
                      />
                      <FormattedNumberInput
                        min={1}
                        step={1}
                        placeholder="Лимит (необязательно)"
                        value={rewardLimit}
                        onValueChange={setRewardLimit}
                      />
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 text-xs hover:bg-accent">
                      <Upload className="h-3.5 w-3.5" />
                      {rewardImage ? 'Изображение загружено' : 'Изображение (необяз.)'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          setRewardErr(null);
                          if (f.size > MAX_UPLOAD_SIZE_BYTES) {
                            setRewardErr(MAX_UPLOAD_SIZE_MESSAGE);
                            return;
                          }
                          try {
                            const res = await uploadImageFile(f, 'reward_image');
                            setRewardImage(res.file.filePath);
                          } catch (err) {
                            setRewardErr(
                              err instanceof ApiError ? err.message : 'Не удалось загрузить изображение',
                            );
                          }
                        }}
                      />
                    </label>
                    {rewardErr && <p className="text-xs text-destructive">{rewardErr}</p>}
                    <Button type="submit" size="sm" disabled={createRewardMutation.isPending}>
                      Создать награду
                    </Button>
                  </form>
                )}

                {project.rewardItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Награды пока не добавлены.</p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {project.rewardItems.map((r) => {
                      const remaining =
                        r.quantityLimit !== null ? Math.max(0, r.quantityLimit - r.quantityOrdered) : null;
                      const soldOut = remaining !== null && remaining <= 0;
                      const isEditing = editingRewardId === r.id;
                      const isOrdering = orderingRewardId === r.id;

                      return (
                        <div key={r.id} className="flex flex-col justify-between space-y-3 rounded-lg border bg-white p-4 text-sm">
                          <div className="space-y-2">
                            {r.imagePath && (
                              <img
                                src={getThumbUrl(r.imagePath)}
                                alt={r.title}
                                loading="lazy"
                                className="aspect-video w-full rounded object-cover"
                              />
                            )}
                            <div className="flex items-start justify-between gap-2 font-medium">
                              <span>
                                {r.title}
                                {!r.isActive && (
                                  <Badge variant="secondary" className="ml-2">
                                    Скрыта
                                  </Badge>
                                )}
                              </span>
                              <span className="shrink-0 font-semibold">{formatMoney(r.price)}</span>
                            </div>
                            {r.description && (
                              <p className="text-xs text-muted-foreground">{r.description}</p>
                            )}
                            <div className="text-xs text-muted-foreground">
                              Оформили: {r.uniqueBuyersCount} чел.
                              {r.quantityLimit !== null && ` · Осталось: ${remaining} из ${r.quantityLimit}`}
                            </div>
                          </div>

                          <div className="space-y-2">
                            {project.viewerState.isAuthor && isActivePublished && (
                              <div className="flex flex-wrap gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    if (isEditing) {
                                      setEditingRewardId(null);
                                    } else {
                                      setEditingRewardId(r.id);
                                      setEditDesc(r.description ?? '');
                                      setEditPrice(String(Math.round(Number(r.price))));
                                      setEditLimit(r.quantityLimit ? String(r.quantityLimit) : '');
                                    }
                                  }}
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title={r.isActive ? 'Скрыть награду' : 'Показать награду'}
                                  onClick={() =>
                                    updateRewardMutation.mutate({
                                      id: r.id,
                                      payload: { isActive: !r.isActive },
                                    })
                                  }
                                >
                                  {r.isActive ? (
                                    <EyeOff className="h-3.5 w-3.5" />
                                  ) : (
                                    <Eye className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                                {r.quantityOrdered === 0 && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      if (window.confirm(`Удалить награду «${r.title}»?`)) {
                                        deleteRewardMutation.mutate(r.id);
                                      }
                                    }}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                  </Button>
                                )}
                              </div>
                            )}

                            {isEditing && (
                              <div className="space-y-2 border-t pt-2">
                                <Textarea
                                  value={editDesc}
                                  onChange={(e) => setEditDesc(e.target.value)}
                                  placeholder="Описание"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                  <FormattedNumberInput
                                    min={1}
                                    step={100}
                                    value={editPrice}
                                    onValueChange={setEditPrice}
                                    placeholder="Цена"
                                  />
                                  <FormattedNumberInput
                                    min={Math.max(1, r.quantityOrdered)}
                                    step={1}
                                    value={editLimit}
                                    onValueChange={setEditLimit}
                                    placeholder="Лимит"
                                  />
                                </div>
                                <Button
                                  size="sm"
                                  onClick={async () => {
                                    await updateRewardMutation.mutateAsync({
                                      id: r.id,
                                      payload: {
                                        description: editDesc || null,
                                        price: Number(editPrice),
                                        quantityLimit: editLimit ? Number(editLimit) : null,
                                      },
                                    });
                                    setEditingRewardId(null);
                                  }}
                                >
                                  Сохранить
                                </Button>
                              </div>
                            )}

                            {isActivePublished && r.isActive && !soldOut && (
                              <>
                                {user ? (
                                  isOrdering ? (
                                    <form
                                      onSubmit={(e) => handleOrderReward(e, r.id)}
                                      className="space-y-2 border-t pt-2"
                                    >
                                      <div className="flex items-center gap-2">
                                        <label className="text-xs">Кол-во:</label>
                                        <Input
                                          type="number"
                                          min={1}
                                          max={remaining ?? 100}
                                          value={orderQty}
                                          onChange={(e) => setOrderQty(Number(e.target.value) || 1)}
                                          className="h-8 w-20"
                                        />
                                        <span className="text-xs font-medium">
                                          = {formatMoney(Number(r.price) * orderQty)}
                                        </span>
                                      </div>
                                      {orderErr && <p className="text-xs text-destructive">{orderErr}</p>}
                                      <div className="flex gap-2">
                                        <Button
                                          type="submit"
                                          size="sm"
                                          className="flex-1"
                                          disabled={orderRewardMutation.isPending}
                                        >
                                          Подтвердить (Демо)
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => setOrderingRewardId(null)}
                                        >
                                          Отмена
                                        </Button>
                                      </div>
                                    </form>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      className="w-full"
                                      onClick={() => {
                                        setOrderingRewardId(r.id);
                                        setOrderQty(1);
                                        setOrderErr(null);
                                        setOrderMsg(null);
                                      }}
                                    >
                                      Выбрать награду
                                    </Button>
                                  )
                                ) : (
                                  <Link to="/login" className="block text-xs text-muted-foreground underline">
                                    Войдите, чтобы заказать награду
                                  </Link>
                                )}
                              </>
                            )}

                            {soldOut && (
                              <div className="text-xs font-medium text-muted-foreground">
                                Все экземпляры разобраны
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'stages' && (
            <Card className="border-0 bg-transparent shadow-none">
              <CardHeader className="px-0 pt-0">
                <CardTitle>Этапы проекта</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-0 pb-0">
                {project.stages.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Этапы проекта пока не добавлены.</p>
                ) : (
                  project.stages.map((st, idx) => (
                    <div key={st.id} className="rounded-lg border bg-white p-3">
                      <div className="font-medium">
                        {idx + 1}. {st.title}
                      </div>
                      {st.description && (
                        <p className="mt-1 text-sm text-muted-foreground">{st.description}</p>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'blog' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Публикации блога</h2>
                {project.viewerState.isAuthor && project.publicationStatus !== 'blocked' && (
                  <Link to={`/projects/${project.slug}/blog`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <Plus className="h-4 w-4" /> Управление блогом
                    </Button>
                  </Link>
                )}
              </div>

              {blogQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Загрузка публикаций...</p>
              ) : !blogQuery.data?.posts.length ? (
                <Card>
                  <CardContent className="p-8 text-center text-sm text-muted-foreground">
                    В блоге проекта пока нет публикаций.
                  </CardContent>
                </Card>
              ) : (
                blogQuery.data.posts.map((post) => {
                  const postUrl = `/projects/${project.slug}/blog/${post.slug}`;
                  const menuOpen = openMenuPostId === post.id;
                  return (
                    <Card
                      key={post.id}
                      onClick={() => navigate(postUrl)}
                      className="cursor-pointer transition-shadow hover:shadow-md"
                    >
                      <CardContent className="space-y-4 p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-2">
                            {post.isPinned && <Badge>Закреплено</Badge>}
                            <h3 className="text-lg font-semibold leading-snug">{post.title}</h3>

                            <Link
                              to={`/users/${project.author.username}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-2.5 rounded-md py-1 pr-2 transition-colors hover:bg-accent/60"
                            >
                              {project.author.avatarPath ? (
                                <img
                                  src={getThumbUrl(project.author.avatarPath)}
                                  alt=""
                                  className="h-8 w-8 shrink-0 rounded-full object-cover"
                                />
                              ) : (
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                                  <User className="h-4 w-4" />
                                </span>
                              )}
                              <div className="min-w-0 text-left">
                                <div className="truncate text-sm font-medium">{authorName}</div>
                                <div className="text-xs text-muted-foreground">
                                  {new Date(post.createdAt).toLocaleString('ru-RU')}
                                </div>
                              </div>
                            </Link>
                          </div>

                          {project.viewerState.isAuthor &&
                            !user?.isBanned &&
                            project.publicationStatus !== 'blocked' && (
                              <div
                                className="relative shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  onClick={() =>
                                    setOpenMenuPostId(menuOpen ? null : post.id)
                                  }
                                  aria-label="Меню публикации"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                                {menuOpen && (
                                  <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border bg-card p-1 shadow-lg">
                                    <button
                                      type="button"
                                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-accent"
                                      onClick={() => {
                                        setOpenMenuPostId(null);
                                        pinPostMutation.mutate(post.id);
                                      }}
                                    >
                                      <Pin className="h-3.5 w-3.5" />
                                      {post.isPinned ? 'Открепить' : 'Закрепить'}
                                    </button>
                                    <button
                                      type="button"
                                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-destructive hover:bg-destructive/10"
                                      onClick={() => {
                                        setOpenMenuPostId(null);
                                        if (window.confirm(`Удалить публикацию «${post.title}»?`)) {
                                          deletePostMutation.mutate(post.id);
                                        }
                                      }}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      Удалить публикацию
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                        </div>

                        <div className="border-t" />

                        <div className="relative max-h-36 overflow-hidden">
                          <MarkdownContent content={post.content} />
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-card to-transparent" />
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-1">
                          <div className="flex items-center gap-4 text-xs">
                            <button
                              type="button"
                              disabled={!user || likePostMutation.isPending}
                              onClick={(e) => {
                                e.stopPropagation();
                                likePostMutation.mutate(post.id);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:bg-accent ${
                                post.isLiked
                                  ? 'font-semibold text-primary'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              <Heart className="h-4 w-4" />
                              {post.likesCount}
                            </button>
                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                              <MessageSquare className="h-4 w-4" />
                              {post.commentsCount}
                            </span>
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(postUrl);
                            }}
                          >
                            Подробнее
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'faq' && (
            <Card className="border-0 bg-transparent shadow-none">
              <CardHeader className="px-0 pt-0">
                <CardTitle>Частые вопросы (FAQ)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-0 pb-0">
                {project.faq.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Вопросы пока не добавлены.</p>
                ) : (
                  project.faq.map((item) => {
                    const isOpen = Boolean(openFaqIds[item.id]);
                    return (
                      <div key={item.id} className="overflow-hidden rounded-lg border bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenFaqIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                          aria-expanded={isOpen}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 p-3 text-left font-medium transition-colors hover:bg-accent"
                        >
                          <span>{item.question}</span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="border-t px-3 py-2.5 text-sm text-muted-foreground">
                            {item.answer}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'comments' && (
            <CommentsSection
              projectId={project.id}
              commentsEnabled={project.commentsEnabled}
              repliesEnabled={project.repliesEnabled}
              publicationStatus={project.publicationStatus}
              borderless
              headerExtra={
                project.viewerState.isAuthor ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Отключить уведомления о комментариях проекта</span>
                    <Switch
                      checked={Boolean(project.viewerState.commentsNotificationsDisabled)}
                      disabled={toggleCommentNotifMutation.isPending}
                      onCheckedChange={(checked) => toggleCommentNotifMutation.mutate(checked)}
                    />
                  </div>
                ) : undefined
              }
            />
          )}
        </div>
      </div>

      {showPledgeForm && isActivePublished && (
        <PledgeModal
          project={project}
          isGuest={!user}
          onClose={() => setShowPledgeForm(false)}
          onSuccess={(message) => {
            setPledgeMsg(message);
            setShowPledgeForm(false);
          }}
        />
      )}
    </div>
  );
}
