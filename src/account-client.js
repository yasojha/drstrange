// Single same-origin HTTP adapter. Browser code never holds DB credentials or treats
// localStorage as proof of authentication.
export const PROFILE_RETURN = '/#profile-section';
export function safeReturnPath(value) {
 return ['/#profile-section','/#chart-section','/explore.html','/'].includes(value) ? value : PROFILE_RETURN;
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

// Share the in-flight page session read between the account header and profile workspace.
let pageSession;
export function readAccountSession(){
 if(!pageSession)pageSession=createAccountClient().session().catch(error=>{pageSession=undefined;throw error;});
 return pageSession;
}
export function accountDisplayName(user){
 if(!user)return 'Sign in';
 return String(user.firstName??'').trim()||String(user.name??'').trim().split(/\s+/)[0]||'My account';
}
export function renderAccountLinks(doc,user){
 const label=accountDisplayName(user);
 for(const link of doc.querySelectorAll('[data-account-link],#profile-account-link')){
  const iconOnly=!!user&&link.classList?.contains('header-account-link');
  link.textContent=iconOnly?'':label;
  link.setAttribute('aria-label',user?'My account':'Sign in');
  if(iconOnly){
   link.setAttribute('data-account-icon','');
   link.setAttribute('title','My account');
   const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');
   svg.setAttribute('aria-hidden','true');
   const path=doc.createElementNS(svg.namespaceURI,'path');
   path.setAttribute('d','M20 21v-2a7 7 0 0 0-14 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8');
   svg.append(path);link.append(svg);
  }else{
   link.removeAttribute('data-account-icon');
   if(link.classList?.contains('header-account-link'))link.removeAttribute('title');
  }
  if(user&&!iconOnly&&label!=='My account')link.setAttribute('data-i18n-skip','');else link.removeAttribute('data-i18n-skip');
 }
}
