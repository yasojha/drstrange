import {betterAuth, type BetterAuthOptions} from 'better-auth';
import {fromNodeHeaders, toNodeHandler} from 'better-auth/node';
import type {AuthGateway} from './port.js';

export interface GoogleAuthConfiguration {
  origin: string;
  secret: string;
  clientId: string;
  clientSecret: string;
  database: NonNullable<BetterAuthOptions['database']>;
}

/** Provider details stay behind AuthGateway; profile services only see a verified subject. */
export function googleAuthOptions(config: GoogleAuthConfiguration): BetterAuthOptions {
  return {
    appName: 'V Dimensions',
    baseURL: config.origin,
    basePath: '/api/auth',
    secret: config.secret,
    database: config.database,
    trustedOrigins: [config.origin],
    emailAndPassword: {enabled: false},
    socialProviders: {
      google: {clientId: config.clientId, clientSecret: config.clientSecret, disableIdTokenSignIn: true},
    },
    user: {
      modelName: 'auth_users',
      validateUserInfo: ({user}) => user.emailVerified === true ? undefined : {error: 'EMAIL_NOT_VERIFIED'},
    },
    session: {modelName: 'auth_sessions', expiresIn: 60 * 60 * 24 * 7},
    account: {modelName: 'auth_accounts', encryptOAuthTokens: true},
    verification: {modelName: 'auth_verifications'},
    rateLimit: {
      enabled: true, storage: 'database', modelName: 'auth_rate_limits',
      window: 60, max: 60,
      customRules: {'/sign-in/social': {window: 60, max: 10}},
    },
    advanced: {
      cookiePrefix: 'vdimensions',
      useSecureCookies: config.origin.startsWith('https:'),
      defaultCookieAttributes: {httpOnly: true, sameSite: 'lax', path: '/'},
      ipAddress: {ipAddressHeaders: ['x-forwarded-for']},
    },
    // Provider and database errors may contain tokens or credentials.
    logger: {disabled: true},
  };
}

export function createGoogleAuth(config: GoogleAuthConfiguration) {
  const provider = betterAuth(googleAuthOptions(config));
  const webHandler = async (request: Request) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && request.headers.get('origin') !== config.origin) {
      return Response.json({message: 'Origin not permitted.'}, {status: 403});
    }
    return provider.handler(request);
  };
  const gateway: AuthGateway = {
    configured: true,
    methods: {google: true, password: false, passwordReset: false},
    async session(headers) {
      const session = await provider.api.getSession({headers: fromNodeHeaders(headers)});
      if (!session?.user.emailVerified) return null;
      return {subject: session.user.id, name: session.user.name, email: session.user.email};
    },
    async execute(action, input, nodeHeaders) {
      if (action !== 'google' && action !== 'sign-out') throw new Error('Account method is unavailable.');
      // Keep the provider's HTTP pipeline, including CSRF and shared rate limits.
      const headers = fromNodeHeaders(nodeHeaders);
      headers.delete('content-length');
      headers.set('content-type', 'application/json');
      const returnTo = ['/', '/#profile-section', '/#chart-section'].includes(input.returnTo) ? input.returnTo : '/#profile-section';
      const endpoint = action === 'google' ? 'sign-in/social' : 'sign-out';
      const body = action === 'google' ? {
        provider: 'google', disableRedirect: true,
        callbackURL: new URL(returnTo, config.origin).href,
        errorCallbackURL: new URL('/signin.html?error=google-signin-failed', config.origin).href,
      } : {};
      const response = await webHandler(new Request(config.origin + '/api/auth/' + endpoint, {
        method: 'POST', headers, body: JSON.stringify(body),
      }));
      if (!response.ok) throw new Error('Account operation failed.');
      const data = await response.json() as {url?: string};
      return {
        body: action === 'google' ? {url: data.url} : {ok: true},
        cookies: response.headers.getSetCookie(),
      };
    },
  };
  return {gateway, handler: toNodeHandler(webHandler), provider, webHandler};
}
