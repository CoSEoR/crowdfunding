import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import MDEditor from '@uiw/react-md-editor';
import { Edit, Heart } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  useBlogPost,
  useLikeBlogPost,
  useUpdateBlogPost,
} from '@/hooks/useBlogAndComments';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MarkdownContent } from '@/components/MarkdownContent';
import { CommentsSection } from '@/components/CommentsSection';
import { FieldLabelWithCounter } from '@/components/ui/char-counter';

const POST_TITLE_MAX_LENGTH = 250;

export function BlogPostPage() {
  const { slug, postSlug } = useParams<{ slug: string; postSlug: string }>();
  const { user } = useAuth();
  const { data, isLoading, error } = useBlogPost(slug, postSlug);
  const likeMutation = useLikeBlogPost(slug ?? '', postSlug ?? '');
  const updateMutation = useUpdateBlogPost(slug ?? '', postSlug ?? '');

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editErr, setEditErr] = useState<string | null>(null);

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Загрузка публикации...</div>;
  }

  if (error || !data) {
    return (
      <div className="py-12 text-center text-destructive">
        {error instanceof ApiError ? error.message : 'Публикация не найдена'}
      </div>
    );
  }

  const { project, post } = data;
  const isAuthor = Boolean(user) && user!.id === project.authorId && !user!.isBanned;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Link to={`/projects/${project.slug}`} className="hover:underline">
            {project.title}
          </Link>
          <span>/</span>
          <Link to={`/projects/${project.slug}/blog`} className="hover:underline">
            Блог
          </Link>
        </div>
        {isAuthor && project.publicationStatus !== 'blocked' && (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => {
              setEditing((v) => !v);
              setEditTitle(post.title);
              setEditContent(post.content);
            }}
          >
            <Edit className="h-3.5 w-3.5" /> Редактировать
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            {post.isPinned && <Badge>Закреплено</Badge>}
            <CardTitle className="text-2xl">{post.title}</CardTitle>
          </div>
          <div className="text-xs text-muted-foreground">
            Опубликовано {new Date(post.createdAt).toLocaleString('ru-RU')}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {editing ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <FieldLabelWithCounter
                  label="Заголовок публикации"
                  currentLength={editTitle.length}
                  maxLength={POST_TITLE_MAX_LENGTH}
                />
                <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              </div>
              <div data-color-mode="light">
                <MDEditor value={editContent} onChange={(val) => setEditContent(val ?? '')} height={280} />
              </div>
              {editErr && <p className="text-xs text-destructive">{editErr}</p>}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={updateMutation.isPending}
                  onClick={async () => {
                    setEditErr(null);
                    if (editTitle.trim().length < 2) {
                      setEditErr('Заголовок публикации должен содержать минимум 2 символа');
                      return;
                    }
                    if (editTitle.trim().length > POST_TITLE_MAX_LENGTH) {
                      setEditErr(`Заголовок публикации не должен превышать ${POST_TITLE_MAX_LENGTH} символов`);
                      return;
                    }
                    try {
                      await updateMutation.mutateAsync({
                        postId: post.id,
                        payload: { title: editTitle, content: editContent },
                      });
                      setEditing(false);
                    } catch (err) {
                      setEditErr(err instanceof ApiError ? err.message : 'Не удалось сохранить публикацию');
                    }
                  }}
                >
                  Сохранить
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                  Отмена
                </Button>
              </div>
            </div>
          ) : (
            <MarkdownContent content={post.content} />
          )}

          <div className="border-t pt-3">
            <Button
              size="sm"
              variant={post.isLiked ? 'default' : 'outline'}
              disabled={!user || likeMutation.isPending}
              onClick={() => likeMutation.mutate(post.id)}
              className="gap-1.5"
            >
              <Heart className="h-4 w-4" />
              Нравится ({post.likesCount})
            </Button>
          </div>
        </CardContent>
      </Card>

      <CommentsSection
        projectId={project.id}
        blogPostId={post.id}
        commentsEnabled={project.commentsEnabled}
        repliesEnabled={project.repliesEnabled}
        publicationStatus={project.publicationStatus}
      />
    </div>
  );
}
