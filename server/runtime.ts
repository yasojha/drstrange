import type {AppDependencies} from './app.module.js';
import {createDynamoClient} from './dynamodb/client.js';
import {createDynamoProfileRepository} from './profiles/dynamodb-repository.js';
import {createDynamoAccountStore} from './auth/dynamodb-store.js';
import {createDynamoGoogleAuth} from './auth/dynamodb-google-auth.js';
import {createGoogleOidc} from './auth/google-oidc.js';
import {createDynamoPublicProfileRepository} from './explore/repository.js';
import {loadRuntimeSecrets} from './config/secrets.js';

type Environment = Readonly<Record<string, string | undefined>>;
export function runtimeConfiguration(env: Environment) {
  const origin = env.APP_ORIGIN ?? '';
  const required = ['AWS_REGION', 'DYNAMODB_USERS_TABLE', 'DYNAMODB_IDENTITIES_TABLE', 'DYNAMODB_PROFILES_TABLE', 'GCP_CLIENT_ID', 'GCP_CLIENT_SECRET'];
  if (!origin || required.some(key => !env[key])) return null;
  const url = new URL(origin);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.origin !== origin || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) {
    throw new Error('Invalid account configuration.');
  }
  return {
    origin, region: env.AWS_REGION!, clientId: env.GCP_CLIENT_ID!, clientSecret: env.GCP_CLIENT_SECRET!,
    tables: {users: env.DYNAMODB_USERS_TABLE!, identities: env.DYNAMODB_IDENTITIES_TABLE!, profiles: env.DYNAMODB_PROFILES_TABLE!},
  };
}

/** Compose DynamoDB accounts and profiles without exposing credentials to the browser. */
export async function runtimeDependencies(env: Environment = process.env): Promise<AppDependencies> {
  const resolved = await loadRuntimeSecrets(env);
  const config = runtimeConfiguration(resolved);
  if (!config) return {};
  const db = createDynamoClient(config.region);
  const auth = createDynamoGoogleAuth(config.origin, createDynamoAccountStore(db, config.tables),
    createGoogleOidc(config.origin, config.clientId, config.clientSecret));
  return {origin: config.origin, auth: auth.gateway, authHandler: auth.handler, repository: createDynamoProfileRepository(db, config.tables.profiles), explore:createDynamoPublicProfileRepository(db,resolved.DYNAMODB_PUBLIC_PROFILES_TABLE||config.tables.profiles), exploreAdmins:new Set((resolved.EXPLORE_ADMIN_SUBJECTS||'').split(',').map(s=>s.trim()).filter(Boolean))};
}
