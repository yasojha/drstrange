import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAccountClient,safeReturnPath} from '../src/account-client.js';
import {createProfileClient} from '../src/profile-client.js';
test('return paths are allowlisted and external/encoded redirects are rejected',()=>{
 assert.equal(safeReturnPath('/#profile-section'),'/#profile-section');
 for(const value of ['https://evil.test','//evil.test','/%2f/evil.test','javascript:alert(1)',null])assert.equal(safeReturnPath(value),'/#profile-section');
});
test('account and profile clients use same-origin API and no browser storage',async()=>{
 const calls=[], fetcher=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({ready:false})}};
 const accounts=createAccountClient(fetcher),profiles=createProfileClient(fetcher);
 await accounts.session();await accounts.signIn('test@example.test','synthetic-password');await accounts.google('/#profile-section');
 await profiles.list();await profiles.create({label:'synthetic'});await profiles.update('id',{label:'changed'});await profiles.remove('id');
 assert.deepEqual(calls.map(c=>c.url),['/api/account/session','/api/account/sign-in','/api/account/google','/api/profiles','/api/profiles','/api/profiles/id','/api/profiles/id']);
 assert.ok(calls.every(c=>c.options.credentials==='same-origin'&&c.options.cache==='no-store'));
});
test('guest account page starts fail-closed, profile CTA is visible and controls hidden',()=>{
 const sign=readFileSync(new URL('../src/signin.html',import.meta.url),'utf8'), home=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
 assert.match(sign,/id="google-signin"[^>]*disabled/);
 assert.match(sign,/id="account-submit"[^>]*disabled/);
 assert.match(home,/id="cloud-profile-controls" hidden/);
 assert.match(home,/signin\.html\?returnTo=/);
});
