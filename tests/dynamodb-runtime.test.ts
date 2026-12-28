import assert from 'node:assert/strict';
import test from 'node:test';
import {runtimeConfiguration, runtimeDependencies} from '../server/runtime.ts';

const environment = {
  AWS_REGION: 'ap-southeast-2', APP_ORIGIN: 'https://example.test',
  DYNAMODB_USERS_TABLE: 'synthetic-users', DYNAMODB_IDENTITIES_TABLE: 'synthetic-identities',
  DYNAMODB_PROFILES_TABLE: 'synthetic-profiles', GCP_CLIENT_ID: 'synthetic-client', GCP_CLIENT_SECRET: 'synthetic-secret',
};

test('runtime composes DynamoDB accounts and profiles from explicit configuration', async () => {
  const config = runtimeConfiguration(environment);
  assert.equal(config?.region, environment.AWS_REGION);
  assert.deepEqual(config?.tables, {users: 'synthetic-users', identities: 'synthetic-identities', profiles: 'synthetic-profiles'});
  const runtime = await runtimeDependencies(environment);
  assert.equal(runtime.auth?.configured, true);
  assert.equal(runtime.origin, environment.APP_ORIGIN);
  assert.ok(runtime.repository);
});

test('incomplete DynamoDB authentication stays unavailable and insecure public origins are rejected', async () => {
  for (const field of ['APP_ORIGIN', 'AWS_REGION', 'DYNAMODB_USERS_TABLE', 'DYNAMODB_IDENTITIES_TABLE', 'DYNAMODB_PROFILES_TABLE', 'GCP_CLIENT_ID', 'GCP_CLIENT_SECRET']) {
    assert.equal(runtimeConfiguration({...environment, [field]: undefined}), null);
  }
  assert.deepEqual(await runtimeDependencies({...environment, GCP_CLIENT_SECRET: undefined}), {});
  for (const APP_ORIGIN of ['http://example.test', 'https://example.test/', 'https://example.test/unsafe', 'https://user:password@example.test']) {
    assert.throws(() => runtimeConfiguration({...environment, APP_ORIGIN}));
  }
  assert.equal(runtimeConfiguration({...environment, APP_ORIGIN: 'http://localhost:3000'})?.origin, 'http://localhost:3000');
});

test('the account origin must be explicitly configured for every deployment', () => {
  assert.equal(runtimeConfiguration({...environment, APP_ORIGIN: undefined, VERCEL_ENV: 'production'}), null);
});
