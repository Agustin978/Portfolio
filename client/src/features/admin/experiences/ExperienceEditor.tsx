import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { PillLink } from '../../../components/ui/PillLink';
import {
  getAdminExperience,
  type AdminExperience,
} from '../../../services/admin/experiences.service';
import type { AdminTechnology } from '../../../services/admin/technologies.service';
import { adminErrorMessage, isGone } from '../adminErrors';
import { AdminNotFound } from '../AdminNotFound';
import { ADMIN_KEY } from '../adminQueries';
import { PageHeading } from '../layout/PageHeading';
import { useTechnologies } from '../projects/lookups';
import { strings } from '../strings';
import { Notice, useNotice } from '../ui/Notice';
import { QueryContent } from '../ui/QueryContent';
import { useArrivalNotice, type Arrival } from '../ui/useArrivalNotice';
import { experienceName, experienceStatus } from './experienceFields';
import { ExperienceForm } from './ExperienceForm';
import { LIST_PATH, RESOURCE } from './lookups';

const texts = strings.experiences;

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
  children: (technologies: AdminTechnology[]) => ReactNode;
}

// The checkboxes need the technologies before the form opens.
function Lookups({ onRetry, children }: LookupsProps) {
  const technologies = useTechnologies();
  return (
    <QueryContent query={technologies} onRetry={onRetry}>
      {(rows) => children(rows)}
    </QueryContent>
  );
}

export function NewExperiencePage() {
  const heading = useRef<HTMLHeadingElement>(null);

  return (
    <>
      <BackLink />
      <PageHeading title={texts.create} ref={heading} />
      <Lookups onRetry={() => heading.current?.focus()}>
        {(technologies) => (
          <ExperienceForm
            experience={null}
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

export function EditExperiencePage() {
  const { id = '' } = useParams();
  // Anything else is a wrong address. Up to 9 digits, which always fit in the database's integer.
  return /^[1-9]\d{0,8}$/.test(id) ? <ExperienceEditor id={Number(id)} /> : <AdminNotFound />;
}

function ExperienceEditor({ id }: { id: number }) {
  const client = useQueryClient();
  const { heading, notice, notify, clear } = useNotice();
  useArrivalNotice(notify);
  const queryKey = [ADMIN_KEY, RESOURCE, id];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => getAdminExperience(id, signal),
    // Forgotten on leaving the screen. A form only reads its data once, so it must never start
    // from an old copy while the new one loads.
    gcTime: 0,
  });
  const experience = query.data;

  // Only before the form opens. After that, saving is what says so: leaving on its own would lose
  // what was typed.
  if (!experience && isGone(query.error)) {
    const arrival: Arrival = { message: adminErrorMessage(query.error), tone: 'error' };
    return <Navigate to={LIST_PATH} replace state={{ arrival }} />;
  }

  const onRetry = () => heading.current?.focus();

  return (
    <>
      <BackLink />
      <PageHeading
        title={experience ? texts.editItem(experienceName(experience)) : texts.edit}
        ref={heading}
      />
      {experience && <ExperienceState experience={experience} />}
      <Notice notice={notice} />
      <QueryContent query={query} onRetry={onRetry}>
        {(current) => (
          <Lookups onRetry={onRetry}>
            {(technologies) => (
              <ExperienceForm
                experience={current}
                technologies={technologies}
                onUpdated={(updated) => client.setQueryData(queryKey, updated)}
                onImages={(images) =>
                  client.setQueryData<AdminExperience>(queryKey, (old) => old && { ...old, images })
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

function ExperienceState({ experience }: { experience: AdminExperience }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="m-0 text-base">
        {texts.status}: <strong className="font-semibold">{experienceStatus(experience)}</strong>
      </p>
      {experience.status === 'published' && !experience.deactivatedAt && (
        // Experiences have no page of their own: they are a section of the home page.
        <PillLink href="/es#experiencia" variant="secondary" newTabLabel={strings.projects.newTab}>
          {texts.viewOnSite}
        </PillLink>
      )}
    </div>
  );
}
