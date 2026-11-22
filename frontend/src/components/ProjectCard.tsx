import { Link } from 'react-router-dom';
import { Clock, Users } from 'lucide-react';
import type { ProjectSummary } from '@/hooks/useProjects';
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

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const collected = Number(project.collectedAmount);
  const goal = Number(project.goalAmount);
  const pct = goal > 0 ? Math.round((collected / goal) * 100) : 0;
  const barWidth = Math.min(100, Math.max(0, pct));

  return (
    <Card className="flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <Link to={`/projects/${project.slug}`} className="block aspect-video bg-muted">
        {project.coverPath ? (
          <img
            src={project.coverPath}
            alt={project.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
            Без обложки
          </div>
        )}
      </Link>
      <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/projects/${project.slug}`}
              className="line-clamp-2 font-semibold leading-snug hover:underline"
            >
              {project.title}
            </Link>
            {project.fundingStatus !== 'active' && (
              <Badge
                variant={project.fundingStatus === 'successful' ? 'default' : 'secondary'}
                className="shrink-0"
              >
                {project.fundingStatus === 'successful' ? 'Успех' : 'Завершён'}
              </Badge>
            )}
          </div>
          <p className="line-clamp-2 text-xs text-muted-foreground">{project.shortDescription}</p>
          <p className="text-xs text-muted-foreground">
            Автор:{' '}
            <Link to={`/users/${project.author.username}`} className="hover:underline">
              {project.author.displayName || project.author.username}
            </Link>
          </p>
        </div>

        <div className="space-y-2 pt-2">
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div className="h-full bg-primary transition-all" style={{ width: `${barWidth}%` }} />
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
