import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Clock, User, Users } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import type { ProjectSummary } from '@/hooks/useProjects';
import { getThumbUrl } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export function formatMoney(val: string | number) {
  return `${Math.round(Number(val)).toLocaleString('ru-RU')} ₽`;
}

export function getTimeLeftLabel(deadlineIso: string, fundingStatus: string) {
  if (fundingStatus === 'successful') return 'Сбор успешен';
  if (fundingStatus === 'failed') return 'Сбор не завершён успешно';

  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Срок истёк';

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `Осталось ${Math.max(1, hours)} ч.`;
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `Осталось ${days} дн.`;
}

export function ProjectCard({
  project,
  compact = false,
}: {
  project: ProjectSummary;
  compact?: boolean;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isHomePage = useLocation().pathname === '/';
  const collected = Number(project.collectedAmount);
  const goal = Number(project.goalAmount);
  const pct = goal > 0 ? Math.round((collected / goal) * 100) : 0;
  const barWidth = Math.min(100, Math.max(0, pct));
  const authorName = project.author.displayName || project.author.username;
  const isOwner = Boolean(
    user && (user.id === project.author.id || user.username === project.author.username),
  );

  return (
    <Card
      onClick={!compact ? () => navigate(`/projects/${project.slug}`) : undefined}
      className={`flex flex-col overflow-hidden transition-shadow ${
        !compact ? 'cursor-pointer hover:shadow-md' : ''
      }`}
    >
      <div className="aspect-[16/9] w-full shrink-0 overflow-hidden bg-muted">
        {project.coverPath ? (
          <img
            src={getThumbUrl(project.coverPath)}
            alt={project.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
            Без обложки
          </div>
        )}
      </div>

      <CardContent className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            {compact ? (
              <span className="line-clamp-2 font-semibold leading-snug">{project.title}</span>
            ) : (
              <Link
                to={`/projects/${project.slug}`}
                onClick={(e) => e.stopPropagation()}
                className="line-clamp-2 font-semibold leading-snug hover:underline"
              >
                {project.title}
              </Link>
            )}
            {project.fundingStatus !== 'active' && (
              <Badge
                variant={project.fundingStatus === 'successful' ? 'default' : 'secondary'}
                className="shrink-0"
              >
                {project.fundingStatus === 'successful' ? 'Успех' : 'Завершён'}
              </Badge>
            )}
          </div>

          {!compact && (
            <p className="line-clamp-2 text-xs text-muted-foreground">{project.shortDescription}</p>
          )}

          {compact ? (
            <div className="flex items-center gap-2 pt-0.5 text-xs text-muted-foreground">
              {project.author.avatarPath ? (
                <img
                  src={getThumbUrl(project.author.avatarPath)}
                  alt=""
                  className="h-6 w-6 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
                  <User className="h-3.5 w-3.5" />
                </span>
              )}
              <span className="truncate">{authorName}</span>
            </div>
          ) : isOwner ? (
            <div className="py-1">
              <span className="inline-flex items-center rounded-full bg-[#fdece7] px-2.5 py-0.5 text-xs font-medium text-[#4f000b]">
                Мой проект
              </span>
            </div>
          ) : (
            <Link
              to={`/users/${project.author.username}`}
              onClick={(e) => e.stopPropagation()}
              className="flex w-full items-center gap-2 rounded-md py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {project.author.avatarPath ? (
                <img
                  src={getThumbUrl(project.author.avatarPath)}
                  alt=""
                  className="h-6 w-6 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
                  <User className="h-3.5 w-3.5" />
                </span>
              )}
              <span className="truncate font-medium">{authorName}</span>
            </Link>
          )}
        </div>

        <div className="space-y-2 pt-2">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={
                isHomePage
                  ? 'h-full bg-gradient-to-r from-[#4f000b] to-[#720026] transition-all'
                  : 'h-full bg-[#4f000b] transition-all'
              }
              style={{ width: `${barWidth}%` }}
            />
          </div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold">{formatMoney(collected)}</span>
            <span className="text-muted-foreground">
              {pct}% из {formatMoney(goal)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {project.supportersCount}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {getTimeLeftLabel(project.deadline, project.fundingStatus)}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
