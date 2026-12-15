import { adminClient } from './adminClient';

// What the images belong to. Both use the same endpoints; only projects have a cover.
export type ImageOwner = 'projects' | 'experiences';

export interface AdminImage {
  id: number;
  url: string;
  width: number;
  height: number;
  altEs: string | null;
  altEn: string | null;
  sortOrder: number;
  // Only in the images of a project.
  isCover?: boolean;
}

export interface ImageChanges {
  altEs?: string | null;
  altEn?: string | null;
  isCover?: true;
}

const path = (owner: ImageOwner, ownerId: number) => `/${owner}/${ownerId}/images`;

// One file per request: the server accepts no more, and it keeps the order they were chosen in.
export function uploadImage(owner: ImageOwner, ownerId: number, file: File) {
  const body = new FormData();
  body.append('image', file);
  return adminClient.post<AdminImage>(path(owner, ownerId), body).then(({ data }) => data);
}

export const updateImage = (
  owner: ImageOwner,
  ownerId: number,
  imageId: number,
  changes: ImageChanges,
) =>
  adminClient
    .patch<AdminImage>(`${path(owner, ownerId)}/${imageId}`, changes)
    .then(({ data }) => data);

// Every image, in the new order. The answer is the whole list.
export const reorderImages = (owner: ImageOwner, ownerId: number, imageIds: number[]) =>
  adminClient
    .put<AdminImage[]>(`${path(owner, ownerId)}/order`, { imageIds })
    .then(({ data }) => data);

export const removeImage = (owner: ImageOwner, ownerId: number, imageId: number) =>
  adminClient.delete<null>(`${path(owner, ownerId)}/${imageId}`).then(() => undefined);
