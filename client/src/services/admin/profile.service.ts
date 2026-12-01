import { adminClient } from './adminClient';

export interface ProfileInput {
  fullName: string;
  location: string | null;
  publicEmail: string | null;
  roleEs: string | null;
  headlineEs: string | null;
  introEs: string | null;
  bioEs: string | null;
  availabilityEs: string | null;
  cvUrlEs: string | null;
  roleEn: string | null;
  headlineEn: string | null;
  introEn: string | null;
  bioEn: string | null;
  availabilityEn: string | null;
  cvUrlEn: string | null;
}

export interface AdminProfile extends ProfileInput {
  updatedAt: string;
}

// A single record, created by the seed: no id, and it is never created or deleted from here.
export const getAdminProfile = (signal?: AbortSignal) =>
  adminClient.get<AdminProfile>('/profile', { signal }).then((body) => body.data);

export const updateProfile = (changes: Partial<ProfileInput>) =>
  adminClient.patch<AdminProfile>('/profile', changes).then((body) => body.data);
