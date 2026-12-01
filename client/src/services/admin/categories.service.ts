import { adminClient } from './adminClient';

export interface CategoryInput {
  slug: string;
  nameEs: string;
  nameEn: string;
  sortOrder: number;
}

export interface AdminCategory extends CategoryInput {
  id: number;
  // Includes deactivated projects.
  projectsCount: number;
}

const PATH = '/project-categories';

export const getAdminCategories = (signal?: AbortSignal) =>
  adminClient.get<AdminCategory[]>(PATH, { signal }).then((body) => body.data);

export const createCategory = (input: CategoryInput) =>
  adminClient.post<AdminCategory>(PATH, input).then((body) => body.data);

export const updateCategory = (id: number, changes: Partial<CategoryInput>) =>
  adminClient.patch<AdminCategory>(`${PATH}/${id}`, changes).then((body) => body.data);

export const deleteCategory = (id: number) =>
  adminClient.delete<null>(`${PATH}/${id}`).then(() => undefined);
