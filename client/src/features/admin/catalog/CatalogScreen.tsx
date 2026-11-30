import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type ComponentType } from 'react';
import { pillClassName } from '../../../components/ui/PillLink';
import { adminErrorMessage, isGone } from '../adminErrors';
import { ADMIN_KEY, invalidateAfterSave } from '../adminQueries';
import { PageHeading } from '../layout/PageHeading';
import { strings } from '../strings';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { DataList, type Column } from '../ui/DataList';
import { Notice, useNotice } from '../ui/Notice';
import { QueryContent } from '../ui/QueryContent';
import { RowActions } from '../ui/RowActions';

export interface CatalogFormProps<Row> {
  // null creates a new one.
  row: Row | null;
  // Receives the same row when there was nothing to save.
  onSaved: (saved: Row) => void;
  onGone: (error: unknown) => void;
  onClose: () => void;
}

interface CatalogScreenProps<Row extends { id: number }> {
  // Part of the query key: ['admin', resource].
  resource: string;
  title: string;
  createLabel: string;
  emptyText: string;
  load: (signal: AbortSignal) => Promise<Row[]>;
  nameOf: (row: Row) => string;
  // The actions column is added at the end.
  columns: [Column<Row>, ...Column<Row>[]];
  Form: ComponentType<CatalogFormProps<Row>>;
  // Left out when the resource cannot be deleted.
  removal?: {
    title: (name: string) => string;
    remove: (id: number) => Promise<void>;
    // The reason, when the server refuses because the row is in use. Otherwise, null.
    inUse: (error: unknown) => string | null;
  };
}

// A list with its form and its delete dialog. Categories, technologies and social links only
// differ in their columns, fields and texts.
export function CatalogScreen<Row extends { id: number }>({
  resource,
  title,
  createLabel,
  emptyText,
  load,
  nameOf,
  columns,
  Form,
  removal,
}: CatalogScreenProps<Row>) {
  const client = useQueryClient();
  const queryKey = [ADMIN_KEY, resource];
  const query = useQuery({ queryKey, queryFn: ({ signal }) => load(signal) });
  const { heading, notice, notify, clear } = useNotice();
  // The row as it was when its form opened: a refresh of the list must not change what the form
  // compares against.
  const [editing, setEditing] = useState<{ row: Row | null } | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);

  const edit = (row: Row | null) => {
    clear();
    setEditing({ row });
  };

  const gone = (error: unknown) => {
    setEditing(null);
    setRemoving(null);
    notify(adminErrorMessage(error), { tone: 'error', focusHeading: true });
    void invalidateAfterSave(client, resource);
  };

  const [first, ...others] = columns;
  const allColumns: [Column<Row>, ...Column<Row>[]] = [
    first,
    ...others,
    {
      key: 'actions',
      header: strings.list.actions,
      cell: (row) => (
        <RowActions
          name={nameOf(row)}
          onEdit={() => edit(row)}
          onRemove={
            removal &&
            (() => {
              clear();
              setRemoving(row);
            })
          }
        />
      ),
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeading title={title} ref={heading} />
        <button
          type="button"
          onClick={() => edit(null)}
          className={`${pillClassName('primary')} cursor-pointer`}
        >
          {createLabel}
        </button>
      </div>

      <Notice notice={notice} />

      <QueryContent query={query} onRetry={() => heading.current?.focus()}>
        {(rows) => (
          <DataList
            caption={title}
            columns={allColumns}
            rows={rows}
            rowKey={({ id }) => id}
            empty={<p className="m-0 text-base text-muted">{emptyText}</p>}
          />
        )}
      </QueryContent>

      {editing && (
        <Form
          row={editing.row}
          onSaved={(saved) => {
            setEditing(null);
            if (saved === editing.row) {
              notify(strings.form.unchanged);
              return;
            }
            notify(strings.form.saved(nameOf(saved)));
            void invalidateAfterSave(client, resource);
          }}
          onGone={gone}
          onClose={() => setEditing(null)}
        />
      )}

      {removal && removing && (
        <RemoveDialog
          title={removal.title(nameOf(removing))}
          remove={() => removal.remove(removing.id)}
          inUse={(error) => {
            const reason = removal.inUse(error);
            // The list shows how much each row is used, and it was out of date.
            if (reason) void client.invalidateQueries({ queryKey });
            return reason;
          }}
          onRemoved={() => {
            setRemoving(null);
            notify(strings.form.deleted(nameOf(removing)), { focusHeading: true });
            // Right away, so the row cannot be used while the list refreshes.
            client.setQueryData<Row[]>(queryKey, (rows) =>
              rows?.filter(({ id }) => id !== removing.id),
            );
            void invalidateAfterSave(client, resource);
          }}
          onGone={gone}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}

interface RemoveDialogProps {
  title: string;
  remove: () => Promise<void>;
  inUse: (error: unknown) => string | null;
  onRemoved: () => void;
  onGone: (error: unknown) => void;
  onClose: () => void;
}

function RemoveDialog({ title, remove, inUse, onRemoved, onGone, onClose }: RemoveDialogProps) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  // "final" means that trying again cannot help.
  const [failure, setFailure] = useState<{ message: string; final: boolean } | null>(null);

  const confirm = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await remove();
      onRemoved();
    } catch (error) {
      const reason = inUse(error);
      if (isGone(error)) onGone(error);
      else setFailure({ message: reason ?? adminErrorMessage(error), final: reason !== null });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      title={title}
      description={strings.list.removeBody}
      confirmLabel={failure?.final ? undefined : strings.list.remove}
      cancelLabel={failure?.final ? strings.form.close : undefined}
      tone="danger"
      busy={busy}
      error={failure?.message}
      onConfirm={() => void confirm()}
      onCancel={onClose}
    />
  );
}
