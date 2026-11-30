// The panel's chunk. Every lazy component of the panel goes through this one import(): the build
// adds its preload code to each import() it finds, and that would end up in the public bundle.
export const loadAdmin = () => import('../features/admin');
