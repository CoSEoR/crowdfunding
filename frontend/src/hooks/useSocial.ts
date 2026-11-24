import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export interface FeedPost {
  id: string;
  title: string;
  slug: string;
  content: string;
  isPinned: boolean;
  likesCount: number;
  commentsCount: number;
  isLiked?: boolean;
  createdAt: string;
  project: {
    id: string;
    title: string;
    slug: string;
    author: {
      id: string;
      username: string;
      displayName: string | null;
      avatarPath: string | null;
    };
  };
}

export function useToggleProjectFollow(projectId: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ following: boolean }>(`/api/projects/${projectId}/follow`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

export function useToggleBookmark(projectId: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ bookmarked: boolean }>(`/api/projects/${projectId}/bookmark`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
    },
  });
}

export function useToggleUserFollow(userId: string, username: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ following: boolean }>(`/api/users/${userId}/follow`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', username] });
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

export function useFeed(page = 1, enabled = true) {
  return useQuery({
    queryKey: ['feed', page],
    queryFn: () =>
      apiFetch<{
        items: FeedPost[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      }>(`/api/feed?page=${page}`),
    enabled,
  });
}
