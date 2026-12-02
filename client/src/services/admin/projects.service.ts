import { adminClient } from './adminClient';

export type PublicationStatus = 'draft' | 'published';

// What the form edits. The status changes on its own, with publish and unpublish.
export interface ProjectInput {
  slug: string;
  categoryId: number;
  titleEs: string | null;
  titleEn: string | null;
  summaryEs: string | null;
  summaryEn: string | null;
  descriptionEs: string | null;
  descriptionEn: string | null;
  repoUrl: string | null;
  liveUrl: string | null;
  startedAt: string | null;
  endedAt: string | null;
  isFeatured: boolean;
  sortOrder: number;
  // Replaces the whole set.
  technologyIds: number[];
}

// The list has neither the texts nor the images.
export interface AdminProjectRow {
  id: number;
  slug: string;
  categoryId: number;
  titleEs: string | null;
  titleEn: string | null;
  status: PublicationStatus;
  isFeatured: boolean;
  sortOrder: number;
  publishedAt: string | null;
  deactivatedAt: string | null;
  updatedAt: string;
}

export interface AdminProjectImage {
  id: number;
  url: string;
  width: number;
  height: number;
  altEs: string | null;
  altEn: string | null;
  sortOrder: number;
  isCover: boolean;
}

export interface AdminProject extends AdminProjectRow, ProjectInput {
  createdAt: string;
  images: AdminProjectImage[];
}

const PATH = '/projects';

export const getAdminProjects = (includeDeactivated: boolean, signal?: AbortSignal) =>
  adminClient
    .get<AdminProjectRow[]>(`${PATH}?includeDeactivated=${includeDeactivated}`, { signal })
    .then((body) => body.data);

export const getAdminProject = (id: number, signal?: AbortSignal) =>
  adminClient.get<AdminProject>(`${PATH}/${id}`, { signal }).then((body) => body.data);

export const createProject = (input: ProjectInput) =>
  adminClient.post<AdminProject>(PATH, input).then((body) => body.data);

export const updateProject = (
  id: number,
  changes: Partial<ProjectInput & { status: PublicationStatus }>,
) => adminClient.patch<AdminProject>(`${PATH}/${id}`, changes).then((body) => body.data);

export const deactivateProject = (id: number) =>
  adminClient.patch<AdminProject>(`${PATH}/${id}/deactivate`, undefined).then((body) => body.data);

export const reactivateProject = (id: number) =>
  adminClient.patch<AdminProject>(`${PATH}/${id}/reactivate`, undefined).then((body) => body.data);
