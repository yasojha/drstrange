import type {ProfileInput, SavedProfile} from './domain.ts';

/** Inbound identity must be a verified auth subject, never client-supplied data. */
export interface ProfileRepository {
  list(ownerId: string): Promise<SavedProfile[]>;
  find(ownerId: string, id: string): Promise<SavedProfile | null>;
  create(ownerId: string, id: string, input: ProfileInput): Promise<SavedProfile>;
  update(ownerId: string, id: string, input: ProfileInput): Promise<SavedProfile | null>;
  remove(ownerId: string, id: string): Promise<boolean>;
}
