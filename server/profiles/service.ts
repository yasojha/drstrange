import {validateProfile, InvalidProfileError} from './domain.js';
import type {ProfileRepository} from './repository.js';

export class UnauthorizedProfileError extends Error {}
function subject(ownerId: string): string {
  if (typeof ownerId !== 'string' || !ownerId.trim() || ownerId.length > 512) throw new UnauthorizedProfileError('Sign in to manage profiles.');
  return ownerId;
}
function profileId(id: string): string {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new InvalidProfileError('Invalid profile ID.');
  return id;
}
/** Application layer: no SQL, vendor SDK, HTTP or browser storage. */
export function createProfileService(repository: ProfileRepository, newId = () => crypto.randomUUID()) {
  return {
    list: (ownerId: string) => repository.list(subject(ownerId)),
    find: (ownerId: string, id: string) => repository.find(subject(ownerId), profileId(id)),
    create: (ownerId: string, input: unknown) => repository.create(subject(ownerId), profileId(newId()), validateProfile(input)),
    update: (ownerId: string, id: string, input: unknown) => repository.update(subject(ownerId), profileId(id), validateProfile(input)),
    remove: (ownerId: string, id: string) => repository.remove(subject(ownerId), profileId(id)),
  };
}
