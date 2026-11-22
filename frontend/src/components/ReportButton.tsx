import { Flag } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useCreateReport } from '@/hooks/useModeration';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';

export function ReportButton({
  targetType,
  targetId,
  compact = false,
}: {
  targetType: 'project' | 'user' | 'comment';
  targetId: string;
  compact?: boolean;
}) {
  const { user } = useAuth();
  const reportMutation = useCreateReport();

  if (!user || user.isBanned) return null;

  const handleReport = async () => {
    const reason = window.prompt('Укажите причину жалобы (минимум 5 символов):');
    if (!reason || reason.trim().length < 5) return;

    try {
      await reportMutation.mutateAsync({
        targetType,
        targetId,
        reason: reason.trim(),
      });
      window.alert('Жалоба отправлена модераторам.');
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : 'Не удалось отправить жалобу');
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleReport}
        disabled={reportMutation.isPending}
        className="inline-flex items-center gap-1 text-muted-foreground hover:text-destructive"
      >
        <Flag className="h-3.5 w-3.5" /> Пожаловаться
      </button>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={handleReport}
      disabled={reportMutation.isPending}
      className="gap-1.5 text-muted-foreground hover:text-destructive"
    >
      <Flag className="h-4 w-4" />
      Пожаловаться
    </Button>
  );
}
