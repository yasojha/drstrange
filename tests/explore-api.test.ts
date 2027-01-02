import assert from 'node:assert/strict';
import test from 'node:test';
import type {AddressInfo} from 'node:net';
import {createApp} from '../server/bootstrap.ts';
import {initialProfiles} from '../server/explore/seed.ts';
import {validatePublicProfile,eligiblePublicProfiles} from '../server/explore/domain.ts';
import type {PublicProfileRepository} from '../server/explore/repository.ts';
import type {AuthGateway} from '../server/auth/port.ts';
const origin='https://offplane.test';
test('seed only contains sourced timed charts, and validation drops outcome data',()=>{
 assert.equal(initialProfiles.length,31);
 assert.equal(new Set(initialProfiles.map(p=>p.id)).size,initialProfiles.length);
 for(const p of initialProfiles){
  assert.equal(p.birth.unknownTime,false);assert.match(p.birth.time,/^\d{2}:\d{2}$/);
  assert.ok(['AA','A','B'].includes(p.rating));assert.ok(p.sources.length);
  assert.equal('events' in p,false);assert.equal('portrait' in p,false);assert.equal('description' in p,false);
 }
 const seed=initialProfiles[0];
 assert.throws(()=>validatePublicProfile({...seed,rating:'X',birth:{...seed.birth,unknownTime:true,time:''}}));
 assert.throws(()=>validatePublicProfile({...seed,rating:'C'}));
 assert.throws(()=>validatePublicProfile({...seed,birth:{...seed.birth,time:''}}));
 assert.deepEqual(validatePublicProfile({...seed,events:[{title:'Known outcome'}],portrait:{url:'https://example.test/img'},description:'Biography'}),seed);
 assert.deepEqual(eligiblePublicProfiles([seed,{...seed,rating:'DD'}]),[seed]);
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
  assert.equal((await call('/barack-obama')).status,401);
  assert.deepEqual(await (await call('/barack-obama','user')).json(),initialProfiles[0]);
  assert.equal((await call('/not-a-published-profile','user')).status,404);
  const sachin=initialProfiles.find(p=>p.id==='sachin-tendulkar');
  assert.ok(sachin);
  assert.deepEqual(await (await call('/sachin-tendulkar','user')).json(),sachin);
  assert.equal((await call('/sachin-tendulkar')).status,401);
  const newProfile=initialProfiles.find(p=>p.id==='salman-khan');
  assert.ok(newProfile);
  assert.deepEqual(await (await call('/salman-khan','user')).json(),newProfile);
  assert.equal((await call('/salman-khan')).status,401);
  const president=initialProfiles.find(p=>p.id==='emmanuel-macron');
  assert.ok(president);
  assert.deepEqual(await (await call('/emmanuel-macron','user')).json(),president);
  assert.equal((await call('/emmanuel-macron')).status,401);
  assert.equal((await call('/publish/barack-obama','admin',{...initialProfiles[0],rating:'C'})).status,400);
  assert.equal((await call('','user')).headers.get('cache-control'),'private, no-store');
  assert.equal((await call('/publish/barack-obama','user',initialProfiles[0])).status,403);
  assert.equal((await call('/publish/barack-obama','admin',initialProfiles[0],'https://evil.test')).status,403);
  assert.equal((await call('/publish/barack-obama','admin',{...initialProfiles[0],rating:'X'})).status,400);
  const published=await call('/publish/barack-obama','admin',{...initialProfiles[0],events:[{title:'Known outcome'}],portrait:{url:'https://example.test/img'},description:'Biography'});
  assert.equal(published.status,200);assert.deepEqual(await published.json(),initialProfiles[0]);
  assert.deepEqual((await (await call('','user')).json()).profiles,initialProfiles);
  assert.equal((await call('/favourites/barack-obama','user',{enabled:true})).status,200);
  assert.deepEqual((await (await call('','user')).json()).favourites,['barack-obama']);
  assert.deepEqual((await (await call('','other')).json()).favourites,[]);
  assert.equal((await call('/favourites/nonexistent','user',{enabled:true})).status,404);
  assert.equal((await call('/favourites/barack-obama','user',{enabled:false})).status,200);
  assert.deepEqual((await (await call('','user')).json()).favourites,[]);
 }finally{await app.close();}
});
