import { useLocation } from 'react-router-dom';

/**
 * Where the course catalog lives for the current area: inside the student or
 * admin workspace it opens within the app shell, elsewhere it is the public page.
 */
export function useCatalogBase() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/student')) return '/student/catalog';
  if (pathname.startsWith('/admin')) return '/admin/catalog';
  if (pathname.startsWith('/teacher')) return '/teacher/catalog';
  return '/courses';
}
