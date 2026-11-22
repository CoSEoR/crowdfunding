import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bell, BellOff, Bookmark, Clock, Edit, Eye, EyeOff, Gift, Heart, Plus, Trash2, Upload, Users } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  uploadImageFile,
  useCloseProject,
  useCreatePledge,
  useCreateReward,
  useDeleteReward,
  useOrderReward,
  useProjectDetail,
  useUpdateReward,
} from '@/hooks/useProjects';
import { useToggleBookmark, useToggleProjectFollow } from '@/hooks/useSocial';
import { useToggleProjectCommentNotifications } from '@/hooks/useNotificationsAndAchievements';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MarkdownContent } from '@/components/MarkdownContent';
import { CommentsSection } from '@/components/CommentsSection';
import { ReportButton } from '@/components/ReportButton';
import { formatMoney, getTimeLeftLabel } from '@/components/ProjectCard';
import { generateUUID } from '@/lib/utils';

export function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { data, isLoading, error } = useProjectDetail(slug);
  const project = data?.project;

  const projectId = project?.id ?? '';
  const projectSlug = slug ?? '';

  const closeMutation = useCloseProject(projectId, projectSlug);
  const followMutation = useToggleProjectFollow(projectId, projectSlug);
  const bookmarkMutation = useToggleBookmark(projectId, projectSlug);
  const toggleCommentNotifMutation = useToggleProjectCommentNotifications(projectId, projectSlug);
  const pledgeMutation = useCreatePledge(projectId, projectSlug);
  const createRewardMutation = useCreateReward(projectId, projectSlug);
  const updateRewardMutation = useUpdateReward(projectSlug);
  const deleteRewardMutation = useDeleteReward(projectSlug);
  const orderRewardMutation = useOrderReward(projectSlug);

  // Pledge form state
  const [showPledgeForm, setShowPledgeForm] = useState(false);
  const [pledgeAmount, setPledgeAmount] = useState('500');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestName, setGuestName] = useState('');
  const [pledgeKey, setPledgeKey] = useState(() => generateUUID());
  const [pledgeMsg, setPledgeMsg] = useState<string | null>(null);
  const [pledgeErr, setPledgeErr] = useState<string | null>(null);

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

  const handlePledgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPledgeErr(null);
    setPledgeMsg(null);
    try {
      await pledgeMutation.mutateAsync({
        amount: Number(pledgeAmount),
        idempotencyKey: pledgeKey,
        ...(!user ? { guestEmail, guestName: guestName || undefined } : {}),
      });
      setPledgeMsg('Демонстрационная поддержка успешно оформлена!');
      setPledgeKey(generateUUID());
      setShowPledgeForm(false);
    } catch (err) {
      setPledgeErr(err instanceof ApiError ? err.message : 'Не удалось оформить поддержку');
    }
  };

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
      setOrderMsg('Демонстрационный заказ награды оформлен!');
      setOrderKey(generateUUID());
      setOrderingRewardId(null);
      setOrderQty(1);
    } catch (err) {
      setOrderErr(err instanceof ApiError ? err.message : 'Не удалось оформить заказ');
    }
  };

  return (
    <div className="space-y-8">
      {project.publicationStatus === 'blocked' && (
        <div className="rounded-xl border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
          <strong>Проект заблокирован модерацией.</strong> Причина:{' '}
          {project.blockedReason || 'не указана'}. Новые поддержки, заказы и комментарии закрыты.
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">{project.title}</h1>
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

          <div className="aspect-video overflow-hidden rounded-xl border bg-muted">
            {project.coverPath ? (
              <img
                src={project.coverPath}
                alt={project.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Обложка не загружена
              </div>
            )}
          </div>

          {project.images.length > 0 && (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {project.images.map((img) => (
                <img
                  key={img.id}
                  src={img.filePath}
                  alt=""
                  className="aspect-video rounded-lg border object-cover"
                />
              ))}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Описание проекта</CardTitle>
            </CardHeader>
            <CardContent>
              <MarkdownContent content={project.description} />
            </CardContent>
          </Card>

          {project.stages.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Этапы проекта</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {project.stages.map((st, idx) => (
                  <div key={st.id} className="rounded-lg border p-3">
                    <div className="font-medium">
                      {idx + 1}. {st.title}
                    </div>
                    {st.description && (
                      <p className="mt-1 text-sm text-muted-foreground">{st.description}</p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {project.faq.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Частые вопросы (FAQ)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {project.faq.map((item) => (
                  <div key={item.id} className="rounded-lg border p-3">
                    <div className="font-medium">{item.question}</div>
                    <p className="mt-1 text-sm text-muted-foreground">{item.answer}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>Блог проекта ({project._count.blogPosts})</CardTitle>
              <Link to={`/projects/${project.slug}/blog`}>
                <Button variant="outline" size="sm">
                  Открыть блог
                </Button>
              </Link>
            </CardHeader>
          </Card>

          <CommentsSection
            projectId={project.id}
            commentsEnabled={project.commentsEnabled}
            repliesEnabled={project.repliesEnabled}
            publicationStatus={project.publicationStatus}
          />
        </div>

        <aside className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-6">
              <div className="space-y-1">
                <div className="text-2xl font-bold">{formatMoney(collected)}</div>
                <div className="text-sm text-muted-foreground">
                  из цели {formatMoney(goal)} ({pct}%)
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                <div className="h-full bg-primary" style={{ width: `${barWidth}%` }} />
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
                <div className="space-y-3">
                  <Button
                    className="w-full gap-2"
                    onClick={() => {
                      setShowPledgeForm((v) => !v);
                      setPledgeErr(null);
                      setPledgeMsg(null);
                    }}
                  >
                    <Heart className="h-4 w-4" />
                    Поддержать проект
                  </Button>

                  {showPledgeForm && (
                    <form
                      onSubmit={handlePledgeSubmit}
                      className="space-y-3 rounded-lg border bg-muted/30 p-3 text-sm"
                    >
                      <div className="text-xs text-muted-foreground">
                        Демонстрационная поддержка без реального списания средств.
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {['100', '500', '1000', '5000'].map((preset) => (
                          <Button
                            key={preset}
                            type="button"
                            size="sm"
                            variant={pledgeAmount === preset ? 'default' : 'outline'}
                            onClick={() => setPledgeAmount(preset)}
                          >
                            {preset} ₽
                          </Button>
                        ))}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Сумма (₽, мин. 50)</label>
                        <Input
                          type="number"
                          min={50}
                          max={10000000}
                          value={pledgeAmount}
                          onChange={(e) => setPledgeAmount(e.target.value)}
                          required
                        />
                      </div>
                      {!user && (
                        <>
                          <div className="space-y-1">
                            <label className="text-xs font-medium">Email гостя (обязательно)</label>
                            <Input
                              type="email"
                              placeholder="guest@example.com"
                              value={guestEmail}
                              onChange={(e) => setGuestEmail(e.target.value)}
                              required
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-medium">Имя (необязательно)</label>
                            <Input
                              placeholder="Ваше имя"
                              value={guestName}
                              onChange={(e) => setGuestName(e.target.value)}
                            />
                          </div>
                        </>
                      )}
                      {pledgeErr && <p className="text-xs text-destructive">{pledgeErr}</p>}
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={pledgeMutation.isPending}
                      >
                        {pledgeMutation.isPending ? 'Оформление...' : 'Подтвердить (Демо)'}
                      </Button>
                    </form>
                  )}
                </div>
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

              {project.viewerState.isAuthor && (
                <label className="flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={Boolean(project.viewerState.commentsNotificationsDisabled)}
                    disabled={toggleCommentNotifMutation.isPending}
                    onChange={(e) => toggleCommentNotifMutation.mutate(e.target.checked)}
                  />
                  Отключить уведомления о комментариях проекта
                </label>
              )}

              <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                <div>
                  Автор:{' '}
                  <Link
                    to={`/users/${project.author.username}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {project.author.displayName || project.author.username}
                  </Link>
                </div>
                {!project.viewerState.isAuthor && (
                  <ReportButton targetType="project" targetId={project.id} compact />
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Gift className="h-4 w-4" /> Награды ({project.rewardItems.length})
              </CardTitle>
              {project.viewerState.isAuthor && isActivePublished && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAddReward((v) => !v)}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {orderMsg && (
                <div className="rounded-md bg-green-500/10 p-2.5 text-xs text-green-700">
                  {orderMsg}
                </div>
              )}

              {showAddReward && (
                <form onSubmit={handleCreateReward} className="space-y-2.5 rounded-lg border p-3 text-sm">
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
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="number"
                      min={1}
                      placeholder="Цена (₽)"
                      value={rewardPrice}
                      onChange={(e) => setRewardPrice(e.target.value)}
                      required
                    />
                    <Input
                      type="number"
                      min={1}
                      placeholder="Лимит (пусто = без)"
                      value={rewardLimit}
                      onChange={(e) => setRewardLimit(e.target.value)}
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
                        if (!f) return;
                        const res = await uploadImageFile(f, 'reward_image');
                        setRewardImage(res.file.filePath);
                      }}
                    />
                  </label>
                  {rewardErr && <p className="text-xs text-destructive">{rewardErr}</p>}
                  <Button type="submit" size="sm" className="w-full" disabled={createRewardMutation.isPending}>
                    Создать награду
                  </Button>
                </form>
              )}

              {project.rewardItems.length === 0 ? (
                <p className="text-xs text-muted-foreground">Награды пока не добавлены.</p>
              ) : (
                project.rewardItems.map((r) => {
                  const remaining =
                    r.quantityLimit !== null ? Math.max(0, r.quantityLimit - r.quantityOrdered) : null;
                  const soldOut = remaining !== null && remaining <= 0;
                  const isEditing = editingRewardId === r.id;
                  const isOrdering = orderingRewardId === r.id;

                  return (
                    <div key={r.id} className="space-y-2 rounded-lg border p-3 text-sm">
                      {r.imagePath && (
                        <img
                          src={r.imagePath}
                          alt={r.title}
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
                        <span className="shrink-0">{formatMoney(r.price)}</span>
                      </div>
                      {r.description && (
                        <p className="text-xs text-muted-foreground">{r.description}</p>
                      )}
                      <div className="text-xs text-muted-foreground">
                        Оформили: {r.uniqueBuyersCount} чел.
                        {r.quantityLimit !== null && ` · Осталось: ${remaining} из ${r.quantityLimit}`}
                      </div>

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
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if (isEditing) {
                                setEditingRewardId(null);
                              } else {
                                setEditingRewardId(r.id);
                                setEditDesc(r.description ?? '');
                                setEditPrice(String(r.price));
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
                            <Input
                              type="number"
                              min={1}
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                              placeholder="Цена"
                            />
                            <Input
                              type="number"
                              min={Math.max(1, r.quantityOrdered)}
                              value={editLimit}
                              onChange={(e) => setEditLimit(e.target.value)}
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
                  );
                })
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
