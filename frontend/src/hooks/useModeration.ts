import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export interface ModerationQueueItem {
  targetType: 'project' | 'user' | 'comment';
  targetId: string;
  uniqueReportersCount: number;
  latestCreatedAt: string;
  statuses: string[];
  target: Record<string, unknown> | null;
  reports: Array<{
    id: string;
    reason: string;
    status: string;
    createdAt: string;
    reporter: { username: string; displayName: string | null };
  }>;
}

export function useCreateReport() {
  return useMutation({
    mutationFn: (payload: {
      targetType: 'project' | 'user' | 'comment';
      targetId: string;
      reason: string;
    }) =>
      apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  });
}

export function useModerationQueue(statusFilter = 'active', enabled = true) {
  return useQuery({
    queryKey: ['moderation', 'queue', statusFilter],
    queryFn: () =>
      apiFetch<{ items: ModerationQueueItem[] }>(
        `/api/moderation/queue?status=${statusFilter}`,
      ),
    enabled,
  });
}

export function useModerationActions(enabled = true) {
  return useQuery({
    queryKey: ['moderation', 'actions'],
    queryFn: () =>
      apiFetch<{
        actions: Array<{
          id: string;
          actionType: string;
          reason: string;
          createdAt: string;
          moderator: { username: string; displayName: string | null };
          project: { id: string; title: string; slug: string } | null;
          targetUser: { id: string; username: string; displayName: string | null } | null;
          comment: { id: string; content: string } | null;
        }>;
      }>('/api/moderation/actions'),
    enabled,
  });
}

export function useUpdateTargetReportStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      targetType: 'project' | 'user' | 'comment';
      targetId: string;
      status: 'in_review' | 'accepted' | 'rejected';
    }) =>
      apiFetch('/api/moderation/targets/status', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['moderation'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useBlockProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/api/moderation/projects/${id}/block`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['moderation'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useBanUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/api/moderation/users/${id}/ban`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['moderation'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useUnbanUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/moderation/users/${id}/unban`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['moderation'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useWarnUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/api/moderation/users/${id}/warn`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['moderation'] });
    },
  });
}

export function useHideComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/api/moderation/comments/${id}/hide`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['moderation'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['comments'] });
    },
  });
}

export function useAdminUsers(q: string, enabled = true) {
  return useQuery({
    queryKey: ['admin', 'users', q],
    queryFn: () =>
      apiFetch<{
        users: Array<{
          id: string;
          email: string;
          username: string;
          displayName: string | null;
          isBanned: boolean;
          createdAt: string;
          roles: string[];
        }>;
      }>(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`),
    enabled,
  });
}

export function useToggleModerator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isModerator }: { id: string; isModerator: boolean }) =>
      apiFetch(`/api/admin/users/${id}/moderator`, {
        method: 'POST',
        body: JSON.stringify({ isModerator }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}
