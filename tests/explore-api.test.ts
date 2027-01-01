import assert from 'node:assert/strict';
import test from 'node:test';
import type {AddressInfo} from 'node:net';
import {createApp} from '../server/bootstrap.ts';
import {initialProfiles} from '../server/explore/seed.ts';
import {validatePublicProfile} from '../server/explore/domain.ts';
import type {PublicProfileRepository} from '../server/explore/repository.ts';
import type {AuthGateway} from '../server/auth/port.ts';
const origin='https://offplane.test';
test('seed has sourced timed charts and no invented unknown time',()=>{
 assert.equal(initialProfiles.length,3);
 assert.equal(initialProfiles.find(p=>p.id==='sachin-tendulkar')?.birth.time,'');
 assert.throws(()=>validatePublicProfile({...initialProfiles[2],birth:{...initialProfiles[2].birth,time:'12:00'}}));
 assert.throws(()=>validatePublicProfile({...initialProfiles[0],portrait:{...initialProfiles[0].portrait,url:'javascript:alert(1)'}}));
});
test('Explore HTTP authentication, publishing, origin checks and favourite isolation',async()=>{
 const stored=new Map(initialProfiles.map(p=>[p.id,p])),favourites=new Map<string,Set<string>>();
 const repo:PublicProfileRepository={async list(){return [...stored.values()];},async publish(p){stored.set(p.id,p);},async favourites(u){return [...(favourites.get(u)??[])];},async favourite(u,id,enabled){const set=favourites.get(u)??new Set();enabled?set.add(id):set.delete(id);favourites.set(u,set);}};
 const auth:AuthGateway={configured:true,async session(h){const subject=String(h.authorization??'');return subject?{subject,name:'Test',email:'test@example.test'}:null;},async execute(){return {body:{}};}};
 const app=await createApp({auth,origin,explore:repo,exploreAdmins:new Set(['admin'])});
 await app.listen(0,'127.0.0.1');const base='http://127.0.0.1:'+(app.getHttpServer().address() as AddressInfo).port+'/api/explore';
 const call=(path='',subject='',body?:unknown,requestOrigin=origin)=>fetch(base+path,{method:body===undefined?'GET':'PUT',headers:{authorization:subject,origin:requestOrigin,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 try{
  assert.equal((await call()).status,401);
  assert.equal((await call('','user')).headers.get('cache-control'),'private, no-store');
  assert.equal((await call('/publish/barack-obama','user',initialProfiles[0])).status,403);
  assert.equal((await call('/publish/barack-obama','admin',initialProfiles[0],'https://evil.test')).status,403);
  assert.equal((await call('/publish/barack-obama','admin',{...initialProfiles[0],rating:'X'})).status,400);
  assert.equal((await call('/publish/barack-obama','admin',initialProfiles[0])).status,200);
  assert.equal((await call('/favourites/barack-obama','user',{enabled:true})).status,200);
  assert.deepEqual((await (await call('','user')).json()).favourites,['barack-obama']);
  assert.deepEqual((await (await call('','other')).json()).favourites,[]);
  assert.equal((await call('/favourites/nonexistent','user',{enabled:true})).status,404);
  assert.equal((await call('/favourites/barack-obama','user',{enabled:false})).status,200);
  assert.deepEqual((await (await call('','user')).json()).favourites,[]);
 }finally{await app.close();}
});
