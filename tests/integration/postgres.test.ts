import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readdir} from 'node:fs/promises';
import type {AddressInfo} from 'node:net';
import test from 'node:test';
import pg from 'pg';
import {createApp} from '../../server/bootstrap.ts';
import {createGoogleAuth} from '../../server/auth/better-auth.ts';
import {createPostgresProfileRepository} from '../../server/profiles/postgres-repository.ts';
import type {SavedProfile} from '../../server/profiles/domain.ts';

const ORIGIN = 'https://example.test';
const headers = {origin: ORIGIN, 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.1'};
const cookieHeader = (cookies: readonly string[]) => cookies.map(cookie => cookie.split(';')[0]).join('; ');
const fixture = {label: 'Synthetic example', birth: {
  name: 'Synthetic example', gender: '', date: '2000-01-01', time: '12:00',
  unknownTime: false, city: 'Delhi', lat: 28.6, lon: 77.2, offset: 5.5, returnLocation: 'birth',
}};
const connection = process.env.VDIMENSIONS_TEST_DATABASE_URL;
if (!connection) throw new Error('VDIMENSIONS_TEST_DATABASE_URL is required; use a fresh local test database.');
const target = new URL(connection);
if (!['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
    target.pathname !== '/vedik_integration_test' || target.search || target.hash) {
  throw new Error('Integration tests require a dedicated loopback database named vedik_integration_test.');
}

test('real Postgres migrations, OAuth sessions, profile isolation and persistence through Nest', async () => {
  const pool = new pg.Pool({connectionString: connection, max: 4, connectionTimeoutMillis: 5000});
  let app: Awaited<ReturnType<typeof createApp>> | undefined;
  const config = {origin: ORIGIN, secret: 'synthetic-auth-test-secret-not-for-production-1234',
    clientId: 'synthetic.apps.googleusercontent.com', clientSecret: 'synthetic-secret', database: pool};
  const repository = createPostgresProfileRepository({
    async query<Row>(sql: string, parameters: readonly unknown[]) {
      return (await pool.query(sql, [...parameters])).rows as Row[];
    },
  });
  let base = '';
  async function startApp() {
    const auth = createGoogleAuth(config);
    const context = await auth.provider.$context;
    const google = context.socialProviders.find(provider => provider.id === 'google')!;
    // Real Better Auth, real PostgreSQL, real Nest HTTP routes. Only Google is simulated.
    let account = 'a';
    google.validateAuthorizationCode = async () => ({accessToken: 'synthetic-token-' + account});
    google.getUserInfo = async () => ({
      user: {id: 'google-' + account, name: 'Synthetic ' + account, email: account + '@example.test', emailVerified: true},
      data: {sub: 'google-' + account},
    });
    app = await createApp({auth: auth.gateway, authHandler: auth.handler, repository, origin: ORIGIN});
    await app.listen(0, '127.0.0.1');
    base = 'http://127.0.0.1:' + (app.getHttpServer().address() as AddressInfo).port + '/api';
    return async (who: string) => {
      account = who;
      const start = await fetch(base + '/account/google', {method: 'POST', headers, body: JSON.stringify({returnTo: '/#profile-section'})});
      assert.equal(start.status, 200);
      const redirect = new URL((await start.json() as {url: string}).url);
      assert.equal(redirect.origin, 'https://accounts.google.com');
      assert.equal(redirect.searchParams.get('code_challenge_method'), 'S256');
      const callback = await fetch(base + '/auth/callback/google?code=synthetic-code&state=' +
        encodeURIComponent(redirect.searchParams.get('state')!), {
        headers: {...headers, cookie: cookieHeader(start.headers.getSetCookie())}, redirect: 'manual',
      });
      assert.equal(callback.status, 302);
      assert.equal(callback.headers.get('location'), ORIGIN + '/#profile-section');
      const cookies = cookieHeader(callback.headers.getSetCookie());
      assert.ok(cookies);
      return cookies;
    };
  }
  function request(path: string, cookie?: string, method = 'GET', body?: unknown, origin = ORIGIN) {
    return fetch(base + path, {method, headers: {...headers, origin, ...(cookie ? {cookie} : {})},
      ...(body === undefined ? {} : {body: JSON.stringify(body)})});
  }
  try {
    // A fresh throwaway service only. Do not clean up or re-use an existing database.
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'")).rows[0].n, 0);
    const migrate = () => spawnSync(process.execPath, ['--import', 'tsx', 'scripts/migrate.ts'], {
      env: {...process.env, DATABASE_URL_UNPOOLED: connection}, encoding: 'utf8', timeout: 30000,
    });
    for (let i = 0; i < 2; i++) {
      const run = migrate();
      assert.equal(run.status, 0, run.stdout + run.stderr);
    }
    const migrations = (await pool.query('SELECT version FROM schema_migrations ORDER BY version')).rows;
    const expected = (await readdir(new URL('../../db/migrations/', import.meta.url)))
      .filter(name => /^\d{4}_[a-z0-9_]+\.sql$/.test(name)).sort();
    assert.deepEqual(migrations.map(row => row.version), expected);
    // Detect drift rather than silently accepting changed historical migration files.
    const first = expected[0];
    const original = (await pool.query('SELECT checksum FROM schema_migrations WHERE version = $1', [first])).rows[0].checksum;
    await pool.query('UPDATE schema_migrations SET checksum = $1 WHERE version = $2', ['invalid-test-checksum', first]);
    try {
      assert.equal(migrate().status, 1);
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM schema_migrations')).rows[0].n, expected.length);
    } finally {
      await pool.query('UPDATE schema_migrations SET checksum = $1 WHERE version = $2', [original, first]);
    }
    const login = await startApp();
    assert.equal((await request('/profiles')).status, 401);
    const alice = await login('a'), bob = await login('b');
    assert.deepEqual((await (await request('/account/session', alice)).json()).user, {name: 'Synthetic a', email: 'a@example.test'});
    assert.deepEqual((await (await request('/account/session', bob)).json()).user, {name: 'Synthetic b', email: 'b@example.test'});
    assert.equal((await request('/profiles', alice, 'POST', fixture, 'https://outside.test')).status, 403);
    const create = await request('/profiles', alice, 'POST', {...fixture, ownerId: 'pretend-b'});
    assert.equal(create.status, 201);
    const saved = await create.json() as SavedProfile;
    assert.deepEqual(await (await request('/profiles', bob)).json(), []);
    assert.equal((await request('/profiles/' + saved.id, bob)).status, 404);
    assert.equal((await request('/profiles/' + saved.id, bob, 'PUT', fixture)).status, 404);
    assert.equal((await request('/profiles/' + saved.id, bob, 'DELETE')).status, 404);
    const edited = {...fixture, label: 'Edited synthetic example'};
    assert.equal((await request('/profiles/' + saved.id, alice, 'PUT', edited)).status, 200);
    await app!.close(); app = undefined;
    await startApp();
    const persisted = await request('/profiles/' + saved.id, alice);
    assert.equal(persisted.status, 200);
    assert.equal((await persisted.json() as SavedProfile).label, edited.label);
    assert.equal((await request('/profiles/' + saved.id, bob)).status, 404);
    assert.equal((await request('/account/sign-out', alice, 'POST', {})).status, 200);
    assert.equal((await request('/profiles', alice)).status, 401);
    // A fresh login to the same verified identity still owns the profile.
    const again = await (await startAppAfterClose())('a');
    assert.equal((await request('/profiles/' + saved.id, again, 'DELETE')).status, 200);
    assert.deepEqual(await (await request('/profiles', again)).json(), []);
  } finally {
    await app?.close();
    await pool.end();
  }
  async function startAppAfterClose() {
    await app?.close(); app = undefined;
    return startApp();
  }
});
