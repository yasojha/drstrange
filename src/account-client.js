// Single same-origin HTTP adapter. Browser code never holds DB credentials or treats
// localStorage as proof of authentication.
export const PROFILE_RETURN = '/#profile-section';
export function safeReturnPath(value) {
 return ['/#profile-section','/#chart-section','/'].includes(value) ? value : PROFILE_RETURN;
}
export function createAccountClient(fetcher = fetch) {
 async function request(path, input) {
  const response = await fetcher('/api/account/' + path, {
   method: input === undefined ? 'GET' : 'POST',
   credentials: 'same-origin',
   cache: 'no-store',
   headers: input === undefined ? {'Accept':'application/json'} : {'Accept':'application/json','Content-Type':'application/json'},
   ...(input === undefined ? {} : {body:JSON.stringify(input)})
  });
  if (!response.ok) {
   if (response.status === 503) throw new Error('Account services are not available yet.');
   if (response.status === 401) throw new Error('Sign-in failed. Check your credentials.');
   throw new Error('Could not complete the request. Please try again.');
  }
  return response.json();
 }
 return {
  session: () => request('session'),
  signIn: (email,password) => request('sign-in',{email,password}),
  register: (name,email,password) => request('register',{name,email,password}),
  reset: email => request('password-reset',{email}),
  finishReset: (token,password) => request('reset-password',{token,password}),
  signOut: () => request('sign-out',{}),
  google: returnTo => request('google',{returnTo:safeReturnPath(returnTo)})
 };
}
