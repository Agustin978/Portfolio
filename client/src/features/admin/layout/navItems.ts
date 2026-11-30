import { strings } from '../strings';

export const navItems = [
  { to: '/admin', label: strings.nav.home },
  { to: '/admin/projects', label: strings.nav.projects },
  { to: '/admin/experiences', label: strings.nav.experiences },
  { to: '/admin/categories', label: strings.nav.categories },
  { to: '/admin/technologies', label: strings.nav.technologies },
  { to: '/admin/social-links', label: strings.nav.socialLinks },
  { to: '/admin/profile', label: strings.nav.profile },
  { to: '/admin/messages', label: strings.nav.messages },
] as const;
