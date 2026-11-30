import { z } from 'zod';
import {
  createSocialLink,
  getAdminSocialLinks,
  updateSocialLink,
  type AdminSocialLink,
  type SocialLinkInput,
} from '../../../services/admin/socialLinks.service';
import { CheckboxField, SortOrderField, TextField } from '../forms/fields';
import { FormDialog } from '../forms/FormDialog';
import { sortOrderRule, URL_MAX, urlRule } from '../forms/rules';
import { saveChanges } from '../forms/saveChanges';
import { useAdminForm } from '../forms/useAdminForm';
import { strings } from '../strings';
import { CatalogScreen, type CatalogFormProps } from './CatalogScreen';

const texts = strings.socialLinks;

// The platforms with a name of their own on the site ("social" in es.json). A test compares both.
export const KNOWN_PLATFORMS = ['github', 'linkedin', 'x', 'instagram', 'youtube', 'gitlab'];

// Same limits as server/src/modules/social-links/social-links.schemas.ts.
export const PLATFORM_MAX = 30;

export const socialLinkSchema = z.object({
  platform: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, strings.form.required)
    .regex(/^[a-z0-9][a-z0-9-]{0,29}$/, texts.platformInvalid),
  url: urlRule,
  isVisible: z.boolean(),
  sortOrder: sortOrderRule,
}) satisfies z.ZodType<SocialLinkInput>;

type Fields = z.input<typeof socialLinkSchema>;

const labels: Record<keyof Fields, string> = {
  platform: texts.platform,
  url: texts.url,
  isVisible: texts.visible,
  sortOrder: strings.fields.sortOrder,
};

const toFields = (row: AdminSocialLink | null): Fields => ({
  platform: row?.platform ?? '',
  url: row?.url ?? '',
  isVisible: row?.isVisible ?? true,
  sortOrder: String(row?.sortOrder ?? 0),
});

function SocialLinkForm({ row, onSaved, onGone, onClose }: CatalogFormProps<AdminSocialLink>) {
  const form = useAdminForm<Fields, SocialLinkInput>({
    schema: socialLinkSchema,
    labels,
    defaultValues: toFields(row),
    save: async (values) => {
      onSaved(
        await saveChanges<SocialLinkInput, AdminSocialLink>(row, values, {
          create: createSocialLink,
          update: ({ id }, changes) => updateSocialLink(id, changes),
        }),
      );
    },
    onGone,
  });

  return (
    <FormDialog
      title={row ? texts.edit(row.platform) : texts.create}
      form={form}
      submitLabel={row ? strings.form.save : strings.form.create}
      onClose={onClose}
    >
      <TextField
        form={form}
        name="platform"
        max={PLATFORM_MAX}
        hint={texts.platformHint(KNOWN_PLATFORMS.join(', '))}
        suggestions={KNOWN_PLATFORMS}
        required
        technical
      />
      <TextField
        form={form}
        name="url"
        type="url"
        inputMode="url"
        max={URL_MAX}
        required
        technical
      />
      <CheckboxField form={form} name="isVisible" hint={texts.visibleHint} />
      <SortOrderField form={form} />
    </FormDialog>
  );
}

export function SocialLinksPage() {
  return (
    <CatalogScreen
      resource="social-links"
      title={strings.nav.socialLinks}
      createLabel={texts.create}
      emptyText={texts.empty}
      load={getAdminSocialLinks}
      nameOf={({ platform }) => platform}
      columns={[
        { key: 'platform', header: texts.platform, cell: ({ platform }) => platform },
        {
          key: 'url',
          header: texts.url,
          cell: ({ url }) => <span className="wrap-anywhere">{url}</span>,
        },
        {
          key: 'status',
          header: texts.status,
          cell: ({ isVisible }) => (isVisible ? texts.shown : texts.hidden),
        },
        { key: 'order', header: strings.fields.sortOrder, cell: ({ sortOrder }) => sortOrder },
      ]}
      Form={SocialLinkForm}
    />
  );
}
