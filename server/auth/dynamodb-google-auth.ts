import {randomBytes} from 'node:crypto';
import type {IncomingMessage, ServerResponse} from 'node:http';
import type {AuthGateway} from './port.js';
import type {DynamoAccountStore} from './dynamodb-store.js';
import type {GoogleOidc} from './google-oidc.js';

const randomToken = () => randomBytes(32).toString('base64url');
const lifetime = 60 * 60 * 24 * 7;
const validToken = (value: string | null): value is string => !!value && /^[A-Za-z0-9_-]{43}$/.test(value);
const returnPaths = ['/', '/#profile-section', '/#chart-section','/explore.html'];
type Headers = Readonly<Record<string, string | string[] | undefined>>;

function cookieValue(headers: Headers, name: string): string | null {
  const header = headers.cookie;
  if (typeof header !== 'string') return null;
  const matches = header.split(';').map(part => part.trim()).filter(part => part.startsWith(name + '='));
  return matches.length === 1 ? matches[0].slice(name.length + 1) : null;
}

export function createDynamoGoogleAuth(origin: string, store: DynamoAccountStore, google: GoogleOidc) {
  const secure = origin.startsWith('https:');
  const prefix = secure ? '__Host-vdimensions.' : 'vdimensions.';
  const oauthCookie = prefix + 'oauth';
  const sessionCookie = prefix + 'session';
  const cookie = (name: string, value: string, maxAge: number) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
  const clientAddress = (headers: Headers) => typeof headers['x-forwarded-for'] === 'string' ? headers['x-forwarded-for'] : 'unknown';
  const gateway: AuthGateway = {
    configured: true,
    methods: {google: true, password: false, passwordReset: false},
    async session(headers) {
      const token = cookieValue(headers, sessionCookie);
      if (!validToken(token)) return null;
      const user = await store.sessionUser(token);
      if (!user?.emailVerified) return null;
      return {
        subject: user.userId, name: user.displayName, email: user.email,
        firstName: user.firstName, lastName: user.lastName,
      };
    },
    async execute(action, input, headers) {
      if (headers.origin !== origin) throw new Error('Origin not permitted.');
      if (action === 'sign-out') {
        const token = cookieValue(headers, sessionCookie);
        if (validToken(token)) await store.revokeSession(token);
        return {body: {ok: true}, cookies: [cookie(sessionCookie, '', 0), cookie(oauthCookie, '', 0)]};
      }
      if (action !== 'google') throw new Error('Account method is unavailable.');
      await store.limitRequest('google', clientAddress(headers), 10);
      const state = randomToken(), browserToken = randomToken();
      const flow = {verifier: randomToken(), nonce: randomToken(), returnTo: returnPaths.includes(input.returnTo) ? input.returnTo : '/#profile-section'};
      const url = await google.authorizationUrl(state, flow);
      await store.saveOAuthFlow(state, browserToken, flow);
      return {body: {url}, cookies: [cookie(oauthCookie, browserToken, 600)]};
    },
  };

  async function webHandler(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const headers = {'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer'};
    if (url.origin !== origin || url.pathname !== '/api/auth/callback/google') return new Response(null, {status: 404, headers});
    if (request.method !== 'GET') return new Response(null, {status: 405, headers: {...headers, Allow: 'GET'}});
    const responseHeaders = new Headers(headers);
    responseHeaders.append('Set-Cookie', cookie(oauthCookie, '', 0));
    try {
      await store.limitRequest('callback', request.headers.get('x-forwarded-for') ?? 'unknown', 60);
      const state = url.searchParams.get('state');
      const browserToken = cookieValue({cookie: request.headers.get('cookie') ?? undefined}, oauthCookie);
      if (!validToken(state) || !validToken(browserToken)) throw new Error('Invalid OAuth state.');
      const flow = await store.consumeOAuthFlow(state, browserToken);
      if (!flow) throw new Error('OAuth state has expired or has already been consumed.');
      const identity = await google.verifyCallback(url, state, flow);
      const user = await store.userForGoogle(identity);
      const previous = cookieValue({cookie: request.headers.get('cookie') ?? undefined}, sessionCookie);
      if (validToken(previous)) await store.revokeSession(previous);
      const token = randomToken();
      await store.createSession(user.userId, token, lifetime);
      responseHeaders.append('Set-Cookie', cookie(sessionCookie, token, lifetime));
      responseHeaders.set('Location', new URL(returnPaths.includes(flow.returnTo) ? flow.returnTo : '/#profile-section', origin).href);
    } catch {
      // Provider errors can include authorization codes and tokens.
      responseHeaders.set('Location', origin + '/signin.html?error=google-signin-failed');
    }
    return new Response(null, {status: 303, headers: responseHeaders});
  }

  async function handler(request: IncomingMessage, response: ServerResponse) {
    const result = await webHandler(new Request(new URL(request.url ?? '/', origin), {
      method: request.method,
      headers: Object.fromEntries(Object.entries(request.headers).flatMap(([key, value]) => value === undefined ? [] : [[key, Array.isArray(value) ? value.join(', ') : value]])),
    }));
    response.statusCode = result.status;
    result.headers.forEach((value, key) => {if (key !== 'set-cookie') response.setHeader(key, value);});
    const cookies = result.headers.getSetCookie();
    if (cookies.length) response.setHeader('Set-Cookie', cookies);
    response.end();
  }
  return {gateway, handler, webHandler};
}
