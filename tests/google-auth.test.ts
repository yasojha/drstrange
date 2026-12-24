import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {getMigrations} from 'better-auth/db/migration';
import {createGoogleAuth, googleAuthOptions} from '../server/auth/better-auth.ts';
import {runtimeConfiguration, runtimeDependencies} from '../server/runtime.ts';
import {createApp} from '../server/bootstrap.ts';
import type {AddressInfo} from 'node:net';

const ORIGIN = 'https://example.test';
const headers = {origin: ORIGIN, 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.1'};
const cookieHeader = (cookies: readonly string[]) => cookies.map(cookie => cookie.split(';')[0]).join('; ');
async function setup() {
  // Real provider and session database. Only Google's external responses are mocked.
  const database = new DatabaseSync(':memory:');
  const config = {origin: ORIGIN, secret: 'synthetic-auth-test-secret-not-for-production-1234', clientId: 'synthetic.apps.googleusercontent.com', clientSecret: 'synthetic-secret', database};
  await (await getMigrations(googleAuthOptions(config))).runMigrations();
  const auth = createGoogleAuth(config);
  const context = await auth.provider.$context;
  const google = context.socialProviders.find(provider => provider.id === 'google')!;
  google.validateAuthorizationCode = async () => ({accessToken: 'synthetic-provider-token'});
  google.getUserInfo = async () => ({user: {name: 'Synthetic User', email: 'synthetic@example.test', emailVerified: true}, data: {sub: 'synthetic-google-subject'}});
  const request = (path: string, body?: unknown, extraHeaders = {}) => auth.webHandler(new Request(ORIGIN + '/api/auth/' + path, {
    method: body === undefined ? 'GET' : 'POST', headers: {...headers, ...extraHeaders},
    ...(body === undefined ? {} : {body: JSON.stringify(body)}),
  }));
  async function start() {
    const response = await auth.gateway.execute('google', {returnTo: '/#profile-section'}, headers);
    return {url: new URL((response.body as {url: string}).url), cookies: response.cookies!};
  }
  return {database, auth, request, start, google};
}

test('runtime keeps guests available until all account dependencies exist; validates canonical origin', async () => {
  const env = {VERCEL_ENV: 'production', DATABASE_URL: 'postgresql://synthetic', BETTER_AUTH_SECRET: 'synthetic-secret-at-least-thirty-two-characters', GCP_CLIENT_ID: 'synthetic', GCP_CLIENT_SECRET: 'synthetic'};
  assert.equal(runtimeConfiguration(env)?.origin, 'https://v-dimensions.vercel.app');
  for (const key of ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'GCP_CLIENT_ID', 'GCP_CLIENT_SECRET']) {
    assert.equal(runtimeConfiguration({...env, [key]: undefined}), null);
  }
  assert.deepEqual(await runtimeDependencies({GCP_CLIENT_ID: 'synthetic', GCP_CLIENT_SECRET: 'synthetic'}), {});
  for (const APP_ORIGIN of ['https://example.test/unsafe', 'https://user:password@example.test', 'http://example.test', 'https://example.test/']) {
    assert.throws(() => runtimeConfiguration({...env, APP_ORIGIN}));
  }
  assert.throws(() => runtimeConfiguration({...env, BETTER_AUTH_SECRET: 'short'}));
});

test('Google redirect binds PKCE, state and cookies; callback persists a session and sign-out revokes it', async () => {
  const {database, auth, request, start} = await setup();
  try {
    assert.equal(await auth.gateway.session({}), null);
    const flow = await start();
    assert.equal(flow.url.origin, 'https://accounts.google.com');
    assert.equal(flow.url.searchParams.get('redirect_uri'), ORIGIN + '/api/auth/callback/google');
    assert.equal(flow.url.searchParams.get('code_challenge_method'), 'S256');
    assert.ok(flow.url.searchParams.get('code_challenge'));
    assert.ok(flow.url.searchParams.get('state'));
    assert.match(flow.cookies.join(';'), /HttpOnly/i);
    assert.match(flow.cookies.join(';'), /Secure/i);
    const callbackPath = 'callback/google?code=synthetic-code&state=' + encodeURIComponent(flow.url.searchParams.get('state')!);
    const callback = await request(callbackPath, undefined, {cookie: cookieHeader(flow.cookies)});
    assert.equal(callback.status, 302);
    assert.equal(callback.headers.get('location'), ORIGIN + '/#profile-section');
    const sessionCookies = cookieHeader(callback.headers.getSetCookie());
    const identity = await auth.gateway.session({cookie: sessionCookies});
    assert.equal(identity?.email, 'synthetic@example.test');
    assert.ok(identity?.subject);
    assert.notEqual(identity?.subject, 'synthetic-google-subject');
    const stored = database.prepare('SELECT "accessToken" FROM auth_accounts').get()!;
    assert.notEqual(stored.accessToken, 'synthetic-provider-token');
    const replay = await request(callbackPath, undefined, {cookie: cookieHeader(flow.cookies)});
    assert.notEqual(replay.headers.get('location'), ORIGIN + '/#profile-section');
    const signout = await auth.gateway.execute('sign-out', {}, {...headers, cookie: sessionCookies});
    assert.deepEqual(signout.body, {ok: true});
    assert.equal(await auth.gateway.session({cookie: sessionCookies}), null);
    assert.match(signout.cookies!.join(';'), /Max-Age=0/i);
  } finally {database.close();}
});

test('OAuth callback rejects missing browser state and unverified Google identities', async () => {
  const {database, auth, request, start, google} = await setup();
  try {
    const flow = await start();
    const callbackPath = 'callback/google?code=synthetic-code&state=' + encodeURIComponent(flow.url.searchParams.get('state')!);
    const noCookie = await request(callbackPath);
    assert.notEqual(noCookie.headers.get('location'), ORIGIN + '/#profile-section');
    assert.equal(database.prepare('SELECT count(*) AS n FROM auth_sessions').get()!.n, 0);
    const unverifiedFlow = await start();
    google.getUserInfo = async () => ({user: {name: 'Unverified', email: 'unverified@example.test', emailVerified: false}, data: {sub: 'unverified-subject'}});
    const rejected = await request('callback/google?code=synthetic-code&state=' + encodeURIComponent(unverifiedFlow.url.searchParams.get('state')!), undefined, {cookie: cookieHeader(unverifiedFlow.cookies)});
    assert.notEqual(rejected.headers.get('location'), ORIGIN + '/#profile-section');
    assert.equal(database.prepare('SELECT count(*) AS n FROM auth_users').get()!.n, 0);
    assert.equal(await auth.gateway.session({cookie: cookieHeader(rejected.headers.getSetCookie())}), null);
  } finally {database.close();}
});

test('provider HTTP routes enforce origins and persistent rate limits, and disable unfinished email flows', async () => {
  const {database, request} = await setup();
  try {
    const body = {provider: 'google', disableRedirect: true, callbackURL: ORIGIN + '/'};
    assert.equal((await request('sign-in/social', body, {origin: 'https://outside.test'})).status, 403);
    assert.equal((await request('sign-in/social', {...body, callbackURL: 'https://outside.test'})).status, 403);
    assert.equal((await request('sign-up/email', {name: 'Synthetic', email: 'synthetic@example.test', password: 'synthetic-password'})).status, 400);
    assert.notEqual((await request('sign-in/social', {provider: 'google', idToken: {token: 'synthetic-untrusted-token'}})).status, 200);
    let limited = false;
    for (let i = 0; i < 11; i++) {
      if ((await request('sign-in/social', body)).status === 429) {limited = true; break;}
    }
    assert.equal(limited, true);
    assert.ok(Number(database.prepare('SELECT count(*) AS n FROM auth_rate_limits').get()!.n) > 0);
  } finally {database.close();}
});

test('Nest mounts the raw OAuth handler before parsing JSON bodies', async () => {
  const {database, auth} = await setup();
  const app = await createApp({auth: auth.gateway, authHandler: auth.handler, origin: ORIGIN});
  await app.listen(0, '127.0.0.1');
  const base = 'http://127.0.0.1:' + (app.getHttpServer().address() as AddressInfo).port;
  try {
    const result = await fetch(base + '/api/auth/sign-in/social', {method: 'POST', headers, body: JSON.stringify({provider: 'google', disableRedirect: true, callbackURL: ORIGIN + '/'})});
    assert.equal(result.status, 200);
    assert.equal(new URL((await result.json() as {url: string}).url).origin, 'https://accounts.google.com');
    assert.equal(result.headers.get('cache-control'), 'private, no-store');
    assert.match(result.headers.get('set-cookie')!, /HttpOnly/i);
    const forged = await fetch(base + '/api/auth/sign-in/social', {method: 'POST', headers: {...headers, origin: 'https://outside.test'}, body: JSON.stringify({provider: 'google'})});
    assert.equal(forged.status, 403);
  } finally {await app.close(); database.close();}
});
