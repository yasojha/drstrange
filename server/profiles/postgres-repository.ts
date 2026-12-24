import type {BirthDetails, ProfileInput, SavedProfile} from './domain.js';
import type {ProfileRepository} from './repository.js';

/** Driver adapter keeps Neon serverless, pg, or a test harness out of SQL repository logic. */
export interface SqlExecutor {
  query<Row>(sql: string, parameters: readonly unknown[]): Promise<readonly Row[]>;
}
interface ProfileRow {
  id: string;
  label: string;
  birth: BirthDetails;
  created_at: string;
  updated_at: string;
}
const COLUMNS = 'id, label, birth, created_at::text AS created_at, updated_at::text AS updated_at';
const toProfile = (row: ProfileRow): SavedProfile => ({
  id: row.id, label: row.label, birth: row.birth,
  createdAt: new Date(row.created_at).toISOString(),
  updatedAt: new Date(row.updated_at).toISOString(),
});
/** Parameterized SQL. Every read/write includes verified owner_id, including deletion. */
export function createPostgresProfileRepository(db: SqlExecutor): ProfileRepository {
  return {
    async list(ownerId) {
      const rows = await db.query<ProfileRow>(
        'SELECT ' + COLUMNS + ' FROM birth_profiles WHERE owner_id = $1 ORDER BY updated_at DESC, id', [ownerId]
      );
      return rows.map(toProfile);
    },
    async find(ownerId, id) {
      const [row] = await db.query<ProfileRow>(
        'SELECT ' + COLUMNS + ' FROM birth_profiles WHERE owner_id = $1 AND id = $2', [ownerId, id]
      );
      return row ? toProfile(row) : null;
    },
    async create(ownerId, id, input: ProfileInput) {
      const [row] = await db.query<ProfileRow>(
        'INSERT INTO birth_profiles (owner_id, id, label, birth) VALUES ($1, $2, $3, $4::jsonb) RETURNING ' + COLUMNS,
        [ownerId, id, input.label, JSON.stringify(input.birth)]
      );
      if (!row) throw new Error('Profile insert returned no row.');
      return toProfile(row);
    },
    async update(ownerId, id, input: ProfileInput) {
      const [row] = await db.query<ProfileRow>(
        'UPDATE birth_profiles SET label = $3, birth = $4::jsonb, updated_at = now() WHERE owner_id = $1 AND id = $2 RETURNING ' + COLUMNS,
        [ownerId, id, input.label, JSON.stringify(input.birth)]
      );
      return row ? toProfile(row) : null;
    },
    async remove(ownerId, id) {
      const rows = await db.query<{id: string}>('DELETE FROM birth_profiles WHERE owner_id = $1 AND id = $2 RETURNING id', [ownerId, id]);
      return rows.length === 1;
    },
  };
}
