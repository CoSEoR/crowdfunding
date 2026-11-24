import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export interface AchievementItem {
  id: string;
  code: string;
  title: string;
  description: string;
  category: string;
  tier: number;
  iconName: string;
  colorKey: string;
  awarded: boolean;
  awardedAt: string | null;
  inShowcase: boolean;
  progressPercent: number;
  currentValue: number;
  threshold: number;
  conditionType: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  entityType: string;
  entityId: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  link?: string | null;
}

export function useMyAchievements(enabled = true) {
  return useQuery({
    queryKey: ['achievements', 'me'],
    queryFn: () => apiFetch<{ achievements: AchievementItem[] }>('/api/achievements/me'),
    enabled,
  });
}

export function useUpdateShowcase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (achievementIds: string[]) =>
      apiFetch<{ showcaseIds: string[] }>('/api/achievements/showcase', {
        method: 'PUT',
        body: JSON.stringify({ achievementIds }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['achievements', 'me'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiFetch<{
        notifications: NotificationItem[];
        unreadCount: number;
        moderationTargetsCount: number;
      }>('/api/notifications'),
    enabled,
    refetchInterval: 15_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch('/api/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useToggleProjectCommentNotifications(projectId: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentsDisabled: boolean) =>
      apiFetch(`/api/projects/${projectId}/notification-settings`, {
        method: 'PATCH',
        body: JSON.stringify({ commentsDisabled }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
    },
  });
}
