import { useQuery } from '@tanstack/react-query';
import { getAdminCategories } from '../../../services/admin/categories.service';
import { getAdminTechnologies } from '../../../services/admin/technologies.service';
import { ADMIN_KEY } from '../adminQueries';

export const RESOURCE = 'projects';
export const LIST_PATH = '/admin/projects';

// The same keys as the screens of the catalog, so a change there also refreshes these.
export const useCategories = () =>
  useQuery({
    queryKey: [ADMIN_KEY, 'categories'],
    queryFn: ({ signal }) => getAdminCategories(signal),
  });

export const useTechnologies = () =>
  useQuery({
    queryKey: [ADMIN_KEY, 'technologies'],
    queryFn: ({ signal }) => getAdminTechnologies(signal),
  });
