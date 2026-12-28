/** Identity is established by a verified provider session, not a browser field. */
export interface VerifiedIdentity { subject: string; name: string; email: string; firstName?: string; lastName?: string }
export class AuthRateLimitError extends Error {
  constructor() { super('Too many sign-in attempts. Please try again shortly.'); }
}
export type AccountAction = 'sign-in' | 'register' | 'google' | 'password-reset' | 'reset-password' | 'sign-out';
export type AccountInput = Record<string, string>;
export interface AuthOutcome { body: unknown; cookies?: readonly string[] }
export interface AuthGateway {
  readonly configured: boolean;
  readonly methods?: {google: boolean; password: boolean; passwordReset: boolean};
  session(headers: Readonly<Record<string, string | string[] | undefined>>): Promise<VerifiedIdentity | null>;
  execute(action: AccountAction, input: AccountInput, headers: Readonly<Record<string, string | string[] | undefined>>): Promise<AuthOutcome>;
}
/** No authentication by default. There is no fake identity or storage fallback. */
export const unavailableAuth: AuthGateway = {
  configured: false,
  async session() { return null; },
  async execute() { throw new Error('Authentication provider not configured.'); },
};
