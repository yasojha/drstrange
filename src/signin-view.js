import {createAccountClient,safeReturnPath,readAccountSession,renderAccountLinks} from './account-client.js';
const client=createAccountClient();
const $=id=>document.getElementById(id), form=$('account-form'), status=$('account-status');
const options=$('account-options'), member=$('account-member'), google=$('google-signin'), submit=$('account-submit');
const params=new URLSearchParams(location.search), returnTo=safeReturnPath(params.get('returnTo'));
const resetToken=params.get('token');
if(resetToken){const clean=new URL(location.href);clean.searchParams.delete('token');history.replaceState(null,'',clean.href);}
let mode=resetToken?'finish-reset':'signin', ready=false, pending=false;
let methods={google:false,password:false,passwordReset:false};
const tabs=[...document.querySelectorAll('[data-account-mode]')];
function configure(){
 const passwordReady=ready&&methods.password;
 const register=mode==='register', resetting=mode==='reset', finish=mode==='finish-reset';
 $('account-tabs').hidden=!methods.password;
 $('account-divider').hidden=!methods.password;
 form.hidden=!methods.password;
 $('account-email-status').hidden=!ready||methods.password;
 $('account-name-field').hidden=!register;
 $('account-password-field').hidden=resetting;
 form.elements.name.required=register;
 form.elements.name.disabled=!passwordReady||pending||!register;
 form.elements.email.disabled=!passwordReady||pending||finish;
 form.elements.email.required=!finish;
 form.elements.email.closest('label').hidden=finish;
 form.elements.password.disabled=!passwordReady||pending||resetting;
 form.elements.password.required=!resetting;
 form.elements.password.minLength=register||finish?12:0;
 form.elements.password.autocomplete=register||finish?'new-password':'current-password';
 $('account-password-help').hidden=!(register||finish);
 submit.disabled=!passwordReady||pending;
 submit.textContent=register?'Create account':resetting?'Send reset link':finish?'Set new password':'Sign in';
 $('account-forgot').textContent=resetting||finish?'Back to sign in':'Forgot password?';
 $('account-forgot').hidden=!methods.passwordReset;
 google.disabled=!ready||!methods.google||pending;
 google.hidden=resetting||finish;
 for(const tab of tabs){tab.setAttribute('aria-pressed',String(tab.dataset.accountMode===mode));tab.disabled=pending;}
}
for(const tab of tabs)tab.addEventListener('click',()=>{mode=tab.dataset.accountMode;form.elements.password.value='';$('account-error').textContent='';configure()});
$('account-forgot').addEventListener('click',()=>{mode=mode==='reset'||mode==='finish-reset'?'signin':'reset';form.elements.password.value='';$('account-error').textContent='';configure()});
function error(e){$('account-error').textContent=e instanceof Error?e.message:'Could not complete the request. Please try again.'}
async function state(){
 try{
  const session=await readAccountSession();
  renderAccountLinks(document,session.user);
  ready=session.ready===true;
  methods=session.methods??{google:false,password:false,passwordReset:false};
  status.textContent=ready?'':'Account services are not available yet.';
  options.hidden=!!session.user; member.hidden=!session.user;
  if(session.user)status.textContent='You are signed in.';
 }catch{ready=false;status.textContent='Account services are not available yet.'}
 configure();
 if(params.has('error'))$('account-error').textContent='Google sign-in could not be completed. Please try again.';
}
form.addEventListener('submit',async event=>{
 event.preventDefault();if(!ready||!methods.password||pending)return;
 pending=true;$('account-error').textContent='';configure();
 const email=form.elements.email.value.trim(),password=form.elements.password.value;
 try{
  if(mode==='reset'){await client.reset(email);status.textContent='If an account exists, a password reset email will be sent.'}
  else if(mode==='finish-reset'){await client.finishReset(resetToken,password);mode='signin';status.textContent='Password updated. Sign in with your new password.'}
  else if(mode==='register'){const result=await client.register(form.elements.name.value.trim(),email,password);if(result?.signedIn===true)location.assign(returnTo);else status.textContent='Check your email to verify your account.'}
  else {await client.signIn(email,password);location.assign(returnTo)}
 }catch(e){error(e)}
 finally{form.elements.password.value='';pending=false;configure()}
});
google.addEventListener('click',async()=>{
 if(!ready||!methods.google||pending)return;pending=true;configure();
 try{
  const {url}=await client.google(returnTo);
  const destination=new URL(url);
  if(destination.protocol!=='https:'||destination.hostname!=='accounts.google.com')throw new Error('Could not start Google sign-in.');
  location.assign(destination.href);
 }catch(e){error(e);pending=false;configure()}
});
$('account-signout').addEventListener('click',async()=>{if(pending)return;pending=true;try{await client.signOut();location.assign('/signin.html')}catch(e){error(e);pending=false}});
configure();state();
