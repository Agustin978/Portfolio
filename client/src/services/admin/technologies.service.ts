import { adminClient } from './adminClient';

export const SKILL_GROUPS = ['development', 'data', 'infrastructure', 'other'] as const;
export type SkillGroupKey = (typeof SKILL_GROUPS)[number];

export interface TechnologyInput {
  slug: string;
  name: string;
  skillGroup: SkillGroupKey;
  showInSkills: boolean;
  sortOrder: number;
}

export interface AdminTechnology extends TechnologyInput {
  id: number;
  // Both include deactivated ones.
  projectsCount: number;
  experiencesCount: number;
}

const PATH = '/technologies';

export const getAdminTechnologies = (signal?: AbortSignal) =>
  adminClient.get<AdminTechnology[]>(PATH, { signal }).then((body) => body.data);

export const createTechnology = (input: TechnologyInput) =>
  adminClient.post<AdminTechnology>(PATH, input).then((body) => body.data);

export const updateTechnology = (id: number, changes: Partial<TechnologyInput>) =>
  adminClient.patch<AdminTechnology>(`${PATH}/${id}`, changes).then((body) => body.data);

export const deleteTechnology = (id: number) =>
  adminClient.delete<null>(`${PATH}/${id}`).then(() => undefined);
