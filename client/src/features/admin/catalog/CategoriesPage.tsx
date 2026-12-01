import { z } from 'zod';
import { ApiError } from '../../../services/apiClient';
import {
  createCategory,
  deleteCategory,
  getAdminCategories,
  updateCategory,
  type AdminCategory,
  type CategoryInput,
} from '../../../services/admin/categories.service';
import { errorDetails } from '../adminErrors';
import { SortOrderField, TextField } from '../forms/fields';
import { FormDialog } from '../forms/FormDialog';
import { requiredText, SLUG_MAX, slugRule, sortOrderRule } from '../forms/rules';
import { saveChanges } from '../forms/saveChanges';
import { useAdminForm } from '../forms/useAdminForm';
import { strings } from '../strings';
import { CatalogScreen, type CatalogFormProps } from './CatalogScreen';

const texts = strings.categories;

// Same limits as server/src/modules/categories/categories.schemas.ts.
export const CATEGORY_NAME_MAX = 120;

export const categorySchema = z.object({
  nameEs: requiredText(CATEGORY_NAME_MAX),
  nameEn: requiredText(CATEGORY_NAME_MAX),
  slug: slugRule,
  sortOrder: sortOrderRule,
}) satisfies z.ZodType<CategoryInput>;

type Fields = z.input<typeof categorySchema>;

const labels: Record<keyof Fields, string> = {
  nameEs: texts.nameEs,
  nameEn: texts.nameEn,
  slug: strings.fields.slug,
  sortOrder: strings.fields.sortOrder,
};

const toFields = (row: AdminCategory | null): Fields => ({
  nameEs: row?.nameEs ?? '',
  nameEn: row?.nameEn ?? '',
  slug: row?.slug ?? '',
  sortOrder: String(row?.sortOrder ?? 0),
});

function inUse(error: unknown) {
  if (!(error instanceof ApiError) || error.code !== 'CATEGORY_IN_USE') return null;
  const { projects } = errorDetails(error);
  return typeof projects === 'number' ? texts.inUseCount(projects) : texts.inUse;
}

function CategoryForm({ row, onSaved, onGone, onClose }: CatalogFormProps<AdminCategory>) {
  const form = useAdminForm<Fields, CategoryInput>({
    schema: categorySchema,
    labels,
    defaultValues: toFields(row),
    save: async (values) => {
      onSaved(
        await saveChanges<CategoryInput, AdminCategory>(row, values, {
          create: createCategory,
          update: ({ id }, changes) => updateCategory(id, changes),
        }),
      );
    },
    onGone,
  });

  return (
    <FormDialog
      title={row ? texts.edit(row.nameEs) : texts.create}
      form={form}
      submitLabel={row ? strings.form.save : strings.form.create}
      onClose={onClose}
    >
      <TextField form={form} name="nameEs" max={CATEGORY_NAME_MAX} required />
      <TextField form={form} name="nameEn" max={CATEGORY_NAME_MAX} required />
      <TextField form={form} name="slug" max={SLUG_MAX} hint={texts.slugHint} required technical />
      <SortOrderField form={form} />
    </FormDialog>
  );
}

export function CategoriesPage() {
  return (
    <CatalogScreen
      resource="categories"
      title={strings.nav.categories}
      createLabel={texts.create}
      emptyText={texts.empty}
      load={getAdminCategories}
      nameOf={({ nameEs }) => nameEs}
      columns={[
        { key: 'nameEs', header: texts.nameEs, cell: ({ nameEs }) => nameEs },
        { key: 'nameEn', header: texts.nameEn, cell: ({ nameEn }) => nameEn },
        { key: 'order', header: strings.fields.sortOrder, cell: ({ sortOrder }) => sortOrder },
        { key: 'projects', header: texts.projects, cell: ({ projectsCount }) => projectsCount },
      ]}
      Form={CategoryForm}
      removal={{ title: texts.remove, remove: deleteCategory, inUse }}
    />
  );
}
