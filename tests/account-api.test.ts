import assert from 'node:assert/strict';
import test from 'node:test';
import type {AddressInfo} from 'node:net';
import {createApp} from '../server/bootstrap.ts';
import type {AuthGateway} from '../server/auth/port.ts';
import type {ProfileRepository} from '../server/profiles/repository.ts';
import type {SavedProfile} from '../server/profiles/domain.ts';
const fixture={label:'Example',birth:{name:'Example',gender:'',date:'2000-01-01',time:'12:00',unknownTime:false,city:'Delhi',lat:28.6,lon:77.2,offset:5.5,returnLocation:'birth'}};
const ORIGIN='https://example.test';
function mockRepository():ProfileRepository{
 const data=new Map<string,SavedProfile>();const key=(owner:string,id:string)=>JSON.stringify([owner,id]);
 return {
  async list(owner){return [...data].filter(([k])=>JSON.parse(k)[0]===owner).map(([,x])=>x);},
  async find(owner,id){return data.get(key(owner,id))??null;},
  async create(owner,id,input){const row={...input,id,createdAt:new Date(0).toISOString(),updatedAt:new Date(0).toISOString()};data.set(key(owner,id),row);return row;},
  async update(owner,id,input){const k=key(owner,id),old=data.get(k);if(!old)return null;const row={...old,...input};data.set(k,row);return row;},
  async remove(owner,id){return data.delete(key(owner,id));}
 };
}
const auth:AuthGateway={
 configured:true,
 async session(headers){
  const subject=headers.authorization==='Bearer synthetic-a'?'a':headers.authorization==='Bearer synthetic-b'?'b':null;
  return subject?{subject,name:'Test User',email:'test@example.test'}:null;
 },
 async execute(action,input){
  if(action==='register')return {body:{signedIn:false}};
  if(action==='google')return {body:{url:'https://accounts.google.com/'},cookies:['synthetic=1; Path=/; HttpOnly; Secure']};
  return {body:{ok:true}};
 }
};
async function run(app:Awaited<ReturnType<typeof createApp>>, fn:(base:string)=>Promise<void>){
 await app.listen(0,'127.0.0.1');
 const port=(app.getHttpServer().address() as AddressInfo).port;
 try{await fn('http://127.0.0.1:'+port+'/api');}finally{await app.close();}
}
test('unconfigured production composition fails closed without fake sessions or data',async()=>{
 await run(await createApp(),async base=>{
  const session=await fetch(base+'/account/session');
  assert.deepEqual(await session.json(),{ready:false,user:null});
  assert.equal(session.headers.get('cache-control'),'private, no-store');
  const r=await fetch(base+'/profiles');
  assert.equal(r.status,503);
  const signup=await fetch(base+'/account/register',{method:'POST',headers:{'Content-Type':'application/json',Origin:ORIGIN},body:JSON.stringify({email:'test@example.test',password:'synthetic-password',name:'Test'})});
  assert.equal(signup.status,503);
 });
});
test('Nest HTTP routes scope profile data to the authenticated account, reject cross-origin mutations',async()=>{
 await run(await createApp({auth,repository:mockRepository(),origin:ORIGIN}),async base=>{
  const headers=(who:string,origin=ORIGIN)=>({Authorization:'Bearer synthetic-'+who,'Content-Type':'application/json',Origin:origin});
  assert.equal((await fetch(base+'/profiles')).status,401);
  assert.equal((await fetch(base+'/profiles',{method:'POST',headers:headers('a','https://other.test'),body:JSON.stringify(fixture)})).status,403);
  const created=await fetch(base+'/profiles',{method:'POST',headers:headers('a'),body:JSON.stringify({...fixture,ownerId:'b'})});
  assert.equal(created.status,201);
  const p=await created.json() as SavedProfile;
  const foreign=await fetch(base+'/profiles/'+p.id,{headers:headers('b')});
  assert.equal(foreign.status,404);
  assert.deepEqual(await (await fetch(base+'/profiles',{headers:headers('b')})).json(),[]);
  for(const method of ['PUT','DELETE']){
   const r=await fetch(base+'/profiles/'+p.id,{method,headers:headers('b'),...(method==='PUT'?{body:JSON.stringify(fixture)}:{})});assert.equal(r.status,404);
  }
  assert.equal((await fetch(base+'/profiles/'+p.id,{headers:headers('a')})).status,200);
  assert.equal((await fetch(base+'/profiles/'+p.id,{method:'DELETE',headers:headers('a')})).status,200);
 });
});
test('account routes validate return targets and password signup, preserve provider cookies',async()=>{
 await run(await createApp({auth,repository:mockRepository(),origin:ORIGIN}),async base=>{
  const headers={'Content-Type':'application/json',Origin:ORIGIN};
  const post=(action:string,body:unknown)=>fetch(base+'/account/'+action,{method:'POST',headers,body:JSON.stringify(body)});
  const state=await fetch(base+'/account/session',{headers:{Authorization:'Bearer synthetic-a'}});
  assert.deepEqual(await state.json(),{ready:true,user:{name:'Test User',email:'test@example.test'}});
  assert.equal((await post('register',{name:'Test',email:'test@example.test',password:'short'})).status,400);
  assert.equal((await post('google',{returnTo:'https://outside.test'})).status,400);
  const google=await post('google',{returnTo:'/#profile-section'});
  assert.equal(google.status,200);assert.match(google.headers.get('set-cookie')??'',/HttpOnly/);
  assert.deepEqual(await google.json(),{url:'https://accounts.google.com/'});
  const register=await post('register',{name:'Test',email:'test@example.test',password:'synthetic-password'});
  assert.equal(register.status,200);assert.deepEqual(await register.json(),{signedIn:false});
 });
});
