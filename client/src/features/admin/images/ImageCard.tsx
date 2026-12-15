import { imageSources } from '../../../lib/imageUrl';
import type { AdminImage, ImageChanges } from '../../../services/admin/images.service';
import { keepFieldFocus } from '../forms/FormActions';
import { FormAlert } from '../forms/FormAlert';
import { strings } from '../strings';
import { rowActionClassName } from '../ui/RowActions';
import { AltTextForm } from './AltTextForm';

const texts = strings.images;

interface ImageCardProps {
  image: AdminImage;
  position: number;
  total: number;
  // Only projects have a cover.
  withCover: boolean;
  // The actions that change the list cannot be used now.
  locked: boolean;
  // A published, active project cannot lose its only image.
  keepsLastImage: boolean;
  // What went wrong with the last action on this image, and how to try again if that can help.
  error?: { message: string; retry?: () => void };
  onMove: (delta: -1 | 1) => void;
  onCover: () => void;
  onRemove: () => void;
  saveTexts: (changes: ImageChanges) => Promise<AdminImage>;
  onGone: (error: unknown) => void;
  onDirty: (dirty: boolean) => void;
}

export const moveButtonId = (imageId: number, delta: -1 | 1) =>
  `image-${imageId}-${delta < 0 ? 'before' : 'after'}`;

export function ImageCard({
  image,
  position,
  total,
  withCover,
  locked,
  keepsLastImage,
  error,
  onMove,
  onCover,
  onRemove,
  saveTexts,
  onGone,
  onDirty,
}: ImageCardProps) {
  const name = texts.name(position);
  const headingId = `image-${image.id}-heading`;
  const coverReasonId = `image-${image.id}-cover-reason`;
  const removeReasonId = `image-${image.id}-remove-reason`;
  const isCover = withCover && image.isCover === true;
  const isLast = total === 1 && keepsLastImage;
  // The smallest width there is: enough for a thumbnail, and it never upscales.
  const { src } = imageSources({ url: image.url, width: Math.min(image.width, 400) });

  // aria-disabled, not disabled: a button that becomes unusable while it has the focus (the first
  // one after moving to the first place) keeps it, instead of sending it to the start of the page.
  const action = (disabled: boolean, tone: 'default' | 'danger' = 'default') => ({
    'aria-disabled': disabled,
    className: `${rowActionClassName(tone)} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`,
  });

  return (
    <li
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-surface p-4"
    >
      <img
        src={src}
        width={image.width}
        height={image.height}
        alt={image.altEs ?? ''}
        loading="lazy"
        decoding="async"
        // The real proportions are known before it loads, so nothing below it jumps.
        className="h-auto max-h-64 w-full rounded-xl bg-subtle object-contain"
      />
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={headingId} className="m-0 text-base font-semibold">
          {texts.position(position, total)}
        </h3>
        {isCover && (
          <span className="rounded-pill bg-fg px-3 py-1 text-sm font-medium text-bg">
            ★ {texts.cover}
          </span>
        )}
        {image.altEs === null && image.altEn === null && (
          <span className="rounded-pill bg-warning-soft px-3 py-1 text-sm font-medium text-warning">
            {texts.noAlt}
          </span>
        )}
      </div>

      <AltTextForm image={image} save={saveTexts} onGone={onGone} onDirty={onDirty} />

      {error && <FormAlert message={error.message} onRetry={error.retry} />}

      <div className="flex flex-col gap-2">
        {/* Pressing does not take the focus from a text field (see keepFieldFocus); the click does,
            so a phone's keyboard closes and a dialog gives the focus back to its button. */}
        <div className="flex flex-wrap gap-2" {...keepFieldFocus}>
          <button
            id={moveButtonId(image.id, -1)}
            type="button"
            aria-label={texts.moveBeforeItem(name)}
            onClick={(event) => {
              event.currentTarget.focus();
              if (!locked && position > 1) onMove(-1);
            }}
            {...action(locked || position === 1)}
          >
            {texts.moveBefore}
          </button>
          <button
            id={moveButtonId(image.id, 1)}
            type="button"
            aria-label={texts.moveAfterItem(name)}
            onClick={(event) => {
              event.currentTarget.focus();
              if (!locked && position < total) onMove(1);
            }}
            {...action(locked || position === total)}
          >
            {texts.moveAfter}
          </button>
          {withCover && (
            <button
              type="button"
              aria-label={texts.useAsCoverItem(name)}
              aria-describedby={isCover ? coverReasonId : undefined}
              onClick={(event) => {
                event.currentTarget.focus();
                if (!locked && !isCover) onCover();
              }}
              {...action(locked || isCover)}
            >
              {texts.useAsCover}
            </button>
          )}
          <button
            type="button"
            aria-label={texts.removeItem(position)}
            aria-describedby={isLast ? removeReasonId : undefined}
            onClick={(event) => {
              event.currentTarget.focus();
              if (!locked && !isLast) onRemove();
            }}
            {...action(locked || isLast, 'danger')}
          >
            {texts.remove}
          </button>
        </div>
        {isCover && (
          <p id={coverReasonId} className="m-0 text-sm text-muted">
            {texts.isCover}
          </p>
        )}
        {isLast && (
          <p id={removeReasonId} className="m-0 text-sm text-muted">
            {texts.lastImage}
          </p>
        )}
      </div>
    </li>
  );
}
