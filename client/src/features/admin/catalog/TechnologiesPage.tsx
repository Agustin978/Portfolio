import { z } from 'zod';
import { ApiError } from '../../../services/apiClient';
import {
  createTechnology,
  deleteTechnology,
  getAdminTechnologies,
  SKILL_GROUPS,
  updateTechnology,
  type AdminTechnology,
  type TechnologyInput,
} from '../../../services/admin/technologies.service';
import { errorDetails } from '../adminErrors';
import { CheckboxField, SelectField, SortOrderField, TextField } from '../forms/fields';
import { FormDialog } from '../forms/FormDialog';
import { requiredText, SLUG_MAX, slugRule, sortOrderRule } from '../forms/rules';
import { saveChanges } from '../forms/saveChanges';
import { useAdminForm } from '../forms/useAdminForm';
import { strings } from '../strings';
import { CatalogScreen, type CatalogFormProps } from './CatalogScreen';

const texts = strings.technologies;

// Same limits as server/src/modules/technologies/technologies.schemas.ts.
export const TECHNOLOGY_NAME_MAX = 80;

export const technologySchema = z.object({
  name: requiredText(TECHNOLOGY_NAME_MAX),
  slug: slugRule,
  skillGroup: z.enum(SKILL_GROUPS, strings.form.option),
  showInSkills: z.boolean(),
  sortOrder: sortOrderRule,
}) satisfies z.ZodType<TechnologyInput>;

type Fields = z.input<typeof technologySchema>;

const labels: Record<keyof Fields, string> = {
  name: texts.name,
  slug: strings.fields.slug,
  skillGroup: texts.skillGroup,
  showInSkills: texts.showInSkills,
  sortOrder: strings.fields.sortOrder,
};

const groupOptions = SKILL_GROUPS.map((value) => ({ value, label: texts.groups[value] }));

// For a new one, the same defaults as the server.
const toFields = (row: AdminTechnology | null): Fields => ({
  name: row?.name ?? '',
  slug: row?.slug ?? '',
  skillGroup: row?.skillGroup ?? 'other',
  showInSkills: row?.showInSkills ?? false,
  sortOrder: String(row?.sortOrder ?? 0),
});

function inUse(error: unknown) {
  if (!(error instanceof ApiError) || error.code !== 'TECHNOLOGY_IN_USE') return null;
  const { projects, experiences } = errorDetails(error);
  return typeof projects === 'number' && typeof experiences === 'number'
    ? texts.inUseCount(projects, experiences)
    : texts.inUse;
}

function TechnologyForm({ row, onSaved, onGone, onClose }: CatalogFormProps<AdminTechnology>) {
  const form = useAdminForm<Fields, TechnologyInput>({
    schema: technologySchema,
    labels,
    defaultValues: toFields(row),
    save: async (values) => {
      onSaved(
        await saveChanges<TechnologyInput, AdminTechnology>(row, values, {
          create: createTechnology,
          update: ({ id }, changes) => updateTechnology(id, changes),
        }),
      );
    },
    onGone,
  });

  return (
    <FormDialog
      title={row ? texts.edit(row.name) : texts.create}
      form={form}
      submitLabel={row ? strings.form.save : strings.form.create}
      onClose={onClose}
    >
      <TextField form={form} name="name" max={TECHNOLOGY_NAME_MAX} required />
      <TextField form={form} name="slug" max={SLUG_MAX} required technical />
      <SelectField form={form} name="skillGroup" options={groupOptions} />
      <CheckboxField form={form} name="showInSkills" hint={texts.showInSkillsHint} />
      <SortOrderField form={form} />
    </FormDialog>
  );
}

export function TechnologiesPage() {
  return (
    <CatalogScreen
      resource="technologies"
      title={strings.nav.technologies}
      createLabel={texts.create}
      emptyText={texts.empty}
      load={getAdminTechnologies}
      nameOf={({ name }) => name}
      columns={[
        { key: 'name', header: texts.name, cell: ({ name }) => name },
        {
          key: 'group',
          header: texts.skillGroup,
          cell: ({ skillGroup }) => texts.groups[skillGroup],
        },
        {
          key: 'skills',
          header: texts.inSkills,
          cell: ({ showInSkills }) => (showInSkills ? strings.list.yes : strings.list.no),
        },
        { key: 'order', header: strings.fields.sortOrder, cell: ({ sortOrder }) => sortOrder },
        {
          key: 'usage',
          header: texts.usage,
          cell: ({ projectsCount, experiencesCount }) =>
            texts.usageCount(projectsCount, experiencesCount),
        },
      ]}
      Form={TechnologyForm}
      removal={{ title: texts.remove, remove: deleteTechnology, inUse }}
    />
  );
}
