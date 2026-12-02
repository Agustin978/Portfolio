import { useEffect, useRef, useState } from 'react';
import { canRetry } from '../../../lib/apiErrors';
import { CLIENT_ERROR_CODES } from '../../../services/apiClient';
import {
  uploadImage,
  type AdminImage,
  type ImageOwner,
} from '../../../services/admin/images.service';
import { adminErrorMessage, hasCode } from '../adminErrors';
import { strings } from '../strings';
import { readImageSize } from './imageSize';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGES, MAX_PIXELS } from './limits';

const texts = strings.images;

export type UploadState = 'queued' | 'uploading' | 'done' | 'failed';

export interface Upload {
  key: number;
  file: File;
  state: UploadState;
  // Why it failed.
  message?: string;
  // Whether trying again can help.
  retryable?: boolean;
}

// What the images belong to no longer exists.
export const ownerGone = (error: unknown) =>
  hasCode(error, 'PROJECT_NOT_FOUND', 'EXPERIENCE_NOT_FOUND');

// Rounded up: a file of 5 MB and a few bytes must not read "5 MB, and the limit is 5 MB".
const decimal = (value: number) =>
  (Math.ceil(value * 10) / 10).toLocaleString('es-AR', { maximumFractionDigits: 1 });

// Checked before sending. The server still has the last word: it reads what the file really
// contains, and it has its own limits.
export async function checkFile(file: File): Promise<string | null> {
  if (!IMAGE_TYPES.includes(file.type)) return texts.unsupported;
  if (file.size > MAX_IMAGE_BYTES) return texts.tooHeavy(decimal(file.size / 1024 / 1024));
  const size = await readImageSize(file);
  if (size && size.width * size.height > MAX_PIXELS) {
    return texts.tooManyPixels(
      decimal((size.width * size.height) / 1_000_000),
      size.width,
      size.height,
    );
  }
  return null;
}

interface UploadsOptions<Image extends AdminImage> {
  owner: ImageOwner;
  ownerId: number;
  // How many there are now. Only the free places are filled.
  count: number;
  onUploaded: (image: Image) => void;
  // An answer that does not say whether the image arrived.
  onUnsure: () => void;
  onGone: (error: unknown) => void;
  announce: (message: string) => void;
}

// Uploads one file at a time, in the order they were chosen. One that fails does not stop the
// others, except when the limit is reached or the owner no longer exists.
export function useUploads<Image extends AdminImage>({
  owner,
  ownerId,
  count,
  onUploaded,
  onUnsure,
  onGone,
  announce,
}: UploadsOptions<Image>) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  // The same list, for the loop: it must see changes before the next render.
  const list = useRef<Upload[]>([]);
  const images = useRef(count);
  const running = useRef(false);
  const nextKey = useRef(0);
  const latest = useRef({ onUploaded, onUnsure, onGone, announce });

  useEffect(() => {
    images.current = count;
    latest.current = { onUploaded, onUnsure, onGone, announce };
  });

  const update = (change: (uploads: Upload[]) => Upload[]) => {
    list.current = change(list.current);
    setUploads(list.current);
  };
  const set = (key: number, changes: Partial<Upload>) =>
    update((uploads) =>
      uploads.map((upload) => (upload.key === key ? { ...upload, ...changes } : upload)),
    );
  // Everything still waiting gets the same answer.
  const stopWaiting = (message: string) =>
    update((uploads) =>
      uploads.map((upload) =>
        upload.state === 'queued'
          ? { ...upload, state: 'failed', message, retryable: false }
          : upload,
      ),
    );

  const drain = async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (
        let next = list.current.find(({ state }) => state === 'queued');
        next;
        next = list.current.find(({ state }) => state === 'queued')
      ) {
        if (images.current >= MAX_IMAGES) {
          stopWaiting(texts.limit);
          break;
        }
        const { key, file } = next;
        set(key, { state: 'uploading', message: undefined });
        try {
          const image = (await uploadImage(owner, ownerId, file)) as Image;
          images.current += 1;
          set(key, { state: 'done' });
          latest.current.onUploaded(image);
          latest.current.announce(texts.uploaded(file.name));
        } catch (error) {
          if (ownerGone(error)) {
            set(key, { state: 'failed', message: adminErrorMessage(error), retryable: false });
            stopWaiting(adminErrorMessage(error));
            latest.current.onGone(error);
            break;
          }
          if (hasCode(error, 'IMAGE_LIMIT_REACHED')) {
            set(key, { state: 'failed', message: texts.limit, retryable: false });
            stopWaiting(texts.limit);
            // Others were added somewhere else.
            latest.current.onUnsure();
            break;
          }
          const unsure = hasCode(error, CLIENT_ERROR_CODES.timeout);
          if (unsure) latest.current.onUnsure();
          set(key, {
            state: 'failed',
            message: unsure ? texts.uploadTimeout : adminErrorMessage(error),
            retryable: canRetry(error),
          });
        }
      }
    } finally {
      running.current = false;
    }
  };

  const add = async (files: File[]) => {
    const problems = await Promise.all(files.map(checkFile));
    // A new choice replaces what already finished well.
    const kept = list.current.filter(({ state }) => state !== 'done');
    let free = MAX_IMAGES - images.current - kept.filter(({ state }) => state !== 'failed').length;
    const added = files.map((file, index): Upload => {
      const key = (nextKey.current += 1);
      const problem = problems[index];
      if (problem) return { key, file, state: 'failed', message: problem, retryable: false };
      if (free <= 0) return { key, file, state: 'failed', message: texts.limit, retryable: false };
      free -= 1;
      return { key, file, state: 'queued' };
    });
    update(() => [...kept, ...added]);
    await drain();
  };

  const retry = (key: number) => {
    set(key, { state: 'queued', message: undefined, retryable: undefined });
    void drain();
  };

  const discard = (key: number) =>
    update((uploads) => uploads.filter((upload) => upload.key !== key));

  return {
    uploads,
    busy: uploads.some(({ state }) => state === 'queued' || state === 'uploading'),
    add,
    retry,
    discard,
  };
}
