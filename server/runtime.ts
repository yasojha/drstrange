import pg from 'pg';
import type {AppDependencies} from './app.module.js';
import {createGoogleAuth} from './auth/better-auth.js';
import {createPostgresProfileRepository} from './profiles/postgres-repository.js';

type Environment = Readonly<Record<string, string | undefined>>;
export function runtimeConfiguration(env: Environment) {
  const origin = env.APP_ORIGIN ?? (env.VERCEL_ENV === 'production' ? 'https://v-dimensions.vercel.app' : '');
  const required = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'GCP_CLIENT_ID', 'GCP_CLIENT_SECRET'] as const;
  if (!origin || required.some(key => !env[key])) return null;
  const url = new URL(origin);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.origin !== origin || (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || env.BETTER_AUTH_SECRET!.length < 32) {
    throw new Error('Invalid account configuration.');
  }
  return {origin, databaseURL: env.DATABASE_URL!, secret: env.BETTER_AUTH_SECRET!, clientId: env.GCP_CLIENT_ID!, clientSecret: env.GCP_CLIENT_SECRET!};
}

/** One pool and provider per warm function. Schema changes are an explicit release step. */
export async function runtimeDependencies(env: Environment = process.env): Promise<AppDependencies> {
  const config = runtimeConfiguration(env);
  if (!config) return {};
  const pool = new pg.Pool({connectionString: config.databaseURL, max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 5000});
  try {
    const applied = await pool.query<{version: string}>('SELECT version FROM schema_migrations WHERE version = $1', ['0002_google_auth.sql']);
    if (applied.rows.length !== 1) throw new Error('Account schema is not ready.');
    const auth = createGoogleAuth({...config, database: pool});
    return {
      origin: config.origin, auth: auth.gateway, authHandler: auth.handler,
      repository: createPostgresProfileRepository({
        async query<Row>(sql: string, parameters: readonly unknown[]) {
          const result = await pool.query(sql, [...parameters]);
          return result.rows as Row[];
        },
      }),
    };
  } catch {
    await pool.end();
    throw new Error('Account services could not be initialized.');
  }
}
