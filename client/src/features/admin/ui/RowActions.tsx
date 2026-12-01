import { strings } from '../strings';

interface RowActionsProps {
  // Each button's accessible name includes it: "Editar Laravel".
  name: string;
  onEdit: () => void;
  onRemove?: () => void;
}

const buttonClassName =
  'min-h-11 shrink-0 cursor-pointer rounded-pill border px-4 text-sm font-medium whitespace-nowrap transition-colors';

export function RowActions({ name, onEdit, onRemove }: RowActionsProps) {
  return (
    // One line in the table (from 768 px), where wrapping would double the height of the row.
    <div className="flex flex-wrap gap-2 md:flex-nowrap">
      <button
        type="button"
        aria-label={strings.list.editItem(name)}
        onClick={onEdit}
        className={`${buttonClassName} border-border-field hover:bg-subtle`}
      >
        {strings.list.edit}
      </button>
      {onRemove && (
        <button
          type="button"
          aria-label={strings.list.removeItem(name)}
          onClick={onRemove}
          className={`${buttonClassName} border-danger text-danger hover:bg-danger-soft`}
        >
          {strings.list.remove}
        </button>
      )}
    </div>
  );
}
