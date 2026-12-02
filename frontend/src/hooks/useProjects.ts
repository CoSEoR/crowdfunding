import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api';

export interface ProjectSummary {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  coverPath: string | null;
  goalAmount: string;
  collectedAmount: string;
  supportersCount: number;
  deadline: string;
  fundingStatus: 'active' | 'successful' | 'failed';
  author: {
    id?: string;
    username: string;
    displayName: string | null;
    avatarPath?: string | null;
  };
}

export interface ProjectDetail extends ProjectSummary {
  authorId: string;
  description: string;
  publicationStatus: 'published' | 'blocked';
  closedReason: 'author' | 'deadline' | null;
  commentsEnabled: boolean;
  repliesEnabled: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string | null;
    avatarPath: string | null;
    bio: string | null;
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
  images: Array<{ id: string; filePath: string; mediaType: 'image' | 'video'; position: number }>;
  stages: Array<{ id: string; title: string; description: string | null; position: number }>;
  faq: Array<{ id: string; question: string; answer: string; position: number }>;
  rewardItems: Array<{
    id: string;
    title: string;
    description: string | null;
    imagePath: string | null;
    price: string;
    quantityLimit: number | null;
    quantityOrdered: number;
    isActive: boolean;
    uniqueBuyersCount: number;
    viewerHasOrdered?: boolean;
  }>;
  _count: { followers: number; blogPosts: number };
  viewerState: {
    isAuthor: boolean;
    isStaff: boolean;
    isFollowing: boolean;
    isBookmarked: boolean;
    isSupporter: boolean;
    commentsNotificationsDisabled?: boolean;
  };
}

export interface CatalogFilters {
  q?: string;
  sort?: string;
  status?: string[];
  progress?: string[];
  goalMin?: string;
  goalMax?: string;
  collectedMin?: string;
  collectedMax?: string;
  page?: number;
}

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_UPLOAD_SIZE_MESSAGE =
  'Файл слишком большой. Максимальный размер изображения — 10 МБ.';

export async function uploadImageFile(
  file: File,
  purpose: 'avatar' | 'project_cover' | 'project_image' | 'reward_image' | 'markdown_image',
) {
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new ApiError(413, 'FILE_TOO_LARGE', MAX_UPLOAD_SIZE_MESSAGE);
  }
  const formData = new FormData();
  formData.append('file', file);
  formData.append('purpose', purpose);
  return apiFetch<{ file: { id: string; filePath: string; purpose: string } }>(
    '/api/files/upload',
    {
      method: 'POST',
      body: formData,
    },
  );
}

export function useHomeProjects() {
  return useQuery({
    queryKey: ['projects', 'home'],
    queryFn: () =>
      apiFetch<{ popular: ProjectSummary[]; random: ProjectSummary[] }>('/api/projects/home'),
  });
}

export interface CatalogAuthor {
  id: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
  showcase: Array<{
    id: string;
    title: string;
    description: string;
    iconName: string;
    colorKey: string;
    tier: number;
  }>;
}

export function useCatalogProjects(filters: CatalogFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.status && filters.status.length > 0) params.set('status', filters.status.join(','));
  if (filters.progress && filters.progress.length > 0)
    params.set('progress', filters.progress.join(','));
  if (filters.goalMin) params.set('goalMin', filters.goalMin);
  if (filters.goalMax) params.set('goalMax', filters.goalMax);
  if (filters.collectedMin) params.set('collectedMin', filters.collectedMin);
  if (filters.collectedMax) params.set('collectedMax', filters.collectedMax);
  if (filters.page) params.set('page', String(filters.page));

  const qs = params.toString();
  return useQuery({
    queryKey: ['projects', 'catalog', qs],
    queryFn: () =>
      apiFetch<{
        items: ProjectSummary[];
        authors?: CatalogAuthor[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      }>(`/api/projects${qs ? `?${qs}` : ''}`),
  });
}

export function useProjectDetail(slug: string | undefined) {
  return useQuery({
    queryKey: ['projects', 'detail', slug],
    queryFn: () => apiFetch<{ project: ProjectDetail }>(`/api/projects/${slug}`),
    enabled: Boolean(slug),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch<{ project: { id: string; slug: string } }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useUpdateProject(projectId: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      project?: Record<string, unknown>;
      stages?: Array<{ title: string; description?: string | null }>;
      faq?: Array<{ question: string; answer: string }>;
    }) => {
      if (payload.project) {
        await apiFetch(`/api/projects/${projectId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload.project),
        });
      }
      if (payload.stages) {
        await apiFetch(`/api/projects/${projectId}/stages`, {
          method: 'PUT',
          body: JSON.stringify({ stages: payload.stages }),
        });
      }
      if (payload.faq) {
        await apiFetch(`/api/projects/${projectId}/faq`, {
          method: 'PUT',
          body: JSON.stringify({ faq: payload.faq }),
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['projects', 'catalog'] });
    },
  });
}

export interface ProjectDraft {
  id: string;
  title: string | null;
  shortDescription: string | null;
  description: string | null;
  coverPath: string | null;
  goalAmount: string | null;
  deadline: string | null;
  commentsEnabled: boolean;
  repliesEnabled: boolean;
  images: Array<string | { filePath: string; mediaType: 'image' | 'video' }>;
  stages: Array<{ title: string; description?: string | null }>;
  faq: Array<{ question: string; answer: string }>;
  updatedAt: string;
}

export function useProjectDraft(draftId: string | null) {
  return useQuery({
    queryKey: ['project-drafts', draftId],
    queryFn: () => apiFetch<{ draft: ProjectDraft }>(`/api/project-drafts/${draftId}`),
    enabled: Boolean(draftId),
  });
}

export function useSaveDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id?: string | null; payload: Record<string, unknown> }) =>
      id
        ? apiFetch<{ draft: ProjectDraft }>(`/api/project-drafts/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : apiFetch<{ draft: ProjectDraft }>('/api/project-drafts', {
            method: 'POST',
            body: JSON.stringify(payload),
          }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
      queryClient.setQueryData(['project-drafts', data.draft.id], data);
    },
  });
}

export function useDeleteDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: boolean }>(`/api/project-drafts/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
    },
  });
}

export function useCreatePledge(projectId: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      amount: number;
      idempotencyKey: string;
      guestEmail?: string;
      guestName?: string;
    }) =>
      apiFetch(`/api/projects/${projectId}/pledges`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['projects', 'catalog'] });
      queryClient.invalidateQueries({ queryKey: ['projects', 'home'] });
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
    },
  });
}

export function useCreateReward(projectId: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      title: string;
      description?: string | null;
      imagePath?: string | null;
      price: number;
      quantityLimit?: number | null;
    }) =>
      apiFetch(`/api/projects/${projectId}/rewards`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
    },
  });
}

export function useUpdateReward(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      apiFetch(`/api/rewards/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
    },
  });
}

export function useDeleteReward(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/rewards/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
    },
  });
}

export function useOrderReward(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      rewardId,
      quantity,
      idempotencyKey,
    }: {
      rewardId: string;
      quantity: number;
      idempotencyKey: string;
    }) =>
      apiFetch(`/api/rewards/${rewardId}/orders`, {
        method: 'POST',
        body: JSON.stringify({ quantity, idempotencyKey }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['projects', 'catalog'] });
      queryClient.invalidateQueries({ queryKey: ['projects', 'home'] });
      queryClient.invalidateQueries({ queryKey: ['cabinet'] });
    },
  });
}

export function useCloseProject(projectId: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch(`/api/projects/${projectId}/close`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', 'detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['projects', 'catalog'] });
    },
  });
}
