import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { PillLink } from '../../../components/ui/PillLink';
import type { AdminCategory } from '../../../services/admin/categories.service';
import { getAdminProject, type AdminProject } from '../../../services/admin/projects.service';
import type { AdminTechnology } from '../../../services/admin/technologies.service';
import { adminErrorMessage, isGone } from '../adminErrors';
import { AdminNotFound } from '../AdminNotFound';
import { ADMIN_KEY } from '../adminQueries';
import { PageHeading } from '../layout/PageHeading';
import { strings } from '../strings';
import { Notice, useNotice } from '../ui/Notice';
import { QueryContent } from '../ui/QueryContent';
import { useArrivalNotice, type Arrival } from '../ui/useArrivalNotice';
import { LIST_PATH, RESOURCE, useCategories, useTechnologies } from './lookups';
import { projectName, projectStatus } from './projectFields';
import { ProjectForm } from './ProjectForm';

const texts = strings.projects;

function BackLink() {
  return (
    <Link
      to={LIST_PATH}
      className="inline-flex min-h-11 items-center self-start text-base text-muted underline-offset-4 hover:text-fg hover:underline"
    >
      {texts.back}
    </Link>
  );
}

interface LookupsProps {
  onRetry: () => void;
  children: (categories: AdminCategory[], technologies: AdminTechnology[]) => ReactNode;
}

// The form needs both before it opens: a select cannot start on an option it does not have.
function Lookups({ onRetry, children }: LookupsProps) {
  const categories = useCategories();
  const technologies = useTechnologies();

  return (
    <QueryContent query={categories} onRetry={onRetry}>
      {(categoryRows) => (
        <QueryContent query={technologies} onRetry={onRetry}>
          {(technologyRows) => children(categoryRows, technologyRows)}
        </QueryContent>
      )}
    </QueryContent>
  );
}

export function NewProjectPage() {
  const heading = useRef<HTMLHeadingElement>(null);

  return (
    <>
      <BackLink />
      <PageHeading title={texts.create} ref={heading} />
      <Lookups onRetry={() => heading.current?.focus()}>
        {(categories, technologies) => (
          <ProjectForm
            project={null}
            categories={categories}
            technologies={technologies}
            onUpdated={() => {}}
            onImages={() => {}}
            onStart={() => {}}
          />
        )}
      </Lookups>
    </>
  );
}

export function EditProjectPage() {
  const { id = '' } = useParams();
  // Anything else is a wrong address. Up to 9 digits, which always fit in the database's integer.
  return /^[1-9]\d{0,8}$/.test(id) ? <ProjectEditor id={Number(id)} /> : <AdminNotFound />;
}

function ProjectEditor({ id }: { id: number }) {
  const client = useQueryClient();
  const { heading, notice, notify, clear } = useNotice();
  useArrivalNotice(notify);
  const queryKey = [ADMIN_KEY, RESOURCE, id];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => getAdminProject(id, signal),
    // Forgotten on leaving the screen. A form only reads its data once, so it must never start
    // from an old copy while the new one loads.
    gcTime: 0,
  });
  const project = query.data;

  // Only before the form opens. After that, saving is what says so: leaving on its own would lose
  // what was typed.
  if (!project && isGone(query.error)) {
    const arrival: Arrival = { message: adminErrorMessage(query.error), tone: 'error' };
    return <Navigate to={LIST_PATH} replace state={{ arrival }} />;
  }

  const onRetry = () => heading.current?.focus();

  return (
    <>
      <BackLink />
      <PageHeading
        title={project ? texts.editItem(projectName(project)) : texts.edit}
        ref={heading}
      />
      {project && <ProjectState project={project} />}
      <Notice notice={notice} />
      <QueryContent query={query} onRetry={onRetry}>
        {(current) => (
          <Lookups onRetry={onRetry}>
            {(categories, technologies) => (
              <ProjectForm
                project={current}
                categories={categories}
                technologies={technologies}
                onUpdated={(updated) => client.setQueryData(queryKey, updated)}
                onImages={(images) =>
                  client.setQueryData<AdminProject>(queryKey, (old) => old && { ...old, images })
                }
                onStart={clear}
              />
            )}
          </Lookups>
        )}
      </QueryContent>
    </>
  );
}

function ProjectState({ project }: { project: AdminProject }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="m-0 text-base">
        {texts.status}: <strong className="font-semibold">{projectStatus(project)}</strong>
      </p>
      {project.status === 'published' && !project.deactivatedAt && (
        <PillLink
          href={`/es/projects/${project.slug}`}
          variant="secondary"
          newTabLabel={texts.newTab}
        >
          {texts.viewOnSite}
        </PillLink>
      )}
    </div>
  );
}
