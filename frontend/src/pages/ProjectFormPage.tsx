import { useEffect, useRef, useState } from 'react';
import { Navigate, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import MDEditor from '@uiw/react-md-editor';
import { ArrowDown, ArrowUp, Play, Plus, Trash2, ImagePlus, GlobePlus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { getThumbUrl } from '@/lib/utils';
import {
  uploadImageFile,
  useCreateProject,
  useProjectDetail,
  useProjectDraft,
  useSaveDraft,
  useUpdateProject,
} from '@/hooks/useProjects';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldLabelWithCounter } from '@/components/ui/char-counter';
import { FormattedNumberInput } from '@/components/ui/formatted-number-input';

const PROJECT_TITLE_MAX = 200;
const SHORT_DESC_MAX = 500;
const STAGE_TITLE_MAX = 200;
const STAGE_DESC_MAX = 2000;
const FAQ_QUESTION_MAX = 1000;
const FAQ_ANSWER_MAX = 4000;

function defaultDeadlineValue() {
  const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 16);
}

const DEFAULT_DESCRIPTION = '# Справа предпросмотр\n\nА слева - редактор.\n\n- используйте `# ` перед строкой для создания заголовков.\n- вставляйте картинки, используя кнопку справа сверху.\n- управляйте предпросмотром, используя кнопки панели инструментов.\n- изменяйте высоту редактора, потянув за край справа снизу.';

export function ProjectFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const draftIdParam = mode === 'create' ? searchParams.get('draft') : null;

  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  const detailQuery = useProjectDetail(mode === 'edit' ? slug : undefined);
  const draftQuery = useProjectDraft(draftIdParam);
  const createMutation = useCreateProject();
  const saveDraftMutation = useSaveDraft();

  const project = detailQuery.data?.project;
  const updateMutation = useUpdateProject(project?.id ?? '', slug ?? '');

  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState(DEFAULT_DESCRIPTION);
  const [goalAmount, setGoalAmount] = useState('50000');
  const [deadline, setDeadline] = useState(defaultDeadlineValue);
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [images, setImages] = useState<Array<{ filePath: string; mediaType: 'image' | 'video' }>>([]);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [repliesEnabled, setRepliesEnabled] = useState(true);
  const [stages, setStages] = useState<Array<{ title: string; description: string }>>([]);
  const [faq, setFaq] = useState<Array<{ question: string; answer: string }>>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);

  const setDirtyFlag = (value: boolean) => {
    isDirtyRef.current = value;
    setIsDirty(value);
  };

  // Reset form when switching to /projects/new without ?draft=
  useEffect(() => {
    if (mode === 'create' && !draftIdParam) {
      setTitle('');
      setShortDescription('');
      setDescription(DEFAULT_DESCRIPTION);
      setGoalAmount('50000');
      setDeadline(defaultDeadlineValue());
      setCoverPath(null);
      setImages([]);
      setCommentsEnabled(true);
      setRepliesEnabled(true);
      setStages([]);
      setFaq([]);
      setDirtyFlag(false);
      setErrorMsg(null);
      setStatusMsg(null);
    }
  }, [mode, draftIdParam]);

  // Populate from loaded draft
  useEffect(() => {
    if (mode === 'create' && draftIdParam && draftQuery.data?.draft) {
      const d = draftQuery.data.draft;
      setTitle(d.title ?? '');
      setShortDescription(d.shortDescription ?? '');
      setDescription(d.description ?? DEFAULT_DESCRIPTION);
      setGoalAmount(d.goalAmount ? String(d.goalAmount) : '50000');
      setDeadline(d.deadline || defaultDeadlineValue());
      setCoverPath(d.coverPath);
      setImages(
        Array.isArray(d.images)
          ? d.images.map((item) =>
              typeof item === 'string'
                ? { filePath: item, mediaType: 'image' as const }
                : { filePath: item.filePath, mediaType: item.mediaType ?? 'image' },
            )
          : [],
      );
      setCommentsEnabled(d.commentsEnabled);
      setRepliesEnabled(d.repliesEnabled);
      setStages(
        Array.isArray(d.stages)
          ? d.stages.map((s) => ({ title: s.title ?? '', description: s.description ?? '' }))
          : [],
      );
      setFaq(
        Array.isArray(d.faq)
          ? d.faq.map((f) => ({ question: f.question ?? '', answer: f.answer ?? '' }))
          : [],
      );
      setDirtyFlag(false);
    }
  }, [mode, draftIdParam, draftQuery.data]);

  // Populate from published project in edit mode
  useEffect(() => {
    if (mode === 'edit' && project) {
      setTitle(project.title);
      setShortDescription(project.shortDescription);
      setDescription(project.description);
      setGoalAmount(String(project.goalAmount));
      setDeadline(new Date(project.deadline).toISOString().slice(0, 16));
      setCoverPath(project.coverPath);
      setImages(
        project.images.map((i) => ({
          filePath: i.filePath,
          mediaType: i.mediaType ?? 'image',
        })),
      );
      setCommentsEnabled(project.commentsEnabled);
      setRepliesEnabled(project.repliesEnabled);
      setStages(
        project.stages.map((s) => ({ title: s.title, description: s.description ?? '' })),
      );
      setFaq(project.faq.map((f) => ({ question: f.question, answer: f.answer })));
      setDirtyFlag(false);
    }
  }, [mode, project]);

  // Block SPA navigation inside the app when there are unsaved changes
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirtyRef.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );

  useEffect(() => {
    if (blocker.state === 'blocked') {
      const confirmed = window.confirm(
        'У вас есть несохранённые изменения. Покинуть страницу?',
      );
      if (confirmed) {
        blocker.proceed();
      } else {
        blocker.reset();
      }
    }
  }, [blocker]);

  // Browser warning on tab close / reload when there are unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  if (
    authLoading ||
    (mode === 'edit' && detailQuery.isLoading) ||
    (mode === 'create' && draftIdParam && draftQuery.isLoading)
  ) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка...</div>;
  }

  if (!user) return <Navigate to="/login" replace />;
  if (user.isBanned) return <Navigate to="/cabinet" replace />;
  if (mode === 'edit' && project && !project.viewerState.isAuthor) {
    return <Navigate to={`/projects/${project.slug}`} replace />;
  }

  const markDirty = () => {
    setDirtyFlag(true);
    setStatusMsg(null);
  };

  const handleUpload = async (
    file: File | undefined,
    purpose: 'project_cover' | 'project_image' | 'markdown_image',
    onSuccess: (filePath: string) => void,
  ) => {
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const res = await uploadImageFile(file, purpose);
      onSuccess(res.file.filePath);
      markDirty();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Ошибка загрузки файла');
    } finally {
      setUploading(false);
    }
  };

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1, setter: (v: T[]) => void) => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    const copy = [...arr];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setter(copy);
    markDirty();
  };

  const handleSaveDraft = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const parsedGoal = Number(goalAmount);
      const res = await saveDraftMutation.mutateAsync({
        id: draftIdParam,
        payload: {
          title: title.trim() || null,
          shortDescription: shortDescription.trim() || null,
          description,
          coverPath,
          goalAmount: !Number.isNaN(parsedGoal) && parsedGoal >= 0 ? parsedGoal : null,
          deadline: deadline || null,
          commentsEnabled,
          repliesEnabled,
          images,
          stages,
          faq,
        },
      });
      setDirtyFlag(false);
      setStatusMsg('Черновик сохранён');
      if (!draftIdParam) {
        setSearchParams({ draft: res.draft.id }, { replace: true });
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Не удалось сохранить черновик');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (title.trim().length < 3) {
      setErrorMsg('Название проекта должно содержать минимум 3 символа');
      return;
    }
    if (title.trim().length > PROJECT_TITLE_MAX) {
      setErrorMsg(`Название проекта не должно превышать ${PROJECT_TITLE_MAX} символов`);
      return;
    }
    if (shortDescription.trim().length < 10) {
      setErrorMsg('Краткое описание должно содержать минимум 10 символов');
      return;
    }
    if (shortDescription.trim().length > SHORT_DESC_MAX) {
      setErrorMsg(`Краткое описание не должно превышать ${SHORT_DESC_MAX} символов`);
      return;
    }
    for (let i = 0; i < stages.length; i++) {
      if (stages[i].title.trim().length > STAGE_TITLE_MAX) {
        setErrorMsg(`Заголовок этапа ${i + 1} не должен превышать ${STAGE_TITLE_MAX} символов`);
        return;
      }
      if (stages[i].description.trim().length > STAGE_DESC_MAX) {
        setErrorMsg(`Описание этапа ${i + 1} не должно превышать ${STAGE_DESC_MAX} символов`);
        return;
      }
    }
    for (let i = 0; i < faq.length; i++) {
      if (faq[i].question.trim().length > FAQ_QUESTION_MAX) {
        setErrorMsg(`Вопрос FAQ ${i + 1} не должен превышать ${FAQ_QUESTION_MAX} символов`);
        return;
      }
      if (faq[i].answer.trim().length > FAQ_ANSWER_MAX) {
        setErrorMsg(`Ответ FAQ ${i + 1} не должен превышать ${FAQ_ANSWER_MAX} символов`);
        return;
      }
    }
    if (mode === 'create') {
      const g = Number(goalAmount);
      if (!Number.isFinite(g) || g < 1000 || g > 100_000_000) {
        setErrorMsg('Целевая сумма должна быть от 1 000 до 100 000 000 ₽');
        return;
      }
    }

    const cleanStages = stages
      .filter((s) => s.title.trim())
      .map((s) => ({ title: s.title.trim(), description: s.description.trim() || null }));
    const cleanFaq = faq
      .filter((f) => f.question.trim() && f.answer.trim())
      .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }));

    try {
      if (mode === 'create') {
        const res = await createMutation.mutateAsync({
          title,
          shortDescription,
          description,
          coverPath,
          goalAmount: Number(goalAmount),
          deadline: new Date(deadline).toISOString(),
          commentsEnabled,
          repliesEnabled,
          images,
          stages: cleanStages,
          faq: cleanFaq,
          ...(draftIdParam ? { draftId: draftIdParam } : {}),
        });
        setDirtyFlag(false);
        navigate(`/projects/${res.project.slug}`);
      } else if (project) {
        await updateMutation.mutateAsync({
          project: {
            title,
            shortDescription,
            description,
            coverPath,
            commentsEnabled,
            repliesEnabled,
            images,
          },
          stages: cleanStages,
          faq: cleanFaq,
        });
        setDirtyFlag(false);
        navigate(`/projects/${project.slug}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Не удалось сохранить проект');
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {mode === 'create'
            ? draftIdParam
              ? 'Редактирование черновика'
              : 'Создание проекта'
            : 'Редактирование проекта'}
        </h1>
        <div className="flex items-center gap-2">
          {mode === 'create' && (
            <Button
              type="button"
              variant="outline"
              className="bg-card"
              onClick={handleSaveDraft}
              disabled={saveDraftMutation.isPending || createMutation.isPending}
            >
              {saveDraftMutation.isPending ? 'Сохранение...' : 'Сохранить черновик'}
            </Button>
          )}
          <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
            {mode === 'create' ? 'Опубликовать проект' : 'Сохранить изменения'}
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-md bg-green-500/10 p-3 text-sm text-green-700">{statusMsg}</div>
      )}
      {errorMsg && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{errorMsg}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Основная информация</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <FieldLabelWithCounter
              label="Название проекта"
              htmlFor="project-title"
              currentLength={title.length}
              maxLength={PROJECT_TITLE_MAX}
            />
            <Input
              id="project-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                markDirty();
              }}
              required
            />
          </div>

          <div className="space-y-1.5">
            <FieldLabelWithCounter
              label="Краткое описание"
              htmlFor="project-short-desc"
              currentLength={shortDescription.length}
              maxLength={SHORT_DESC_MAX}
            />
            <Textarea
              id="project-short-desc"
              value={shortDescription}
              onChange={(e) => {
                setShortDescription(e.target.value);
                markDirty();
              }}
              required
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Цель и срок</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="project-goal">
                Целевая сумма (₽, от 1 000 до 100 000 000)
              </label>
              <FormattedNumberInput
                id="project-goal"
                min={1000}
                max={100000000}
                step={100}
                value={goalAmount}
                onValueChange={(val) => {
                  setGoalAmount(val);
                  markDirty();
                }}
                disabled={mode === 'edit'}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Дата завершения сбора (1–60 дней)</label>
              <Input
                type="datetime-local"
                value={deadline}
                onChange={(e) => {
                  setDeadline(e.target.value);
                  markDirty();
                }}
                disabled={mode === 'edit'}
                required
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Цель и срок нельзя будет изменить после создания проекта.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Медиа</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Обложка проекта</label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
                <ImagePlus className="h-4 w-4" />
                {uploading ? 'Загрузка...' : 'Загрузить обложку'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) =>
                    handleUpload(e.target.files?.[0], 'project_cover', (p) => setCoverPath(p))
                  }
                />
              </label>
              {coverPath && (
                <>
                  <img src={coverPath} alt="Обложка" className="h-16 w-28 rounded object-cover" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setCoverPath(null);
                      markDirty();
                    }}
                  >
                    Удалить
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Галерея проекта (изображения и видео)</label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
                <ImagePlus className="h-4 w-4"/>
                Добавить изображение
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) =>
                    handleUpload(e.target.files?.[0], 'project_image', (p) =>
                      setImages((prev) => [...prev, { filePath: p, mediaType: 'image' }]),
                    )
                  }
                />
              </label>
              <div className="flex flex-1 min-w-[260px] gap-2">
                <Input
                  placeholder="Ссылка на видео (YouTube, Rutube, MP4...)"
                  value={videoUrlInput}
                  onChange={(e) => setVideoUrlInput(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const url = videoUrlInput.trim();
                    if (!url) return;
                    setImages((prev) => [...prev, { filePath: url, mediaType: 'video' }]);
                    setVideoUrlInput('');
                    markDirty();
                  }}
                >
                  <GlobePlus className="h-4 w-4" />
                  Добавить видео
                </Button>
              </div>
            </div>
            {images.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-2">
                {images.map((item, i) => (
                  <div key={i} className="relative h-20 w-28 overflow-hidden rounded border bg-muted">
                    {item.mediaType === 'image' ? (
                      <img
                        src={getThumbUrl(item.filePath)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-1 text-center text-[10px] text-muted-foreground">
                        <Play className="mb-1 h-4 w-4" />
                        <span className="line-clamp-2 break-all">{item.filePath}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setImages(images.filter((_, idx) => idx !== i));
                        markDirty();
                      }}
                      className="absolute right-1 top-1 rounded bg-background/80 p-1 text-xs hover:bg-destructive hover:text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Описание проекта (Markdown)</label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs hover:bg-accent">
                <ImagePlus className="h-3.5 w-3.5" />
                Вставить картинку в описание
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) =>
                    handleUpload(e.target.files?.[0], 'markdown_image', (p) =>
                      setDescription((prev) => `${prev}\n\n![Изображение](${p})\n`),
                    )
                  }
                />
              </label>
            </div>
            <div data-color-mode="light">
              <MDEditor
                value={description}
                onChange={(val) => {
                  setDescription(val ?? '');
                  markDirty();
                }}
                height={500}
              />
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={commentsEnabled}
                onChange={(e) => {
                  setCommentsEnabled(e.target.checked);
                  markDirty();
                }}
              />
              Разрешить комментарии к проекту
            </label>
            {commentsEnabled && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={repliesEnabled}
                  onChange={(e) => {
                    setRepliesEnabled(e.target.checked);
                    markDirty();
                  }}
                />
                Разрешить ответы на комментарии
              </label>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Этапы проекта (не обязательно)</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setStages([...stages, { title: '', description: '' }]);
              markDirty();
            }}
          >
            <Plus className="h-4 w-4" /> Добавить этап
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {stages.length === 0 ? (
            <p className="text-sm text-muted-foreground">Этапы не добавлены.</p>
          ) : (
            stages.map((st, idx) => (
              <div key={idx} className="space-y-2 rounded-lg border p-3">
                <FieldLabelWithCounter
                  label={`Этап ${idx + 1}: заголовок`}
                  currentLength={st.title.length}
                  maxLength={STAGE_TITLE_MAX}
                />
                <div className="flex items-center gap-2">
                  <Input
                    placeholder={`Этап ${idx + 1}: заголовок`}
                    value={st.title}
                    onChange={(e) => {
                      const next = [...stages];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setStages(next);
                      markDirty();
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveItem(stages, idx, -1, setStages)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveItem(stages, idx, 1, setStages)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setStages(stages.filter((_, i) => i !== idx));
                      markDirty();
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="space-y-1">
                  <FieldLabelWithCounter
                    label="Описание этапа (необязательно)"
                    currentLength={st.description.length}
                    maxLength={STAGE_DESC_MAX}
                  />
                  <Textarea
                    placeholder="Описание этапа (необязательно)"
                    value={st.description}
                    onChange={(e) => {
                      const next = [...stages];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setStages(next);
                      markDirty();
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>FAQ (Частые вопросы)</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setFaq([...faq, { question: '', answer: '' }]);
              markDirty();
            }}
          >
            <Plus className="h-4 w-4" /> Добавить вопрос
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {faq.length === 0 ? (
            <p className="text-sm text-muted-foreground">Вопросы не добавлены.</p>
          ) : (
            faq.map((item, idx) => (
              <div key={idx} className="space-y-2 rounded-lg border p-3">
                <FieldLabelWithCounter
                  label={`Вопрос ${idx + 1}`}
                  currentLength={item.question.length}
                  maxLength={FAQ_QUESTION_MAX}
                />
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Вопрос"
                    value={item.question}
                    onChange={(e) => {
                      const next = [...faq];
                      next[idx] = { ...next[idx], question: e.target.value };
                      setFaq(next);
                      markDirty();
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveItem(faq, idx, -1, setFaq)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveItem(faq, idx, 1, setFaq)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setFaq(faq.filter((_, i) => i !== idx));
                      markDirty();
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="space-y-1">
                  <FieldLabelWithCounter
                    label="Ответ"
                    currentLength={item.answer.length}
                    maxLength={FAQ_ANSWER_MAX}
                  />
                  <Textarea
                    placeholder="Ответ"
                    value={item.answer}
                    onChange={(e) => {
                      const next = [...faq];
                      next[idx] = { ...next[idx], answer: e.target.value };
                      setFaq(next);
                      markDirty();
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </form>
  );
}
