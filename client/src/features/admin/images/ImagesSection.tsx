import { strings } from '../strings';

interface ImagesSectionProps {
  id: string;
  // Why there is nothing to do here yet.
  body: string;
}

// Of a project or an experience that is not created yet: there is nothing to add images to.
export function ImagesSection({ id, body }: ImagesSectionProps) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-card border border-border bg-subtle p-5"
    >
      <h2 id={id} tabIndex={-1} className="m-0 text-lg font-semibold">
        {strings.images.title}
      </h2>
      <p className="m-0 text-base text-muted">{body}</p>
    </section>
  );
}
