import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { canRetry } from '../../../lib/apiErrors';
import {
  removeImage,
  reorderImages,
  updateImage,
  type AdminImage,
  type ImageChanges,
  type ImageOwner,
} from '../../../services/admin/images.service';
import { adminErrorMessage, hasCode } from '../adminErrors';
import { strings } from '../strings';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Notice, useNotice } from '../ui/Notice';
import { StatusRegion } from '../ui/StatusRegion';
import { ImageCard, moveButtonId } from './ImageCard';
import { IMAGE_TYPES, MAX_IMAGES } from './limits';
import { ownerGone, useUploads, type Upload } from './useUploads';

const texts = strings.images;

// What is on screen is out of date.
const outdated = (error: unknown) =>
  hasCode(error, 'INVALID_IMAGE_ORDER', 'COVER_CONFLICT', 'IMAGE_NOT_FOUND');

interface ImageManagerProps<Image extends AdminImage> {
  // A project or an experience. Only projects have a cover.
  owner: ImageOwner;
  ownerId: number;
  // Of the heading. Messages elsewhere on the screen link to it.
  headingId: string;
  // Always the latest list, in its order.
  images: Image[];
  // A published, active project cannot lose its only image.
  keepsLastImage: boolean;
  // A new list, after any change.
  onImages: (images: Image[]) => void;
  // Asks the server again. Resolves to the new list, if it could get it.
  reload: () => Promise<Image[] | undefined>;
  onGone: (error: unknown) => void;
  // Whether any text of an image is unsaved.
  onDirtyChange: (dirty: boolean) => void;
}

// Uploads, texts, cover, order and removal. Every change is saved on its own, at once.
export function ImageManager<Image extends AdminImage>({
  owner,
  ownerId,
  headingId,
  images,
  keepsLastImage,
  onImages,
  reload,
  onGone,
  onDirtyChange,
}: ImageManagerProps<Image>) {
  const withCover = owner === 'projects';
  const inputId = `${headingId}-input`;
  const { heading, notice, notify, clear } = useNotice();
  const [announcement, setAnnouncement] = useState('');
  const [errors, setErrors] = useState<{
    imageId: number;
    message: string;
    retry?: () => void;
  } | null>(null);
  const [removing, setRemoving] = useState<{ image: Image; position: number } | null>(null);
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  // The button that keeps the focus after a move, once the image is in its new place.
  const [focusTarget, setFocusTarget] = useState<{
    buttonId: string;
    imageId: number;
    index: number;
  } | null>(null);
  const dirty = useRef(new Set<number>());

  // The last list, even before it is drawn: two uploads can finish between two renders.
  const latestImages = useRef(images);
  useEffect(() => {
    latestImages.current = images;
  }, [images]);
  const apply = (next: Image[]) => {
    latestImages.current = next;
    onImages(next);
  };

  const uploads = useUploads<Image>({
    owner,
    ownerId,
    count: images.length,
    onUploaded: (image) => apply([...latestImages.current, image]),
    onUnsure: () => void reload(),
    onGone,
    announce: setAnnouncement,
  });

  useEffect(() => {
    if (!focusTarget || images[focusTarget.index]?.id !== focusTarget.imageId) return;
    document.getElementById(focusTarget.buttonId)?.focus();
    setFocusTarget(null);
  }, [focusTarget, images]);

  const locked = working || uploads.busy;

  const run = async (imageId: number, action: () => Promise<void>) => {
    if (busy.current || uploads.busy) return;
    busy.current = true;
    setWorking(true);
    setErrors(null);
    clear();
    try {
      await action();
    } catch (error) {
      if (ownerGone(error)) onGone(error);
      else {
        if (outdated(error)) await reload();
        setErrors({
          imageId,
          message: adminErrorMessage(error),
          retry: canRetry(error) ? () => void run(imageId, action) : undefined,
        });
      }
    } finally {
      busy.current = false;
      setWorking(false);
    }
  };

  const move = (image: Image, delta: -1 | 1) =>
    run(image.id, async () => {
      const ids = latestImages.current.map(({ id }) => id);
      const from = ids.indexOf(image.id);
      const to = from + delta;
      [ids[from], ids[to]] = [ids[to]!, ids[from]!];
      const ordered = (await reorderImages(owner, ownerId, ids)) as Image[];
      apply(ordered);
      setFocusTarget({ buttonId: moveButtonId(image.id, delta), imageId: image.id, index: to });
      setAnnouncement(texts.moved(to + 1, ids.length));
    });

  const makeCover = (image: Image, position: number) =>
    run(image.id, async () => {
      const updated = (await updateImage(owner, ownerId, image.id, { isCover: true })) as Image;
      apply(
        latestImages.current.map((each) =>
          each.id === updated.id ? updated : { ...each, isCover: false },
        ),
      );
      setAnnouncement(texts.coverChanged(position));
    });

  const saveTexts = async (image: Image, changes: ImageChanges) => {
    const updated = (await updateImage(owner, ownerId, image.id, changes)) as Image;
    apply(latestImages.current.map((each) => (each.id === updated.id ? updated : each)));
    return updated;
  };

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    // So that choosing the same file again also counts.
    event.target.value = '';
    if (files.length === 0) return;
    clear();
    void uploads.add(files);
  };

  const full = images.length >= MAX_IMAGES;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-5 rounded-card border border-border bg-subtle p-5"
    >
      <h2 id={headingId} ref={heading} tabIndex={-1} className="m-0 text-lg font-semibold">
        {texts.title}{' '}
        <span className="font-normal text-muted">({texts.count(images.length, MAX_IMAGES)})</span>
      </h2>
      <StatusRegion message={announcement} visuallyHidden />
      <Notice notice={notice} />

      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          {texts.choose}
        </label>
        <input
          id={inputId}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          multiple
          disabled={full}
          aria-describedby={`${inputId}-hint`}
          onChange={choose}
          className="min-h-12 w-full max-w-md cursor-pointer rounded-xl border border-border-field bg-surface text-base text-muted file:mr-4 file:min-h-12 file:cursor-pointer file:rounded-pill file:border-0 file:bg-fg file:px-5 file:text-base file:font-medium file:text-bg disabled:cursor-not-allowed disabled:opacity-60"
        />
        <p id={`${inputId}-hint`} className="m-0 text-sm leading-normal text-muted">
          {full ? texts.full : texts.chooseHint}
        </p>
      </div>

      {uploads.uploads.length > 0 && (
        <UploadList uploads={uploads.uploads} onRetry={uploads.retry} onDiscard={uploads.discard} />
      )}
      {uploads.busy && images.length > 0 && (
        <p className="m-0 text-sm text-muted">{texts.waitUploads}</p>
      )}

      {images.length === 0 ? (
        <p className="m-0 text-base text-muted">{withCover ? texts.emptyCover : texts.empty}</p>
      ) : (
        <ul aria-labelledby={headingId} className="m-0 grid list-none gap-4 p-0 lg:grid-cols-2">
          {images.map((image, index) => (
            <ImageCard
              key={image.id}
              image={image}
              position={index + 1}
              total={images.length}
              withCover={withCover}
              locked={locked}
              keepsLastImage={withCover && keepsLastImage}
              error={errors?.imageId === image.id ? errors : undefined}
              onMove={(delta) => void move(image, delta)}
              onCover={() => void makeCover(image, index + 1)}
              onRemove={() => {
                clear();
                setErrors(null);
                setRemoving({ image, position: index + 1 });
              }}
              saveTexts={(changes) => saveTexts(image, changes)}
              onGone={(error) => {
                if (ownerGone(error)) onGone(error);
                else {
                  void reload();
                  notify(adminErrorMessage(error), { tone: 'error' });
                }
              }}
              onDirty={(isDirty) => {
                if (isDirty) dirty.current.add(image.id);
                else dirty.current.delete(image.id);
                onDirtyChange(dirty.current.size > 0);
              }}
            />
          ))}
        </ul>
      )}

      {removing && (
        <RemoveDialog
          owner={owner}
          ownerId={ownerId}
          image={removing.image}
          position={removing.position}
          reload={reload}
          onRemoved={(fresh) => {
            const { image, position } = removing;
            setRemoving(null);
            const remaining = fresh ?? latestImages.current.filter(({ id }) => id !== image.id);
            apply(remaining);
            const cover = remaining.findIndex(({ isCover }) => isCover === true);
            notify(
              withCover && image.isCover && cover >= 0
                ? texts.removedNewCover(position, cover + 1)
                : texts.removed(position),
              { focusHeading: true },
            );
          }}
          onOutdated={(error) => {
            setRemoving(null);
            void reload();
            notify(adminErrorMessage(error), { tone: 'error', focusHeading: true });
          }}
          onGone={(error) => {
            setRemoving(null);
            onGone(error);
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  );
}

interface UploadListProps {
  uploads: Upload[];
  onRetry: (key: number) => void;
  onDiscard: (key: number) => void;
}

const smallButton =
  'inline-flex min-h-11 cursor-pointer items-center rounded-pill border border-border-field px-4 text-sm font-medium hover:bg-subtle';

function UploadList({ uploads, onRetry, onDiscard }: UploadListProps) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="m-0 text-base font-semibold">{texts.uploads}</h3>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {uploads.map(({ key, file, state, message, retryable }) => (
          <li
            key={key}
            className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 sm:flex-row sm:flex-wrap sm:items-center"
          >
            <span className="min-w-0 flex-1 text-base wrap-anywhere">{file.name}</span>
            <span
              className={`text-sm font-medium ${state === 'failed' ? 'text-danger' : state === 'done' ? 'text-success' : 'text-muted'}`}
            >
              {texts.states[state]}
            </span>
            {message && <span className="w-full text-sm text-danger">{message}</span>}
            {state === 'failed' && (
              <span className="flex flex-wrap gap-2">
                {retryable && (
                  <button
                    type="button"
                    aria-label={texts.retryItem(file.name)}
                    onClick={() => onRetry(key)}
                    className={smallButton}
                  >
                    {strings.errors.retry}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={texts.discardItem(file.name)}
                  onClick={() => onDiscard(key)}
                  className={smallButton}
                >
                  {texts.discard}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface RemoveDialogProps<Image extends AdminImage> {
  owner: ImageOwner;
  ownerId: number;
  image: Image;
  position: number;
  reload: () => Promise<Image[] | undefined>;
  onRemoved: (fresh: Image[] | undefined) => void;
  onOutdated: (error: unknown) => void;
  onGone: (error: unknown) => void;
  onClose: () => void;
}

function RemoveDialog<Image extends AdminImage>({
  owner,
  ownerId,
  image,
  position,
  reload,
  onRemoved,
  onOutdated,
  onGone,
  onClose,
}: RemoveDialogProps<Image>) {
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
      await removeImage(owner, ownerId, image.id);
      // The answer is empty: which image is the cover now comes from asking again.
      onRemoved(await reload().catch(() => undefined));
    } catch (error) {
      if (ownerGone(error)) onGone(error);
      else if (hasCode(error, 'IMAGE_NOT_FOUND')) onOutdated(error);
      else {
        setFailure({
          message: adminErrorMessage(error),
          final: hasCode(error, 'COVER_REQUIRED'),
        });
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      title={texts.removeTitle(texts.name(position), image.altEs ?? image.altEn)}
      description={texts.removeBody(owner)}
      confirmLabel={failure?.final ? undefined : texts.remove}
      cancelLabel={failure?.final ? strings.form.close : undefined}
      tone="danger"
      busy={busy}
      error={failure?.message}
      onConfirm={() => void confirm()}
      onCancel={onClose}
    />
  );
}
