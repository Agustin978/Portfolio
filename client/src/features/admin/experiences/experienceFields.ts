import { z } from 'zod';
import { formatMonthYear } from '../../../lib/dates';
import type {
  AdminExperience,
  AdminExperienceRow,
  ExperienceInput,
} from '../../../services/admin/experiences.service';
import {
  optionalDate,
  optionalText,
  optionalUrlOf,
  requiredDate,
  requiredText,
  sortIds,
  technologyIdsRule,
} from '../forms/rules';
import { strings } from '../strings';

const texts = strings.experiences;

// Same limits as server/src/modules/experiences/experiences.schemas.ts.
export const EXPERIENCE_LIMITS = {
  company: 120,
  // Shorter than the server's 2048 for now: the server follows in its own PR.
  companyUrl: 120,
  location: 120,
  role: 120,
  description: 4000,
} as const;

// No sortOrder: it is stored, but it does not change the order today (decision D-C).
export const experienceSchema = z
  .object({
    company: requiredText(EXPERIENCE_LIMITS.company),
    companyUrl: optionalUrlOf(EXPERIENCE_LIMITS.companyUrl),
    location: optionalText(EXPERIENCE_LIMITS.location),
    startDate: requiredDate,
    endDate: optionalDate,
    technologyIds: technologyIdsRule,
    roleEs: optionalText(EXPERIENCE_LIMITS.role),
    descriptionEs: optionalText(EXPERIENCE_LIMITS.description),
    roleEn: optionalText(EXPERIENCE_LIMITS.role),
    descriptionEn: optionalText(EXPERIENCE_LIMITS.description),
  })
  .refine(({ startDate, endDate }) => !endDate || endDate >= startDate, {
    path: ['endDate'],
    message: strings.form.dateOrder,
  }) satisfies z.ZodType<ExperienceInput>;

export type ExperienceFields = z.input<typeof experienceSchema>;

export const experienceLabels: Record<keyof ExperienceFields, string> = {
  company: texts.company,
  companyUrl: texts.companyUrl,
  location: texts.location,
  startDate: texts.startDate,
  endDate: texts.endDate,
  technologyIds: strings.projects.technologies,
  roleEs: texts.roleEs,
  descriptionEs: texts.descriptionEs,
  roleEn: texts.roleEn,
  descriptionEn: texts.descriptionEn,
};

// What each language needs before the experience can be published. Same list as the server's
// REQUIRED_WHEN_PUBLISHED.
export const PUBLISHED_FIELDS = {
  Es: ['roleEs', 'descriptionEs'],
  En: ['roleEn', 'descriptionEn'],
} as const;

// The experience as the form compares it.
export const toSaved = (experience: AdminExperience): AdminExperience => ({
  ...experience,
  technologyIds: sortIds(experience.technologyIds),
});

export const toExperienceFields = (experience: AdminExperience | null): ExperienceFields => ({
  company: experience?.company ?? '',
  companyUrl: experience?.companyUrl ?? '',
  location: experience?.location ?? '',
  startDate: experience?.startDate ?? '',
  endDate: experience?.endDate ?? '',
  technologyIds: sortIds(experience?.technologyIds ?? []),
  roleEs: experience?.roleEs ?? '',
  descriptionEs: experience?.descriptionEs ?? '',
  roleEn: experience?.roleEn ?? '',
  descriptionEn: experience?.descriptionEn ?? '',
});

// The company is the only text an experience always has.
export const experienceName = ({ company }: Pick<AdminExperienceRow, 'company'>) => company;

export const experienceRole = ({ roleEs, roleEn }: Pick<AdminExperienceRow, 'roleEs' | 'roleEn'>) =>
  roleEs ?? roleEn ?? '';

// As the site shows it, in Spanish: "may 2025 – Actualidad".
export const experiencePeriod = ({
  startDate,
  endDate,
}: Pick<AdminExperienceRow, 'startDate' | 'endDate'>) => {
  const month = (value: string) => formatMonthYear(value, 'es')?.label ?? value;
  return `${month(startDate)} – ${endDate ? month(endDate) : texts.present}`;
};

// Deactivating does not change the status, so both are shown.
export const experienceStatus = ({
  status,
  deactivatedAt,
}: Pick<AdminExperienceRow, 'status' | 'deactivatedAt'>) =>
  deactivatedAt ? texts.deactivatedStatus(texts.statuses[status]) : texts.statuses[status];
