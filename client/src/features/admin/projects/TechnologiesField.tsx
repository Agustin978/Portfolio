import { SKILL_GROUPS, type AdminTechnology } from '../../../services/admin/technologies.service';
import type { AdminFormState } from '../forms/useAdminForm';
import { strings } from '../strings';
import { sortIds, type ProjectFields } from './projectFields';

const NAME = 'technologyIds';

interface TechnologiesFieldProps {
  form: AdminFormState<ProjectFields>;
  technologies: AdminTechnology[];
}

// One checkbox per technology, by group. Together they are a single field: the list of ids. That
// is why they are not registered one by one.
export function TechnologiesField({ form, technologies }: TechnologiesFieldProps) {
  const id = form.fieldId(NAME);
  const error = form.errorOf(NAME);
  const selected = form.watch(NAME);

  const toggle = (technologyId: number, checked: boolean) =>
    form.setValue(
      NAME,
      sortIds(
        checked
          ? [...selected, technologyId]
          : selected.filter((selectedId) => selectedId !== technologyId),
      ),
      { shouldDirty: true, shouldValidate: error !== undefined },
    );

  const groups = SKILL_GROUPS.map((group) => ({
    legend: strings.technologies.groups[group] as string,
    options: technologies
      .filter(({ skillGroup }) => skillGroup === group)
      .map(({ id: value, name }) => ({ value, label: name })),
  })).filter(({ options }) => options.length > 0);

  // Chosen, and deleted since then. Without its checkbox there would be no way to take it out.
  const gone = selected.filter((value) => !technologies.some((known) => known.id === value));

  return (
    <fieldset
      // ErrorSummary links here.
      id={id}
      tabIndex={-1}
      aria-describedby={error && `${id}-error`}
      className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0"
    >
      <legend className="float-left w-full p-0 text-sm font-medium">{form.labelOf(NAME)}</legend>
      {groups.length === 0 && gone.length === 0 && (
        <p className="m-0 text-sm leading-normal text-muted">{strings.projects.noTechnologies}</p>
      )}
      {groups.map(({ legend, options }) => (
        <fieldset key={legend} className="m-0 min-w-0 border-0 p-0">
          <legend className="p-0 text-sm text-muted">{legend}</legend>
          <div className="flex flex-wrap gap-x-6">
            {options.map(({ value, label }) => (
              <Option
                key={value}
                label={label}
                checked={selected.includes(value)}
                onChange={(checked) => toggle(value, checked)}
              />
            ))}
          </div>
        </fieldset>
      ))}
      {gone.map((value) => (
        <Option
          key={value}
          label={strings.form.gone(value)}
          checked
          onChange={(checked) => toggle(value, checked)}
        />
      ))}
      {error && (
        <p id={`${id}-error`} className="m-0 text-sm leading-normal text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

interface OptionProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function Option({ label, checked, onChange }: OptionProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base wrap-anywhere">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-5 shrink-0 accent-fg"
      />
      {label}
    </label>
  );
}
