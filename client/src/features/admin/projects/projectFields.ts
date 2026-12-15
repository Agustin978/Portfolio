import { z } from 'zod';
import type { AdminProject, ProjectInput } from '../../../services/admin/projects.service';
import { optionalDate, optionalText, optionalUrl, slugRule, sortOrderRule } from '../forms/rules';
import { strings } from '../strings';

const texts = strings.projects;

// Same limits as server/src/modules/projects/projects.schemas.ts.
export const PROJECT_LIMITS = {
  title: 160,
  summary: 400,
  description: 8000,
  technologies: 100,
} as const;

export const projectSchema = z
  .object({
    slug: slugRule,
    // The value of a select is always text.
    categoryId: z.string().min(1, strings.form.option).transform(Number),
    sortOrder: sortOrderRule,
    isFeatured: z.boolean(),
    startedAt: optionalDate,
    endedAt: optionalDate,
    repoUrl: optionalUrl,
    liveUrl: optionalUrl,
    // Not z.array: zod puts its code in the chunk that the public contact form shares with the
    // panel, about 5 kB the site would download for nothing. The panel builds this value itself,
    // always as a list of ids; the server checks it in full.
    technologyIds: z.custom<number[]>(
      (ids) => Array.isArray(ids) && ids.length <= PROJECT_LIMITS.technologies,
      texts.tooManyTechnologies(PROJECT_LIMITS.technologies),
    ),
    titleEs: optionalText(PROJECT_LIMITS.title),
    summaryEs: optionalText(PROJECT_LIMITS.summary),
    descriptionEs: optionalText(PROJECT_LIMITS.description),
    titleEn: optionalText(PROJECT_LIMITS.title),
    summaryEn: optionalText(PROJECT_LIMITS.summary),
    descriptionEn: optionalText(PROJECT_LIMITS.description),
  })
  .refine(({ startedAt, endedAt }) => !startedAt || !endedAt || endedAt >= startedAt, {
    path: ['endedAt'],
    message: strings.form.dateOrder,
  }) satisfies z.ZodType<ProjectInput>;

export type ProjectFields = z.input<typeof projectSchema>;

export const projectLabels: Record<keyof ProjectFields, string> = {
  slug: strings.fields.slug,
  categoryId: texts.category,
  sortOrder: strings.fields.sortOrder,
  isFeatured: texts.isFeatured,
  startedAt: texts.startedAt,
  endedAt: texts.endedAt,
  repoUrl: texts.repoUrl,
  liveUrl: texts.liveUrl,
  technologyIds: texts.technologies,
  titleEs: texts.titleEs,
  summaryEs: texts.summaryEs,
  descriptionEs: texts.descriptionEs,
  titleEn: texts.titleEn,
  summaryEn: texts.summaryEn,
  descriptionEn: texts.descriptionEn,
};

// What each language needs before the project can be published. Same list as the server's
// REQUIRED_WHEN_PUBLISHED.
export const PUBLISHED_FIELDS = {
  Es: ['titleEs', 'summaryEs', 'descriptionEs'],
  En: ['titleEn', 'summaryEn', 'descriptionEn'],
} as const;

export const isBlank = (value: string | null) => (value ?? '').trim() === '';

// The ids have no order of their own. Always sorting them keeps the order in which they were
// ticked, or came from the server, from looking like a change.
export const sortIds = (ids: readonly number[]) => [...ids].sort((a, b) => a - b);

// The project as the form compares it.
export const toSaved = (project: AdminProject): AdminProject => ({
  ...project,
  technologyIds: sortIds(project.technologyIds),
});

// For a new one, the same defaults as the server.
export const toProjectFields = (project: AdminProject | null): ProjectFields => ({
  slug: project?.slug ?? '',
  categoryId: project ? String(project.categoryId) : '',
  sortOrder: String(project?.sortOrder ?? 0),
  isFeatured: project?.isFeatured ?? false,
  startedAt: project?.startedAt ?? '',
  endedAt: project?.endedAt ?? '',
  repoUrl: project?.repoUrl ?? '',
  liveUrl: project?.liveUrl ?? '',
  technologyIds: sortIds(project?.technologyIds ?? []),
  titleEs: project?.titleEs ?? '',
  summaryEs: project?.summaryEs ?? '',
  descriptionEs: project?.descriptionEs ?? '',
  titleEn: project?.titleEn ?? '',
  summaryEn: project?.summaryEn ?? '',
  descriptionEn: project?.descriptionEn ?? '',
});

// A draft may have no title yet. The slug is always there.
export const projectName = ({
  titleEs,
  titleEn,
  slug,
}: Pick<AdminProject, 'titleEs' | 'titleEn' | 'slug'>) => titleEs ?? titleEn ?? slug;

// Deactivating does not change the status, so both are shown.
export const projectStatus = ({
  status,
  deactivatedAt,
}: Pick<AdminProject, 'status' | 'deactivatedAt'>) =>
  deactivatedAt ? texts.deactivatedStatus(texts.statuses[status]) : texts.statuses[status];
