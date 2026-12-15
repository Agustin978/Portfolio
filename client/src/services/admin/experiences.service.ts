import { adminClient } from './adminClient';
import type { AdminImage } from './images.service';
import type { PublicationStatus } from './projects.service';

// What the form edits. The status changes on its own, with publish and unpublish. sortOrder is
// left out: it is stored, but it does not change the order today (decision D-C).
export interface ExperienceInput {
  company: string;
  companyUrl: string | null;
  location: string | null;
  roleEs: string | null;
  roleEn: string | null;
  descriptionEs: string | null;
  descriptionEn: string | null;
  startDate: string;
  endDate: string | null;
  // Replaces the whole set.
  technologyIds: number[];
}

// The list has neither the descriptions nor the images.
export interface AdminExperienceRow {
  id: number;
  company: string;
  roleEs: string | null;
  roleEn: string | null;
  startDate: string;
  endDate: string | null;
  status: PublicationStatus;
  sortOrder: number;
  deactivatedAt: string | null;
  updatedAt: string;
}

export interface AdminExperience extends AdminExperienceRow, ExperienceInput {
  createdAt: string;
  // Experiences have no cover.
  images: AdminImage[];
}

const PATH = '/experiences';

export const getAdminExperiences = (includeDeactivated: boolean, signal?: AbortSignal) =>
  adminClient
    .get<AdminExperienceRow[]>(`${PATH}?includeDeactivated=${includeDeactivated}`, { signal })
    .then((body) => body.data);

export const getAdminExperience = (id: number, signal?: AbortSignal) =>
  adminClient.get<AdminExperience>(`${PATH}/${id}`, { signal }).then((body) => body.data);

export const createExperience = (input: ExperienceInput) =>
  adminClient.post<AdminExperience>(PATH, input).then((body) => body.data);

export const updateExperience = (
  id: number,
  changes: Partial<ExperienceInput & { status: PublicationStatus }>,
) => adminClient.patch<AdminExperience>(`${PATH}/${id}`, changes).then((body) => body.data);

export const deactivateExperience = (id: number) =>
  adminClient
    .patch<AdminExperience>(`${PATH}/${id}/deactivate`, undefined)
    .then((body) => body.data);

export const reactivateExperience = (id: number) =>
  adminClient
    .patch<AdminExperience>(`${PATH}/${id}/reactivate`, undefined)
    .then((body) => body.data);
