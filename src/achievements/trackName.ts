import type { Project } from '../projects/store';
/** Only call after a successful persistent save/rename, never from draft input. */
export function isZdjTrack(project: Pick<Project, 'name' | 'code'>): boolean {
  return project.name.trim().toLowerCase() === 'zdj' && project.code.trim().length > 0;
}
