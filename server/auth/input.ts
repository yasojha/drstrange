import type {AccountAction, AccountInput} from './port.js';

const fields: Record<AccountAction, readonly string[]> = {
  'sign-in': ['email','password'],
  register: ['name','email','password'],
  google: ['returnTo'],
  'password-reset': ['email'],
  'reset-password': ['token','password'],
  'sign-out': [],
};
export const accountActions = Object.keys(fields) as AccountAction[];
export function accountInput(action: AccountAction, input: unknown): AccountInput {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) throw new Error('Invalid request.');
  const body = input as Record<string, unknown>, result: AccountInput = {};
  for (const key of fields[action]) {
    const value = body[key];
    if (typeof value !== 'string' || !value.trim() || value.length > (key === 'token' ? 2048 : key === 'email' ? 254 : 128)) throw new Error('Invalid request.');
    // Passwords and tokens are opaque; never trim or normalize them.
    result[key] = key === 'password' || key === 'token' ? value : value.trim();
  }
  if (result.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)) throw new Error('Invalid email address.');
  if ((action === 'register' || action === 'reset-password') && result.password.length < 12) throw new Error('Choose a password with at least 12 characters.');
  if (action === 'google' && !['/','/#profile-section','/#chart-section','/explore.html'].includes(result.returnTo)) throw new Error('Invalid return path.');
  return result;
}
