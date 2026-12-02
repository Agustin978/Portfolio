import { strings } from '../strings';

const texts = strings.projects;

// Of a project that is not created yet: there is nothing to add images to.
export function ImagesSection({ id }: { id: string }) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-card border border-border bg-subtle p-5"
    >
      <h2 id={id} tabIndex={-1} className="m-0 text-lg font-semibold">
        {texts.images}
      </h2>
      <p className="m-0 text-base text-muted">{texts.imagesAfterSaving}</p>
    </section>
  );
}
