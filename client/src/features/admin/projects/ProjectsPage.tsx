import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { pillClassName } from '../../../components/ui/PillLink';
import { getAdminProjects, type AdminProjectRow } from '../../../services/admin/projects.service';
import { adminErrorMessage } from '../adminErrors';
import { ADMIN_KEY, invalidateAfterSave } from '../adminQueries';
import { PageHeading } from '../layout/PageHeading';
import { strings } from '../strings';
import { DataList, type Column } from '../ui/DataList';
import { Notice, useNotice } from '../ui/Notice';
import { QueryContent } from '../ui/QueryContent';
import { rowActionClassName, rowActionsClassName } from '../ui/RowActions';
import { useArrivalNotice } from '../ui/useArrivalNotice';
import { ActiveStateDialog } from './ActiveStateDialog';
import { LIST_PATH, RESOURCE, useCategories } from './lookups';
import { projectName, projectStatus } from './projectFields';

const texts = strings.projects;

// In the URL, so that going back from a project keeps it.
const DEACTIVATED_PARAM = 'deactivated';

export function ProjectsPage() {
  const client = useQueryClient();
  const { heading, notice, notify, clear } = useNotice();
  useArrivalNotice(notify);
  const [params, setParams] = useSearchParams();
  const showDeactivated = params.has(DEACTIVATED_PARAM);
  const [reactivating, setReactivating] = useState<AdminProjectRow | null>(null);

  const query = useQuery({
    queryKey: [ADMIN_KEY, RESOURCE, 'list', { showDeactivated }],
    queryFn: ({ signal }) => getAdminProjects(showDeactivated, signal),
  });

  // The list only brings the category's id. If the names cannot load, the projects still show.
  const categories = useCategories();
  const categoryName = (id: number) =>
    categories.data?.find((category) => category.id === id)?.nameEs ??
    (categories.isFetching ? strings.list.loading : texts.categoryUnknown);

  // The row or its button is about to change, so the focus goes to the heading.
  const finish = (message: string, tone: 'success' | 'error') => {
    setReactivating(null);
    notify(message, { tone, focusHeading: true });
    void invalidateAfterSave(client, RESOURCE);
  };

  const columns: [Column<AdminProjectRow>, ...Column<AdminProjectRow>[]] = [
    { key: 'title', header: texts.title, cell: projectName },
    { key: 'status', header: texts.status, cell: projectStatus },
    {
      key: 'category',
      header: texts.category,
      cell: ({ categoryId }) => categoryName(categoryId),
    },
    { key: 'order', header: strings.fields.sortOrder, cell: ({ sortOrder }) => sortOrder },
    {
      key: 'actions',
      header: strings.list.actions,
      cell: (row) => (
        <div className={rowActionsClassName}>
          <Link
            to={`${LIST_PATH}/${row.id}`}
            aria-label={strings.list.editItem(projectName(row))}
            className={rowActionClassName('default')}
          >
            {strings.list.edit}
          </Link>
          {row.deactivatedAt && (
            <button
              type="button"
              aria-label={strings.list.reactivateItem(projectName(row))}
              onClick={() => {
                clear();
                setReactivating(row);
              }}
              className={rowActionClassName('default')}
            >
              {strings.list.reactivate}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeading title={strings.nav.projects} ref={heading} />
        <Link to={`${LIST_PATH}/new`} className={pillClassName('primary')}>
          {texts.create}
        </Link>
      </div>

      <Notice notice={notice} />

      <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start text-base">
        <input
          type="checkbox"
          checked={showDeactivated}
          onChange={(event) =>
            setParams(event.target.checked ? { [DEACTIVATED_PARAM]: '1' } : {}, {
              replace: true,
              preventScrollReset: true,
            })
          }
          className="size-5 shrink-0 accent-fg"
        />
        {texts.showDeactivated}
      </label>

      <QueryContent query={query} onRetry={() => heading.current?.focus()}>
        {(rows) => (
          <DataList
            caption={strings.nav.projects}
            columns={columns}
            rows={rows}
            rowKey={({ id }) => id}
            empty={
              <p className="m-0 text-base text-muted">
                {showDeactivated ? texts.empty : texts.emptyActive}
              </p>
            }
          />
        )}
      </QueryContent>

      {reactivating && (
        <ActiveStateDialog
          project={reactivating}
          onDone={(_, message) => finish(message, 'success')}
          onOutdated={(error) => finish(adminErrorMessage(error), 'error')}
          onGone={(error) => finish(adminErrorMessage(error), 'error')}
          onClose={() => setReactivating(null)}
        />
      )}
    </>
  );
}
