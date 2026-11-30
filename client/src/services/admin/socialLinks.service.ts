import { adminClient } from './adminClient';

export interface SocialLinkInput {
  platform: string;
  url: string;
  isVisible: boolean;
  sortOrder: number;
}

export interface AdminSocialLink extends SocialLinkInput {
  id: number;
}

const PATH = '/social-links';

export const getAdminSocialLinks = (signal?: AbortSignal) =>
  adminClient.get<AdminSocialLink[]>(PATH, { signal }).then((body) => body.data);

export const createSocialLink = (input: SocialLinkInput) =>
  adminClient.post<AdminSocialLink>(PATH, input).then((body) => body.data);

// There is no delete: a link is hidden with isVisible.
export const updateSocialLink = (id: number, changes: Partial<SocialLinkInput>) =>
  adminClient.patch<AdminSocialLink>(`${PATH}/${id}`, changes).then((body) => body.data);
