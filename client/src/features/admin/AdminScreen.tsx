import type { ComponentType } from 'react';
import { useLocation } from 'react-router';
import { AdminNotFound } from './AdminNotFound';
import { CategoriesPage } from './catalog/CategoriesPage';
import { ProfilePage } from './catalog/ProfilePage';
import { SocialLinksPage } from './catalog/SocialLinksPage';
import { TechnologiesPage } from './catalog/TechnologiesPage';
import { DashboardPage } from './dashboard/DashboardPage';
import { EditExperiencePage, NewExperiencePage } from './experiences/ExperienceEditor';
import { ExperiencesPage } from './experiences/ExperiencesPage';
import { PendingPage } from './PendingPage';
import { EditProjectPage, NewProjectPage } from './projects/ProjectEditor';
import { ProjectsPage } from './projects/ProjectsPage';

// One entry per path of app/adminRoutes.tsx. Anything else, such as "*", is not found.
const screens: Record<string, ComponentType> = {
  '': DashboardPage,
  projects: ProjectsPage,
  'projects/new': NewProjectPage,
  'projects/:id': EditProjectPage,
  experiences: ExperiencesPage,
  'experiences/new': NewExperiencePage,
  'experiences/:id': EditExperiencePage,
  categories: CategoriesPage,
  technologies: TechnologiesPage,
  'social-links': SocialLinksPage,
  profile: ProfilePage,
  messages: PendingPage,
  'messages/:id': PendingPage,
};

export function AdminScreen({ path }: { path: string }) {
  const { pathname } = useLocation();
  const Screen = screens[path] ?? AdminNotFound;
  // A new path is always a new screen: going from one project to another must not keep the first
  // one's form.
  return <Screen key={pathname} />;
}
