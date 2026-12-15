import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { pillClassName } from '../../../components/ui/PillLink';
import {
  getAdminExperiences,
  type AdminExperienceRow,
} from '../../../services/admin/experiences.service';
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
import {
  experienceName,
  experiencePeriod,
  experienceRole,
  experienceStatus,
} from './experienceFields';
import { LIST_PATH, RESOURCE } from './lookups';

const texts = strings.experiences;

// In the URL, so that going back from an experience keeps it.
const DEACTIVATED_PARAM = 'deactivated';

export function ExperiencesPage() {
  const client = useQueryClient();
  const { heading, notice, notify, clear } = useNotice();
  useArrivalNotice(notify);
  const [params, setParams] = useSearchParams();
  const showDeactivated = params.has(DEACTIVATED_PARAM);
  const [reactivating, setReactivating] = useState<AdminExperienceRow | null>(null);

  // In the same order as the site: the server sorts them.
  const query = useQuery({
    queryKey: [ADMIN_KEY, RESOURCE, 'list', { showDeactivated }],
    queryFn: ({ signal }) => getAdminExperiences(showDeactivated, signal),
  });

  // The row or its button is about to change, so the focus goes to the heading.
  const finish = (message: string, tone: 'success' | 'error') => {
    setReactivating(null);
    notify(message, { tone, focusHeading: true });
    void invalidateAfterSave(client, RESOURCE);
  };

  const columns: [Column<AdminExperienceRow>, ...Column<AdminExperienceRow>[]] = [
    { key: 'company', header: texts.company, cell: experienceName },
    { key: 'role', header: texts.role, cell: experienceRole },
    { key: 'period', header: texts.period, cell: experiencePeriod },
    { key: 'status', header: texts.status, cell: experienceStatus },
    {
      key: 'actions',
      header: strings.list.actions,
      cell: (row) => (
        <div className={rowActionsClassName}>
          <Link
            to={`${LIST_PATH}/${row.id}`}
            aria-label={strings.list.editItem(experienceName(row))}
            className={rowActionClassName('default')}
          >
            {strings.list.edit}
          </Link>
          {row.deactivatedAt && (
            <button
              type="button"
              aria-label={strings.list.reactivateItem(experienceName(row))}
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
        <PageHeading title={strings.nav.experiences} ref={heading} />
        <Link to={`${LIST_PATH}/new`} className={pillClassName('primary')}>
          {texts.create}
        </Link>
      </div>

      <Notice notice={notice} />

      <p className="m-0 text-base text-muted">{texts.order}</p>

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
            caption={strings.nav.experiences}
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
          experience={reactivating}
          onDone={(_, message) => finish(message, 'success')}
          onOutdated={(error) => finish(adminErrorMessage(error), 'error')}
          onGone={(error) => finish(adminErrorMessage(error), 'error')}
          onClose={() => setReactivating(null)}
        />
      )}
    </>
  );
}
