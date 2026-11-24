import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
  isBanned: boolean;
  roles: string[];
}

export interface UserSettings {
  userId: string;
  supportedProjectsPublic: boolean;
  achievementsHidden: boolean;
  allProjectCommentNotificationsDisabled: boolean;
}

export function useCheckUsername() {
  return useMutation({
    mutationFn: (username: string) =>
      apiFetch<{ available: boolean; reason: string | null; message: string }>(
        `/api/auth/username-available?username=${encodeURIComponent(username)}`,
      ),
  });
}

export function useAuth() {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () =>
      apiFetch<{ user: AuthUser | null; settings?: UserSettings | null }>('/api/auth/me'),
    staleTime: 60_000,
  });

  const loginMutation = useMutation({
    mutationFn: (payload: { identifier: string; password: string }) =>
      apiFetch<{ user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['auth', 'me'], { user: data.user });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  const registerMutation = useMutation({
    mutationFn: (payload: {
      email: string;
      username: string;
      displayName?: string;
      password: string;
    }) =>
      apiFetch<{ user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['auth', 'me'], { user: data.user });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.setQueryData(['auth', 'me'], { user: null });
      queryClient.invalidateQueries();
    },
  });

  return {
    user: meQuery.data?.user ?? null,
    settings: meQuery.data?.settings ?? null,
    isLoading: meQuery.isLoading,
    login: loginMutation,
    register: registerMutation,
    logout: logoutMutation,
  };
}
