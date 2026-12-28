import assert from 'node:assert/strict';
import {randomBytes, randomUUID} from 'node:crypto';
import {DeleteCommand, GetCommand} from '@aws-sdk/lib-dynamodb';
import {createDynamoClient, type DynamoTables} from '../server/dynamodb/client.js';
import {createDynamoAccountStore} from '../server/auth/dynamodb-store.js';
import {createDynamoProfileRepository} from '../server/profiles/dynamodb-repository.js';
import {createProfileService} from '../server/profiles/service.js';
import {loadRuntimeSecrets} from '../server/config/secrets.js';

const {AWS_REGION, DYNAMODB_USERS_TABLE, DYNAMODB_IDENTITIES_TABLE, DYNAMODB_PROFILES_TABLE} = await loadRuntimeSecrets(process.env);
if (!AWS_REGION || !DYNAMODB_USERS_TABLE || !DYNAMODB_IDENTITIES_TABLE || !DYNAMODB_PROFILES_TABLE) {
  throw new Error('AWS_REGION and all three DYNAMODB_*_TABLE variables are required.');
}
const tables: DynamoTables = {users: DYNAMODB_USERS_TABLE, identities: DYNAMODB_IDENTITIES_TABLE, profiles: DYNAMODB_PROFILES_TABLE};
const db = createDynamoClient(AWS_REGION);
const store = createDynamoAccountStore(db, tables);
let clock = Date.now();
const repository = createDynamoProfileRepository(db, tables.profiles, () => new Date(clock));
const service = createProfileService(repository);
const subject = 'synthetic-smoke-' + randomUUID();
const token = randomBytes(32).toString('base64url');
let userId: string | undefined;
const profileIds: string[] = [];
try {
  const google = {sub: subject, email: subject + '@example.test', emailVerified: true as const, firstName: 'Synthetic', lastName: 'Smoke', displayName: 'Synthetic deployment smoke test', avatarUrl: ''};
  const user = await store.userForGoogle(google);
  userId = user.userId;
  assert.equal((await store.userForGoogle(google)).userId, userId);
  await store.createSession(userId, token, 60);
  assert.equal((await store.sessionUser(token))?.userId, userId);
  const input = {label: 'Synthetic smoke profile', birth: {name: 'Synthetic', gender: '', date: '2000-01-01', time: '12:00', unknownTime: false, city: 'Delhi', lat: 28.6, lon: 77.2, offset: 5.5, returnLocation: 'birth'}};
  const first = await service.create(userId, input);
  profileIds.push(first.id);
  clock += 1000;
  const second = await service.create(userId, {...input, label: 'Second synthetic profile'});
  profileIds.push(second.id);
  clock += 1000;
  const updated = await service.update(userId, first.id, {...input, label: 'Updated synthetic profile'});
  assert.equal(updated?.createdAt, first.createdAt);
  assert.equal((await service.find(userId, first.id))?.label, 'Updated synthetic profile');
  assert.equal(await service.find('another-synthetic-owner', first.id), null);
  assert.equal(await service.update('another-synthetic-owner', first.id, input), null);
  let sorted = false;
  for (let attempt = 0; attempt < 20; attempt++) {
    const profiles = await service.list(userId);
    if (profiles.length === 2 && profiles[0].id === first.id && profiles[0].updatedAt === updated?.updatedAt) {sorted = true; break;}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(sorted, 'Updated profile must appear first in the index');
  await store.revokeSession(token);
  assert.equal(await store.sessionUser(token), null);
  console.log('PASS user creation, repeat login mapping, session persistence/revocation, profile save/update, ownership and updated-date ordering.');
} finally {
  if (!userId) {
    const mapping = await db.send(new GetCommand({TableName: tables.identities, Key: {identityId: 'google:' + subject}, ConsistentRead: true}));
    userId = mapping.Item?.userId;
  }
  const cleanup: Promise<unknown>[] = [store.revokeSession(token)];
  if (userId) {
    for (const profileId of profileIds) cleanup.push(repository.remove(userId, profileId));
    cleanup.push(db.send(new DeleteCommand({TableName: tables.identities, Key: {identityId: 'google:' + subject}})));
    cleanup.push(db.send(new DeleteCommand({TableName: tables.users, Key: {userId}})));
  }
  const results = await Promise.allSettled(cleanup);
  db.destroy();
  const failures = results.filter(result => result.status === 'rejected');
  if (failures.length) throw new Error('DynamoDB smoke-test cleanup failed. Inspect the temporary test records.');
  console.log('Temporary smoke-test records removed.');
}
