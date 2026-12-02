import { strings } from '../strings';

interface RowActionsProps {
  // Each button's accessible name includes it: "Editar Laravel".
  name: string;
  onEdit: () => void;
  onRemove?: () => void;
}

// One line in the table (from 768 px), where wrapping would double the height of the row.
export const rowActionsClassName = 'flex flex-wrap gap-2 md:flex-nowrap';

const tones = {
  default: 'border-border-field hover:bg-subtle',
  danger: 'border-danger text-danger hover:bg-danger-soft',
};

// For buttons, and for links that look like them.
export const rowActionClassName = (tone: keyof typeof tones) =>
  `inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-pill border px-4 text-sm font-medium whitespace-nowrap no-underline transition-colors ${tones[tone]}`;

export function RowActions({ name, onEdit, onRemove }: RowActionsProps) {
  return (
    <div className={rowActionsClassName}>
      <button
        type="button"
        aria-label={strings.list.editItem(name)}
        onClick={onEdit}
        className={rowActionClassName('default')}
      >
        {strings.list.edit}
      </button>
      {onRemove && (
        <button
          type="button"
          aria-label={strings.list.removeItem(name)}
          onClick={onRemove}
          className={rowActionClassName('danger')}
        >
          {strings.list.remove}
        </button>
      )}
    </div>
  );
}
