import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import MDEditor from '@uiw/react-md-editor';
import { Heart, MessageSquare, Pin, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  useCreateBlogPost,
  useDeleteBlogPost,
  usePinBlogPost,
  useProjectBlog,
} from '@/hooks/useBlogAndComments';
import { uploadImageFile } from '@/hooks/useProjects';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FieldLabelWithCounter } from '@/components/ui/char-counter';
import { useDialog } from '@/components/ui/dialog-provider';

const POST_TITLE_MAX_LENGTH = 250;

export function ProjectBlogPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const dialog = useDialog();
  const { data, isLoading, error } = useProjectBlog(slug);

  const project = data?.project;
  const createMutation = useCreateBlogPost(project?.id ?? '', slug ?? '');
  const deleteMutation = useDeleteBlogPost(slug ?? '');
  const pinMutation = usePinBlogPost(slug ?? '');

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка блога...</div>;
  }

  if (error || !project) {
    return (
      <div className="py-12 text-center text-destructive">
        {error instanceof ApiError ? error.message : 'Блог проекта недоступен'}
      </div>
    );
  }

  const isAuthor = Boolean(user) && user!.id === project.authorId && !user!.isBanned;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    if (title.trim().length < 2) {
      setErrMsg('Заголовок публикации должен содержать минимум 2 символа');
      return;
    }
    if (title.trim().length > POST_TITLE_MAX_LENGTH) {
      setErrMsg(`Заголовок публикации не должен превышать ${POST_TITLE_MAX_LENGTH} символов`);
      return;
    }
    try {
      await createMutation.mutateAsync({ title, content, isPinned });
      setTitle('');
      setContent('');
      setIsPinned(false);
      setShowForm(false);
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Не удалось создать публикацию');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/projects/${project.slug}`} className="text-sm text-muted-foreground hover:underline">
            ← Вернуться к проекту «{project.title}»
          </Link>
          <h1 className="mt-1 text-2xl font-bold">Блог проекта</h1>
        </div>
        {isAuthor && project.publicationStatus !== 'blocked' && (
          <Button onClick={() => setShowForm((v) => !v)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Новая публикация
          </Button>
        )}
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Создать публикацию</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <FieldLabelWithCounter
                  label="Заголовок публикации"
                  htmlFor="blog-post-title"
                  currentLength={title.length}
                  maxLength={POST_TITLE_MAX_LENGTH}
                />
                <Input
                  id="blog-post-title"
                  placeholder="Заголовок публикации"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <div className="flex justify-end">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 text-xs hover:bg-accent">
                    <Upload className="h-3.5 w-3.5" /> Вставить изображение
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setErrMsg(null);
                        try {
                          const res = await uploadImageFile(f, 'markdown_image');
                          setContent((prev) => `${prev}\n\n![Изображение](${res.file.filePath})\n`);
                        } catch (err) {
                          setErrMsg(
                            err instanceof ApiError ? err.message : 'Не удалось загрузить изображение',
                          );
                        }
                      }}
                    />
                  </label>
                </div>
                <div data-color-mode="light">
                  <MDEditor value={content} onChange={(val) => setContent(val ?? '')} height={260} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                />
                Закрепить публикацию вверху блога
              </label>
              {errMsg && <p className="text-xs text-destructive">{errMsg}</p>}
              <Button type="submit" disabled={createMutation.isPending}>
                Опубликовать
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {data.posts.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            В блоге проекта пока нет публикаций.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {data.posts.map((post) => (
            <Card key={post.id}>
              <CardContent className="flex items-start justify-between gap-4 p-5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    {post.isPinned && <Badge>Закреплено</Badge>}
                    <Link
                      to={`/projects/${project.slug}/blog/${post.slug}`}
                      className="text-lg font-semibold hover:underline"
                    >
                      {post.title}
                    </Link>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>{new Date(post.createdAt).toLocaleString('ru-RU')}</span>
                    <span className="flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5" /> {post.likesCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5" /> {post.commentsCount}
                    </span>
                  </div>
                </div>

                {isAuthor && project.publicationStatus !== 'blocked' && (
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant={post.isPinned ? 'default' : 'ghost'}
                      title={post.isPinned ? 'Открепить' : 'Закрепить'}
                      onClick={() => pinMutation.mutate(post.id)}
                    >
                      <Pin className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Удалить публикацию"
                      onClick={async () => {
                        if (await dialog.confirm(`Удалить публикацию «${post.title}»?`, { destructive: true, confirmText: 'Удалить' })) {
                          deleteMutation.mutate(post.id);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
