import assert from 'node:assert/strict';
import test from 'node:test';
import {validateProfile} from '../server/profiles/domain.ts';
import {createProfileService, UnauthorizedProfileError} from '../server/profiles/service.ts';
import {createPostgresProfileRepository} from '../server/profiles/postgres-repository.ts';

const id = '00000000-0000-4000-8000-000000000001';
const fixture = {label:'Example',birth:{name:'Example',gender:'',date:'2000-01-01',time:'12:00',unknownTime:false,city:'Delhi',lat:'28.6139',lon:'77.209',offset:'5.5',returnLocation:'birth'}};
const birth = validateProfile(fixture).birth;
const row = {id, label:'Example',birth,created_at:'2026-12-24T00:00:00Z',updated_at:'2026-12-24T00:00:00Z'};

/** Test-only adapter, with an independent namespace per owner. Not a production fallback. */
function memoryRepository() {
  const data = new Map(), key = (owner, id) => JSON.stringify([owner,id]);
  return {
    async list(owner){return [...data].filter(([k])=>JSON.parse(k)[0]===owner).map(([,r])=>structuredClone(r));},
    async find(owner,id){return structuredClone(data.get(key(owner,id))??null);},
    async create(owner,id,input){
      const k=key(owner,id); if(data.has(k))throw new Error('duplicate');
      const result={...input,id,createdAt:'2026-12-24T00:00:00.000Z',updatedAt:'2026-12-24T00:00:00.000Z'}; data.set(k,structuredClone(result));return result;
    },
    async update(owner,id,input){
      const k=key(owner,id), old=data.get(k); if(!old)return null;
      const result={...old,...input};data.set(k,structuredClone(result));return result;
    },
    async remove(owner,id){return data.delete(key(owner,id));},
  };
}
test('profile validation normalizes browser strings and strips client-supplied identity',()=>{
  const input=validateProfile({...fixture, ownerId:'attacker', birth:{...fixture.birth, unused:'data'}});
  assert.deepEqual(input,{label:'Example',birth:{...fixture.birth,lat:28.6139,lon:77.209,offset:5.5,returnLat:null,returnLon:null}});
});
test('profile validation rejects impossible dates, missing coordinates and invalid user input',()=>{
  for(const bad of [{date:'2000-02-30'},{lat:''},{offset:null},{lon:181},{time:'24:00'},{gender:'invalid'},{returnLocation:'custom'}]){
    assert.throws(()=>validateProfile({...fixture,birth:{...fixture.birth,...bad}}),/Invalid/);
  }
  assert.throws(()=>validateProfile({...fixture,label:'  '}),/Invalid/);
  const unknown=validateProfile({...fixture,birth:{...fixture.birth,unknownTime:true,time:''}});
  assert.equal(unknown.birth.time,''); assert.equal(unknown.birth.unknownTime,true);
});
test('repository contract: a service never reads, updates or deletes another account profile',async()=>{
  const service=createProfileService(memoryRepository(),()=>id);
  assert.throws(()=>service.list(''),UnauthorizedProfileError);
  assert.throws(()=>service.create('owner-a',{label:'bad'}),/Invalid/);
  const saved=await service.create('owner-a',fixture);
  assert.equal(saved.id,id);
  assert.deepEqual(await service.list('owner-b'),[]);
  assert.equal(await service.find('owner-b',id),null);
  assert.equal(await service.update('owner-b',id,fixture),null);
  assert.equal(await service.remove('owner-b',id),false);
  await service.create('owner-b',{...fixture,label:'Second owner'});
  await service.update('owner-a',id,{...fixture,label:'Updated'});
  assert.equal((await service.find('owner-a',id)).label,'Updated');
  assert.equal((await service.find('owner-b',id)).label,'Second owner');
  assert.equal(await service.remove('owner-a',id),true);
  assert.equal((await service.list('owner-a')).length,0);
  assert.equal((await service.list('owner-b')).length,1);
});
test('Postgres adapter scopes every SQL operation and binds all user values',async()=>{
  const calls=[];
  const db={async query(sql,params){calls.push({sql,params});return [row];}};
  const port=createPostgresProfileRepository(db), owner="untrusted' --", payload=validateProfile({...fixture,label:"a' --"});
  assert.equal((await port.list(owner))[0].id,id);
  await port.find(owner,id);await port.create(owner,id,payload);await port.update(owner,id,payload);await port.remove(owner,id);
  assert.equal(calls.length,5);
  for(const [i,call] of calls.entries()){
    assert.equal(call.params[0],owner);
    assert.ok(!call.sql.includes(owner));
    assert.match(call.sql,i===2?/INSERT INTO birth_profiles \(owner_id, id, label, birth\)/:/WHERE owner_id = \$1/);
    if(i>0)assert.equal(call.params[1],id);
    if(i===2||i===3){assert.equal(call.params[2],payload.label);assert.equal(JSON.parse(call.params[3]).name,'Example');}
  }
});
test('Postgres adapter returns absence without exposing other owners',async()=>{
  const port=createPostgresProfileRepository({async query(){return []}});
  assert.deepEqual(await port.list('owner'),[]);
  assert.equal(await port.find('owner',id),null);
  assert.equal(await port.update('owner',id,validateProfile(fixture)),null);
  assert.equal(await port.remove('owner',id),false);
});
