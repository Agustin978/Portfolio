import type { AdminProjectImage } from '../../../services/admin/projects.service';
import { strings } from '../strings';

const texts = strings.projects;

interface ImagesSectionProps {
  // Of the heading, which takes the focus when a message sends the person here.
  id: string;
  // null until the project is created: there is nothing to add them to.
  images: AdminProjectImage[] | null;
}

// Holds the place of the image manager that PR 5 adds.
export function ImagesSection({ id, images }: ImagesSectionProps) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-card border border-border bg-subtle p-5"
    >
      <h2 id={id} tabIndex={-1} className="m-0 text-lg font-semibold">
        {texts.images}
      </h2>
      <p className="m-0 text-base text-muted">
        {images === null
          ? texts.imagesAfterSaving
          : [
              texts.imagesCount(images.length),
              images.some(({ isCover }) => isCover) ? texts.hasCover : texts.hasNoCover,
              texts.imagesPending,
            ].join(' ')}
      </p>
    </section>
  );
}
