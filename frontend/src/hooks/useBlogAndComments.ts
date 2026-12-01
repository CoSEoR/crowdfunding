import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export interface BlogPostItem {
  id: string;
  projectId: string;
  title: string;
  slug: string;
  content: string;
  isPinned: boolean;
  likesCount: number;
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
  isLiked?: boolean;
}

export interface CommentItem {
  id: string;
  projectId: string;
  blogPostId: string | null;
  parentId: string | null;
  content: string;
  isHidden: boolean;
  hiddenReason: string | null;
  likesCount: number;
  isLiked: boolean;
  editedAt: string | null;
  canEdit: boolean;
  createdAt: string;
  author: {
    id: string | null;
    username: string | null;
    displayName: string | null;
    avatarPath: string | null;
    isBanned: boolean;
    showcase?: Array<{
      id: string;
      title: string;
      description: string;
      iconName: string;
      colorKey: string;
      tier: number;
    }>;
  };
}

export function useProjectBlog(slug: string | undefined) {
  return useQuery({
    queryKey: ['blog', 'project', slug],
    queryFn: () =>
      apiFetch<{
        project: { id: string; title: string; slug: string; authorId: string; publicationStatus: string };
        posts: BlogPostItem[];
      }>(`/api/projects/${slug}/blog`),
    enabled: Boolean(slug),
  });
}

export function useBlogPost(slug: string | undefined, postSlug: string | undefined) {
  return useQuery({
    queryKey: ['blog', 'post', slug, postSlug],
    queryFn: () =>
      apiFetch<{
        project: {
          id: string;
          title: string;
          slug: string;
          authorId: string;
          publicationStatus: string;
          fundingStatus: string;
          commentsEnabled: boolean;
          repliesEnabled: boolean;
        };
        post: BlogPostItem;
      }>(`/api/projects/${slug}/blog/${postSlug}`),
    enabled: Boolean(slug && postSlug),
  });
}

export function useCreateBlogPost(projectId: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { title: string; content: string; isPinned?: boolean }) =>
      apiFetch<{ post: BlogPostItem }>(`/api/projects/${projectId}/blog`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog', 'project', slug] });
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
    },
  });
}

export function useUpdateBlogPost(slug: string, postSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, payload }: { postId: string; payload: { title?: string; content?: string } }) =>
      apiFetch<{ post: BlogPostItem }>(`/api/blog/${postId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog', 'post', slug, postSlug] });
      queryClient.invalidateQueries({ queryKey: ['blog', 'project', slug] });
    },
  });
}

export function useDeleteBlogPost(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => apiFetch(`/api/blog/${postId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog', 'project', slug] });
    },
  });
}

export function usePinBlogPost(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => apiFetch(`/api/blog/${postId}/pin`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog', 'project', slug] });
    },
  });
}

export function useLikeBlogPost(slug: string, postSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) =>
      apiFetch<{ liked: boolean; likesCount: number }>(`/api/blog/${postId}/like`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blog', 'post', slug, postSlug] });
      queryClient.invalidateQueries({ queryKey: ['blog', 'project', slug] });
    },
  });
}

export function useComments(target: { projectId?: string; blogPostId?: string }) {
  const key = target.blogPostId
    ? ['comments', 'post', target.blogPostId]
    : ['comments', 'project', target.projectId];
  const url = target.blogPostId
    ? `/api/blog/${target.blogPostId}/comments`
    : `/api/projects/${target.projectId}/comments`;

  return useQuery({
    queryKey: key,
    queryFn: () => apiFetch<{ comments: CommentItem[] }>(url),
    enabled: Boolean(target.projectId || target.blogPostId),
  });
}

export function useCreateComment(target: { projectId: string; blogPostId?: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { content: string; parentId?: string | null }) =>
      apiFetch('/api/comments', {
        method: 'POST',
        body: JSON.stringify({
          projectId: target.projectId,
          blogPostId: target.blogPostId ?? null,
          parentId: payload.parentId ?? null,
          content: payload.content,
        }),
      }),
    onSuccess: () => {
      const key = target.blogPostId
        ? ['comments', 'post', target.blogPostId]
        : ['comments', 'project', target.projectId];
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useUpdateComment(target: { projectId: string; blogPostId?: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) =>
      apiFetch(`/api/comments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ content }),
      }),
    onSuccess: () => {
      const key = target.blogPostId
        ? ['comments', 'post', target.blogPostId]
        : ['comments', 'project', target.projectId];
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useLikeComment(target: { projectId: string; blogPostId?: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/comments/${id}/like`, { method: 'POST' }),
    onSuccess: () => {
      const key = target.blogPostId
        ? ['comments', 'post', target.blogPostId]
        : ['comments', 'project', target.projectId];
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
