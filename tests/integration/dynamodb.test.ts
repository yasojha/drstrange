import assert from 'node:assert/strict';
import {createHash, randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import type {AddressInfo} from 'node:net';
import test from 'node:test';
import {DynamoDBClient, CreateTableCommand, DeleteTableCommand} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient, GetCommand, ScanCommand} from '@aws-sdk/lib-dynamodb';
import {generateKeyPair, exportJWK, SignJWT} from 'jose';
import type {CustomFetch} from 'openid-client';
import {createDynamoAccountStore, type GoogleIdentity} from '../../server/auth/dynamodb-store.ts';
import {AuthRateLimitError} from '../../server/auth/port.ts';
import {createDynamoGoogleAuth} from '../../server/auth/dynamodb-google-auth.ts';
import {createGoogleOidc} from '../../server/auth/google-oidc.ts';
import {createDynamoProfileRepository} from '../../server/profiles/dynamodb-repository.ts';
import {createDynamoPublicProfileRepository} from '../../server/explore/repository.ts';
import {initialProfiles} from '../../server/explore/seed.ts';
import {createProfileService} from '../../server/profiles/service.ts';
import {createApp} from '../../server/bootstrap.ts';
import type {SavedProfile} from '../../server/profiles/domain.ts';

const endpoint = process.env.VDIMENSIONS_TEST_DYNAMODB_ENDPOINT;
if (!endpoint) throw new Error('VDIMENSIONS_TEST_DYNAMODB_ENDPOINT is required. Use a local DynamoDB test container.');
const target = new URL(endpoint);
if (target.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
    target.pathname !== '/' || target.search || target.hash || target.username || target.password) {
  throw new Error('DynamoDB integration tests require a loopback HTTP endpoint.');
}
const ORIGIN = 'https://example.test';
const CLIENT_ID = 'synthetic-client.apps.googleusercontent.com';
const fixture = {label: 'Synthetic profile', birth: {
  name: 'Synthetic person', gender: '', date: '2000-01-01', time: '12:00', unknownTime: false,
  city: 'Delhi', lat: 28.6, lon: 77.2, offset: 5.5, returnLocation: 'birth',
}};
const cookies = (values: readonly string[]) => values.map(value => value.split(';')[0]).join('; ');

test('DynamoDB Google accounts, durable sessions and owner-scoped profile CRUD through Nest', {timeout: 180000}, async t => {
  const raw = new DynamoDBClient({endpoint, region: 'local', credentials: {accessKeyId: 'synthetic', secretAccessKey: 'synthetic'}});
  const db = DynamoDBDocumentClient.from(raw, {marshallOptions: {removeUndefinedValues: true}});
  const suffix = randomUUID().replaceAll('-', '');
  const tables = {users: 'vedim_test_users_' + suffix, identities: 'vedim_test_identities_' + suffix, profiles: 'vedim_test_profiles_' + suffix};
  const createdTables: string[] = [];
  let app: Awaited<ReturnType<typeof createApp>> | undefined;
  let clock = Date.now();
  const now = () => new Date(clock);
  const store = createDynamoAccountStore(db, tables, now);
  const repository = createDynamoProfileRepository(db, tables.profiles, now);
  const {privateKey, publicKey} = await generateKeyPair('RS256');
  const wrongKey = (await generateKeyPair('RS256')).privateKey;
  const jwk = {...await exportJWK(publicKey), kid: 'synthetic-key', alg: 'RS256', use: 'sig'};
  interface Grant {nonce: string; challenge: string; sub: string; email?: string; name?: string; verified?: boolean; audience?: string; issuer?: string; expired?: boolean; wrongSignature?: boolean}
  const grants = new Map<string, Grant>();
  let tokenRequests = 0;
  const googleFetch: CustomFetch = async (input, init) => {
    const url = String(input);
    if (url === 'https://accounts.google.com/.well-known/openid-configuration') {
      return Response.json({
        issuer: 'https://accounts.google.com', authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
        token_endpoint: 'https://oauth2.googleapis.com/token', jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs',
        response_types_supported: ['code'], subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'], code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['client_secret_post'],
      });
    }
    if (url === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json({keys: [jwk]});
    if (url === 'https://oauth2.googleapis.com/token') {
      tokenRequests++;
      const body = new URLSearchParams(String(init?.body));
      assert.equal(body.get('grant_type'), 'authorization_code');
      assert.equal(body.get('redirect_uri'), ORIGIN + '/api/auth/callback/google');
      assert.equal(body.get('client_id'), CLIENT_ID);
      const grant = grants.get(body.get('code') ?? '');
      assert.ok(grant, 'Test authorization code must be registered');
      grants.delete(body.get('code')!);
      assert.equal(createHash('sha256').update(body.get('code_verifier') ?? '').digest('base64url'), grant.challenge);
      const token = await new SignJWT({
        nonce: grant.nonce, email: grant.email ?? grant.sub + '@example.test', email_verified: grant.verified ?? true,
        given_name: 'Synthetic', family_name: 'Family', name: grant.name ?? 'Synthetic Family', picture: 'https://example.test/avatar.png',
      }).setProtectedHeader({alg: 'RS256', kid: 'synthetic-key'})
        .setIssuer(grant.issuer ?? 'https://accounts.google.com').setAudience(grant.audience ?? CLIENT_ID)
        .setSubject(grant.sub).setIssuedAt().setExpirationTime(Math.floor(Date.now() / 1000) + (grant.expired ? -3600 : 3600))
        .sign(grant.wrongSignature ? wrongKey : privateKey);
      return Response.json({access_token: 'synthetic-google-access-token', token_type: 'Bearer', expires_in: 3600, id_token: token});
    }
    throw new Error('Unexpected external request in Google test');
  };
  const google = createGoogleOidc(ORIGIN, CLIENT_ID, 'synthetic-client-secret', {fetch: googleFetch});
  const auth = createDynamoGoogleAuth(ORIGIN, store, google);
  let base = '';
  let address = 0;
  const headers = (cookie = '') => ({Origin: ORIGIN, 'Content-Type': 'application/json', Cookie: cookie, 'X-Forwarded-For': '192.0.2.' + (++address % 250)});
  async function start(cookie = '') {
    const response = await fetch(base + '/account/google', {method: 'POST', headers: headers(cookie), body: JSON.stringify({returnTo: '/#profile-section'})});
    assert.equal(response.status, 200);
    const authorization = new URL((await response.json() as {url: string}).url);
    return {authorization, cookie: cookies(response.headers.getSetCookie())};
  }
  async function callback(flow: Awaited<ReturnType<typeof start>>, grant: Partial<Grant> & {sub: string}, cookie = flow.cookie) {
    const code = randomUUID();
    grants.set(code, {nonce: flow.authorization.searchParams.get('nonce')!, challenge: flow.authorization.searchParams.get('code_challenge')!, ...grant});
    return fetch(base + '/auth/callback/google?code=' + code + '&state=' + flow.authorization.searchParams.get('state'), {
      headers: headers(cookie), redirect: 'manual',
    });
  }
  async function login(sub: string, email?: string) {
    const result = await callback(await start(), {sub, email});
    assert.equal(result.status, 303);
    assert.equal(result.headers.get('location'), ORIGIN + '/#profile-section');
    return cookies(result.headers.getSetCookie());
  }
  async function eventually(check: () => Promise<void>) {
    for (let attempt = 0; ; attempt++) {
      try {await check(); return;}
      catch (error) {if (attempt === 20) throw error; await new Promise(resolve => setTimeout(resolve, 50));}
    }
  }
  let cookieA = '', cookieB = '';
  try {
    for (const [kind, table] of Object.entries(tables)) {
      await raw.send(new CreateTableCommand({
        TableName: table, BillingMode: 'PAY_PER_REQUEST',
        AttributeDefinitions: kind === 'profiles'
          ? [{AttributeName: 'userId', AttributeType: 'S'}, {AttributeName: 'profileId', AttributeType: 'S'}, {AttributeName: 'updatedAt', AttributeType: 'S'}]
          : [{AttributeName: kind === 'users' ? 'userId' : 'identityId', AttributeType: 'S'}],
        KeySchema: kind === 'profiles'
          ? [{AttributeName: 'userId', KeyType: 'HASH'}, {AttributeName: 'profileId', KeyType: 'RANGE'}]
          : [{AttributeName: kind === 'users' ? 'userId' : 'identityId', KeyType: 'HASH'}],
        ...(kind === 'profiles' ? {GlobalSecondaryIndexes: [{IndexName: 'userId-updatedAt-index', KeySchema: [
          {AttributeName: 'userId', KeyType: 'HASH'}, {AttributeName: 'updatedAt', KeyType: 'RANGE'},
        ], Projection: {ProjectionType: 'ALL'}}]} : {}),
      }));
      createdTables.push(table);
    }
    app = await createApp({auth: auth.gateway, authHandler: auth.handler, repository, origin: ORIGIN});
    await app.listen(0, '127.0.0.1');
    base = 'http://127.0.0.1:' + (app.getHttpServer().address() as AddressInfo).port + '/api';

    await t.test('real OIDC verification creates a UUID user, Google mapping and hashed durable session', async () => {
      const flow = await start();
      assert.equal(flow.authorization.origin, 'https://accounts.google.com');
      assert.equal(flow.authorization.searchParams.get('code_challenge_method'), 'S256');
      const before = tokenRequests;
      const wrongBrowser = await callback(flow, {sub: 'google-a'}, '');
      assert.match(wrongBrowser.headers.get('location')!, /error=google-signin-failed/);
      assert.equal(tokenRequests, before);
      const response = await callback(flow, {sub: 'google-a'});
      assert.equal(response.headers.get('location'), ORIGIN + '/#profile-section');
      assert.match(response.headers.getSetCookie().join(';'), /__Host-vdimensions\.session=/);
      assert.match(response.headers.getSetCookie().join(';'), /HttpOnly; SameSite=Lax/);
      assert.match(response.headers.getSetCookie().join(';'), /Secure/);
      cookieA = cookies(response.headers.getSetCookie());
      const identity = await auth.gateway.session({cookie: cookieA});
      assert.ok(identity);
      assert.match(identity.subject, /^[0-9a-f-]{36}$/);
      assert.equal(identity.firstName, 'Synthetic');
      assert.equal(identity.lastName, 'Family');
      const mapping = await db.send(new GetCommand({TableName: tables.identities, Key: {identityId: 'google:google-a'}, ConsistentRead: true}));
      assert.equal(mapping.Item?.userId, identity.subject);
      const newProcess = createDynamoGoogleAuth(ORIGIN, createDynamoAccountStore(db, tables, now), google);
      assert.equal((await newProcess.gateway.session({cookie: cookieA}))?.subject, identity.subject);
      const stored = await db.send(new ScanCommand({TableName: tables.identities}));
      assert.ok(!JSON.stringify(stored.Items).includes('synthetic-google-access-token'));
      const rawToken = /__Host-vdimensions\.session=([^;]+)/.exec(cookieA)![1];
      assert.ok(!JSON.stringify(stored.Items).includes(rawToken));
      assert.match((await callback(flow, {sub: 'google-a'})).headers.get('location')!, /error=/);
    });

    await t.test('returning logins reuse the user and preserve stored names; equal emails do not link accounts', async () => {
      const user = await auth.gateway.session({cookie: cookieA});
      const repeat = await callback(await start(), {sub: 'google-a', name: 'Changed provider name'});
      assert.equal((await auth.gateway.session({cookie: cookies(repeat.headers.getSetCookie())}))?.subject, user?.subject);
      assert.equal((await store.findUser(user!.subject))?.displayName, 'Synthetic Family');
      cookieB = await login('google-b', 'google-a@example.test');
      assert.notEqual((await auth.gateway.session({cookie: cookieB}))?.subject, user?.subject);
    });

    await t.test('invalid Google tokens and unverified emails cannot create users or sessions', async () => {
      const before = (await db.send(new ScanCommand({TableName: tables.users}))).Count;
      const cases: Partial<Grant>[] = [
        {verified: false}, {audience: 'another-client'}, {issuer: 'https://outside.test'},
        {nonce: 'wrong-nonce'}, {expired: true}, {wrongSignature: true},
      ];
      for (const bad of cases) {
        const rejected = await callback(await start(), {sub: 'rejected-' + randomUUID(), ...bad});
        assert.match(rejected.headers.get('location')!, /error=google-signin-failed/);
        assert.ok(!rejected.headers.getSetCookie().some(value => value.startsWith('__Host-vdimensions.session=')));
      }
      assert.equal((await db.send(new ScanCommand({TableName: tables.users}))).Count, before);
      assert.equal((await fetch(base + '/auth/sign-in/social', {method: 'POST', headers: headers(), body: '{}'})).status, 404);
    });

    await t.test('OAuth state is browser-bound, single-use and expires before TTL deletion', async () => {
      const flow = await start();
      const invalidCookie = flow.cookie.replace(/=[^;]+/, '=' + 'a'.repeat(43));
      assert.match((await callback(flow, {sub: 'browser-bound'}, invalidCookie)).headers.get('location')!, /error=/);
      const concurrent = await Promise.all([callback(flow, {sub: 'browser-bound'}), callback(flow, {sub: 'browser-bound'})]);
      assert.equal(concurrent.filter(result => result.headers.get('location') === ORIGIN + '/#profile-section').length, 1);
      const expired = await start();
      clock += 601000;
      assert.match((await callback(expired, {sub: 'expired-flow'})).headers.get('location')!, /error=/);
      clock = Date.now();
    });

    await t.test('simultaneous first logins create one user without orphan records', async () => {
      const profile: GoogleIdentity = {sub: 'concurrent', email: 'concurrent@example.test', emailVerified: true, firstName: 'A', lastName: 'B', displayName: 'A B', avatarUrl: ''};
      const before = (await db.send(new ScanCommand({TableName: tables.users}))).Count!;
      const users = await Promise.all([store.userForGoogle(profile), store.userForGoogle(profile), store.userForGoogle(profile)]);
      assert.equal(new Set(users.map(user => user.userId)).size, 1);
      assert.equal((await db.send(new ScanCommand({TableName: tables.users}))).Count, before + 1);
    });

    await t.test('profile creation, update, deletion and index ordering enforce session ownership', async () => {
      const owner = (await auth.gateway.session({cookie: cookieA}))!.subject;
      const foreign = (await auth.gateway.session({cookie: cookieB}))!.subject;
      assert.equal((await fetch(base + '/profiles')).status, 401);
      assert.equal((await fetch(base + '/profiles', {method: 'POST', headers: {...headers(cookieA), Origin: 'https://outside.test'}, body: JSON.stringify(fixture)})).status, 403);
      async function save(label: string) {
        clock += 1000;
        const response = await fetch(base + '/profiles', {method: 'POST', headers: headers(cookieA), body: JSON.stringify({...fixture, label, userId: foreign, ownerId: foreign})});
        assert.equal(response.status, 201);
        return response.json() as Promise<SavedProfile>;
      }
      const first = await save('First'), second = await save('Second');
      assert.ok(!('userId' in first));
      assert.equal((await db.send(new GetCommand({TableName: tables.profiles, Key: {userId: owner, profileId: first.id}}))).Item?.label, 'First');
      await eventually(async () => assert.deepEqual((await repository.list(owner)).map(profile => profile.id), [second.id, first.id]));
      assert.deepEqual(await (await fetch(base + '/profiles', {headers: headers(cookieB)})).json(), []);
      for (const method of ['GET', 'PUT', 'DELETE']) {
        assert.equal((await fetch(base + '/profiles/' + first.id, {
          method, headers: headers(cookieB), ...(method === 'PUT' ? {body: JSON.stringify(fixture)} : {}),
        })).status, 404);
      }
      clock += 1000;
      const changed = await fetch(base + '/profiles/' + first.id, {method: 'PUT', headers: headers(cookieA), body: JSON.stringify({...fixture, label: 'Updated first'})});
      assert.equal(changed.status, 200);
      const updated = await changed.json() as SavedProfile;
      assert.equal(updated.createdAt, first.createdAt);
      assert.ok(updated.updatedAt > second.updatedAt);
      await eventually(async () => assert.deepEqual((await repository.list(owner)).map(profile => profile.id), [first.id, second.id]));
      assert.equal((await fetch(base + '/profiles/' + randomUUID(), {method: 'PUT', headers: headers(cookieA), body: JSON.stringify(fixture)})).status, 404);
      const restarted = createProfileService(createDynamoProfileRepository(db, tables.profiles));
      assert.equal((await restarted.find(owner, first.id))?.label, 'Updated first');
      assert.equal((await fetch(base + '/profiles', {method: 'POST', headers: headers(cookieA), body: JSON.stringify({...fixture, birth: {...fixture.birth, date: '2000-02-31'}})})).status, 400);
      assert.equal((await fetch(base + '/profiles/' + first.id, {method: 'DELETE', headers: headers(cookieA)})).status, 200);
      assert.equal((await fetch(base + '/profiles/' + first.id, {headers: headers(cookieA)})).status, 404);
    });

    await t.test('profile index pagination returns every profile beyond the first 100', async () => {
      const owner = (await auth.gateway.session({cookie: cookieA}))!.subject;
      const service = createProfileService(repository);
      for (let page = 0; page < 11; page++) {
        await Promise.all(Array.from({length: page === 10 ? 5 : 10}, (_, index) => {
          clock += 1000;
          return service.create(owner, {...fixture, label: 'Paged ' + (page * 10 + index)});
        }));
      }
      await eventually(async () => {
        const result = await service.list(owner);
        assert.equal(result.length, 106);
        assert.equal(result[0].label, 'Paged 104');
      });
    });

    await t.test('Explore catalogue and favourites persist without crossing private profile partitions', async () => {
      const owner = (await auth.gateway.session({cookie: cookieA}))!.subject;
      const other = (await auth.gateway.session({cookie: cookieB}))!.subject;
      const explore = createDynamoPublicProfileRepository(db, tables.profiles);
      const privateBefore = await repository.list(owner);
      assert.equal((await explore.list()).length, initialProfiles.length);
      const profile = {...initialProfiles[0], ratingNote: 'Updated source reliability note'};
      await explore.publish(profile);
      await explore.favourite(owner, profile.id, true);
      const restarted = createDynamoPublicProfileRepository(db, tables.profiles);
      assert.equal((await restarted.list()).find(p => p.id === profile.id)?.ratingNote, profile.ratingNote);
      assert.deepEqual(await restarted.favourites(owner), [profile.id]);
      assert.deepEqual(await restarted.favourites(other), []);
      assert.deepEqual(await repository.list(owner), privateBefore);
      await restarted.favourite(owner, profile.id, false);
      assert.deepEqual(await restarted.favourites(owner), []);
    });

    await t.test('deployment smoke utility uses configured tables and removes its temporary records', async () => {
      const userCount = (await db.send(new ScanCommand({TableName: tables.users}))).Count;
      const identityCount = (await db.send(new ScanCommand({TableName: tables.identities}))).Count;
      const profileCount = (await db.send(new ScanCommand({TableName: tables.profiles}))).Count;
      const result = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/smoke-dynamodb.ts'], {
        env: {...process.env, AWS_REGION: 'local', AWS_ACCESS_KEY_ID: 'synthetic', AWS_SECRET_ACCESS_KEY: 'synthetic',
          AWS_ENDPOINT_URL_DYNAMODB: endpoint, AWS_EC2_METADATA_DISABLED: 'true',
          DYNAMODB_USERS_TABLE: tables.users, DYNAMODB_IDENTITIES_TABLE: tables.identities, DYNAMODB_PROFILES_TABLE: tables.profiles},
        encoding: 'utf8', timeout: 30000,
      });
      assert.equal(result.status, 0, result.stdout + result.stderr);
      assert.match(result.stdout, /PASS user creation/);
      assert.match(result.stdout, /Temporary smoke-test records removed/);
      assert.equal((await db.send(new ScanCommand({TableName: tables.users}))).Count, userCount);
      assert.equal((await db.send(new ScanCommand({TableName: tables.identities}))).Count, identityCount);
      assert.equal((await db.send(new ScanCommand({TableName: tables.profiles}))).Count, profileCount);
    });

    await t.test('rate limits are atomic and persistent; expired and revoked sessions cannot access profiles', async () => {
      const attempts = await Promise.allSettled(Array.from({length: 8}, () => store.limitRequest('synthetic-test', 'same-address', 3)));
      assert.equal(attempts.filter(result => result.status === 'fulfilled').length, 3);
      for (const result of attempts) if (result.status === 'rejected') assert.ok(result.reason instanceof AuthRateLimitError);
      await assert.rejects(createDynamoAccountStore(db, tables, now).limitRequest('synthetic-test', 'same-address', 3), AuthRateLimitError);
      for (let attempt = 0; attempt < 11; attempt++) {
        const response = await fetch(base + '/account/google', {
          method: 'POST', headers: {...headers(), 'X-Forwarded-For': '198.51.100.1'}, body: JSON.stringify({returnTo: '/'}),
        });
        assert.equal(response.status, attempt < 10 ? 200 : 429);
      }
      const user = await auth.gateway.session({cookie: cookieA});
      await store.createSession(user!.subject, 'synthetic-expiring-session', 1);
      clock += 2000;
      assert.equal(await store.sessionUser('synthetic-expiring-session'), null);
      const signout = await fetch(base + '/account/sign-out', {method: 'POST', headers: headers(cookieA), body: '{}'});
      assert.equal(signout.status, 200);
      assert.equal(await auth.gateway.session({cookie: cookieA}), null);
      assert.equal((await fetch(base + '/profiles', {headers: headers(cookieA)})).status, 401);
    });
  } finally {
    await app?.close();
    for (const table of createdTables.reverse()) await raw.send(new DeleteTableCommand({TableName: table}));
    raw.destroy();
  }
});
