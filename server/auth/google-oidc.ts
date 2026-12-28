import * as oidc from 'openid-client';
import type {GoogleIdentity, OAuthFlow} from './dynamodb-store.js';

export interface GoogleOidc {
  authorizationUrl(state: string, flow: OAuthFlow): Promise<string>;
  verifyCallback(url: URL, state: string, flow: OAuthFlow): Promise<GoogleIdentity>;
}

export function createGoogleOidc(
  origin: string, clientId: string, clientSecret: string,
  options?: {fetch?: oidc.CustomFetch},
): GoogleOidc {
  let configuration: Promise<oidc.Configuration> | undefined;
  async function config() {
    configuration ??= oidc.discovery(new URL('https://accounts.google.com'), clientId, clientSecret, undefined, {
      timeout: 10,
      ...(options?.fetch ? {[oidc.customFetch]: options.fetch} : {}),
    }).then(value => {
      oidc.enableNonRepudiationChecks(value);
      return value;
    }).catch(error => {configuration = undefined; throw error;});
    return configuration;
  }
  return {
    async authorizationUrl(state, flow) {
      return oidc.buildAuthorizationUrl(await config(), {
        redirect_uri: origin + '/api/auth/callback/google', response_type: 'code', scope: 'openid email profile',
        state, nonce: flow.nonce, code_challenge_method: 'S256',
        code_challenge: await oidc.calculatePKCECodeChallenge(flow.verifier),
      }).href;
    },
    async verifyCallback(url, state, flow) {
      const tokens = await oidc.authorizationCodeGrant(await config(), url, {
        expectedState: state, expectedNonce: flow.nonce, pkceCodeVerifier: flow.verifier, idTokenExpected: true,
      });
      const claims = tokens.claims();
      if (!claims || typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255 ||
          typeof claims.email !== 'string' || !claims.email || claims.email.length > 254 || claims.email_verified !== true) {
        throw new Error('Google account must have a verified email address.');
      }
      const firstName = typeof claims.given_name === 'string' ? claims.given_name : '';
      const lastName = typeof claims.family_name === 'string' ? claims.family_name : '';
      return {
        sub: claims.sub, email: claims.email, emailVerified: true, firstName, lastName,
        displayName: typeof claims.name === 'string' ? claims.name : [firstName, lastName].filter(Boolean).join(' ') || claims.email,
        avatarUrl: typeof claims.picture === 'string' && claims.picture.startsWith('https://') ? claims.picture : '',
      };
    },
  };
}
