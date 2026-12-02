import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, Heart, MessageSquare, Reply, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  type CommentItem,
  useComments,
  useCreateComment,
  useLikeComment,
  useUpdateComment,
} from '@/hooks/useBlogAndComments';
import { ApiError } from '@/lib/api';
import { getThumbUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AchievementPill } from '@/components/AchievementUI';
import { ReportButton } from '@/components/ReportButton';
import { FieldLabelWithCounter } from '@/components/ui/char-counter';

const COMMENT_MAX_LENGTH = 4000;

interface CommentNode extends CommentItem {
  children: CommentNode[];
}

function buildTree(flat: CommentItem[]): CommentNode[] {
  const map = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];

  for (const c of flat) {
    map.set(c.id, { ...c, children: [] });
  }
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export function CommentsSection({
  projectId,
  blogPostId,
  commentsEnabled,
  repliesEnabled,
  publicationStatus,
  borderless = false,
  headerExtra,
}: {
  projectId: string;
  blogPostId?: string;
  commentsEnabled: boolean;
  repliesEnabled: boolean;
  publicationStatus: string;
  borderless?: boolean;
  headerExtra?: React.ReactNode;
}) {
  const { user } = useAuth();
  const { data, isLoading } = useComments(blogPostId ? { blogPostId } : { projectId });
  const createMutation = useCreateComment({ projectId, blogPostId });
  const updateMutation = useUpdateComment({ projectId, blogPostId });
  const likeMutation = useLikeComment({ projectId, blogPostId });

  const [newContent, setNewContent] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const tree = useMemo(() => buildTree(data?.comments ?? []), [data?.comments]);

  const canAttemptComment =
    Boolean(user) && !user!.isBanned && commentsEnabled && publicationStatus !== 'blocked';

  const handleCreate = async (e: React.FormEvent, parentId: string | null = null) => {
    e.preventDefault();
    setErrMsg(null);
    const content = parentId ? replyContent : newContent;
    if (!content.trim()) return;
    if (content.trim().length > COMMENT_MAX_LENGTH) {
      setErrMsg(`Комментарий не должен превышать ${COMMENT_MAX_LENGTH} символов`);
      return;
    }

    try {
      await createMutation.mutateAsync({ content, parentId });
      if (parentId) {
        setReplyToId(null);
        setReplyContent('');
      } else {
        setNewContent('');
      }
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Не удалось отправить комментарий');
    }
  };

  const renderNode = (node: CommentNode, depth = 0) => {
    const isEditing = editingId === node.id;
    const isReplying = replyToId === node.id;

    return (
      <div
        key={node.id}
        className={depth > 0 ? 'mt-3 border-l-2 pl-4' : 'rounded-lg border bg-white p-3'}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2">
            {node.author.username ? (
              <Link
                to={`/users/${node.author.username}`}
                className="inline-flex flex-wrap items-center gap-2 rounded-md py-0.5 pr-1.5 transition-colors hover:bg-accent/60"
              >
                {node.author.avatarPath ? (
                  <img
                    src={getThumbUrl(node.author.avatarPath)}
                    alt=""
                    className="h-6 w-6 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
                    <User className="h-3.5 w-3.5" />
                  </span>
                )}
                <span className="font-semibold text-foreground">
                  {node.author.displayName || node.author.username}
                </span>
                {node.author.showcase?.map((ach) => (
                  <AchievementPill
                    key={ach.id}
                    title={ach.title}
                    description={ach.description}
                    iconName={ach.iconName}
                    colorKey={ach.colorKey}
                    tier={ach.tier}
                  />
                ))}
              </Link>
            ) : (
              <div className="inline-flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
                  <User className="h-3.5 w-3.5" />
                </span>
                <span className="font-semibold text-muted-foreground">
                  {node.author.displayName}
                </span>
              </div>
            )}
            <span>{new Date(node.createdAt).toLocaleString('ru-RU')}</span>
            {node.editedAt && <span>(ред.)</span>}
            {node.isHidden && <Badge variant="secondary">Скрыт модератором</Badge>}
          </div>
        </div>

        {isEditing ? (
          <div className="mt-2 space-y-2">
            <FieldLabelWithCounter
              label="Редактирование комментария"
              currentLength={editContent.length}
              maxLength={COMMENT_MAX_LENGTH}
            />
            <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} />
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={updateMutation.isPending}
                onClick={async () => {
                  setErrMsg(null);
                  if (editContent.trim().length > COMMENT_MAX_LENGTH) {
                    setErrMsg(`Комментарий не должен превышать ${COMMENT_MAX_LENGTH} символов`);
                    return;
                  }
                  try {
                    await updateMutation.mutateAsync({ id: node.id, content: editContent });
                    setEditingId(null);
                  } catch (err) {
                    setErrMsg(err instanceof ApiError ? err.message : 'Ошибка редактирования');
                  }
                }}
              >
                Сохранить
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                Отмена
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-1.5 whitespace-pre-wrap text-sm">{node.content}</p>
        )}

        <div className="mt-2 flex items-center gap-3 text-xs">
          <button
            type="button"
            disabled={!user || likeMutation.isPending}
            onClick={() => likeMutation.mutate(node.id)}
            className={`inline-flex items-center gap-1 ${
              node.isLiked ? 'font-semibold text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            {node.likesCount}
          </button>

          {canAttemptComment && repliesEnabled && (
            <button
              type="button"
              onClick={() => {
                setReplyToId(isReplying ? null : node.id);
                setReplyContent('');
              }}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <Reply className="h-3.5 w-3.5" /> Ответить
            </button>
          )}

          {node.canEdit && !isEditing && (
            <button
              type="button"
              onClick={() => {
                setEditingId(node.id);
                setEditContent(node.content);
              }}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <Edit2 className="h-3.5 w-3.5" /> Редактировать
            </button>
          )}

          {user && node.author.id !== user.id && !node.isHidden && (
            <ReportButton targetType="comment" targetId={node.id} compact />
          )}
        </div>

        {isReplying && (
          <form onSubmit={(e) => handleCreate(e, node.id)} className="mt-3 space-y-2">
            <FieldLabelWithCounter
              label="Ответ на комментарий"
              currentLength={replyContent.length}
              maxLength={COMMENT_MAX_LENGTH}
            />
            <Textarea
              placeholder="Ваш ответ..."
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
            />
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={createMutation.isPending}>
                Отправить ответ
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setReplyToId(null)}
              >
                Отмена
              </Button>
            </div>
          </form>
        )}

        {node.children.length > 0 && (
          <div className="space-y-2">{node.children.map((ch) => renderNode(ch, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <Card className={borderless ? 'border-0 bg-transparent shadow-none' : undefined}>
      <CardHeader className={borderless ? 'px-0 pt-0' : undefined}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageSquare className="h-5 w-5" />
            Комментарии ({data?.comments.length ?? 0})
          </CardTitle>
          {headerExtra}
        </div>
      </CardHeader>
      <CardContent className={borderless ? 'space-y-4 px-0 pb-0' : 'space-y-4'}>
        {!commentsEnabled ? (
          <p className="text-sm text-muted-foreground">Автор отключил комментарии.</p>
        ) : publicationStatus === 'blocked' ? (
          <p className="text-sm text-muted-foreground">
            Новые комментарии в заблокированном проекте закрыты.
          </p>
        ) : user && !user.isBanned ? (
          <form onSubmit={(e) => handleCreate(e, null)} className="space-y-2">
            <FieldLabelWithCounter
              label="Ваш комментарий"
              currentLength={newContent.length}
              maxLength={COMMENT_MAX_LENGTH}
            />
            <Textarea
              placeholder="Написать комментарий..."
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              className="bg-white"
            />
            {errMsg && <p className="text-xs text-destructive">{errMsg}</p>}
            <Button type="submit" size="sm" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Отправка...' : 'Отправить'}
            </Button>
          </form>
        ) : !user ? (
          <p className="text-sm text-muted-foreground">
            <Link to="/login" className="underline">
              Войдите
            </Link>
            , чтобы оставлять комментарии.
          </p>
        ) : null}

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Загрузка комментариев...</p>
        ) : tree.length === 0 ? (
          <p className="text-sm text-muted-foreground">Комментариев пока нет.</p>
        ) : (
          <div className="space-y-3">{tree.map((node) => renderNode(node, 0))}</div>
        )}
      </CardContent>
    </Card>
  );
}
