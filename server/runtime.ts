import pg from 'pg';
import type {AppDependencies} from './app.module.js';
import {createGoogleAuth} from './auth/better-auth.js';
import {createPostgresProfileRepository} from './profiles/postgres-repository.js';
import {createDynamoClient} from './dynamodb/client.js';
import {createDynamoProfileRepository} from './profiles/dynamodb-repository.js';
import {createDynamoAccountStore} from './auth/dynamodb-store.js';
import {createDynamoGoogleAuth} from './auth/dynamodb-google-auth.js';
import {createGoogleOidc} from './auth/google-oidc.js';
import {loadRuntimeSecrets} from './config/secrets.js';

type Environment = Readonly<Record<string, string | undefined>>;
export function runtimeConfiguration(env: Environment) {
  const origin = env.APP_ORIGIN ?? (env.VERCEL_ENV === 'production' ? 'https://v-dimensions.vercel.app' : '');
  const storage = env.ACCOUNT_STORAGE ?? (env.DYNAMODB_USERS_TABLE || env.DYNAMODB_IDENTITIES_TABLE || env.DYNAMODB_PROFILES_TABLE ? 'dynamodb' : 'postgres');
  if (storage !== 'dynamodb' && storage !== 'postgres') throw new Error('Invalid account storage configuration.');
  const required = storage === 'dynamodb'
    ? ['AWS_REGION', 'DYNAMODB_USERS_TABLE', 'DYNAMODB_IDENTITIES_TABLE', 'DYNAMODB_PROFILES_TABLE', 'GCP_CLIENT_ID', 'GCP_CLIENT_SECRET']
    : ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'GCP_CLIENT_ID', 'GCP_CLIENT_SECRET'];
  if (!origin || required.some(key => !env[key])) return null;
  const url = new URL(origin);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.origin !== origin || (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      (storage === 'postgres' && env.BETTER_AUTH_SECRET!.length < 32)) {
    throw new Error('Invalid account configuration.');
  }
  if (storage === 'dynamodb') {
    return {
      storage: 'dynamodb' as const, origin, region: env.AWS_REGION!, clientId: env.GCP_CLIENT_ID!, clientSecret: env.GCP_CLIENT_SECRET!,
      tables: {users: env.DYNAMODB_USERS_TABLE!, identities: env.DYNAMODB_IDENTITIES_TABLE!, profiles: env.DYNAMODB_PROFILES_TABLE!},
    };
  }
  return {storage: 'postgres' as const, origin, databaseURL: env.DATABASE_URL!, secret: env.BETTER_AUTH_SECRET!, clientId: env.GCP_CLIENT_ID!, clientSecret: env.GCP_CLIENT_SECRET!};
}

/** Compose the deployment's storage adapter without exposing credentials to the browser. */
export async function runtimeDependencies(env: Environment = process.env): Promise<AppDependencies> {
  const config = runtimeConfiguration(await loadRuntimeSecrets(env));
  if (!config) return {};
  if (config.storage === 'dynamodb') {
    const db = createDynamoClient(config.region);
    const auth = createDynamoGoogleAuth(config.origin, createDynamoAccountStore(db, config.tables),
      createGoogleOidc(config.origin, config.clientId, config.clientSecret));
    return {origin: config.origin, auth: auth.gateway, authHandler: auth.handler, repository: createDynamoProfileRepository(db, config.tables.profiles)};
  }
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
