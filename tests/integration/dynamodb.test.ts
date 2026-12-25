import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {DynamoDBClient,CreateTableCommand,DeleteTableCommand,waitUntilTableExists} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient} from '@aws-sdk/lib-dynamodb';
import {createDynamoProfileRepository} from '../../server/profiles/dynamodb-repository.ts';
import {createApp} from '../../server/bootstrap.ts';
import type {AuthGateway} from '../../server/auth/port.ts';
import {validateProfile,type SavedProfile} from '../../server/profiles/domain.ts';
import type {AddressInfo} from 'node:net';

const raw=process.env.VDIMENSIONS_TEST_DYNAMODB_ENDPOINT;
if(!raw)throw new Error('Supply only a disposable local DynamoDB emulator endpoint.');
const url=new URL(raw);
if(url.protocol!=='http:'||!['localhost','127.0.0.1'].includes(url.hostname)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('Only a loopback DynamoDB emulator is supported.');
const client=new DynamoDBClient({endpoint:url.origin,region:'us-east-1',credentials:{accessKeyId:'localtest',secretAccessKey:'localtest'},maxAttempts:1});
const ORIGIN='https://example.test';
const auth:AuthGateway={
 configured:true,
 async session(headers){
  const subject=headers.authorization==='Bearer synthetic-a'?'a':headers.authorization==='Bearer synthetic-b'?'b':null;
  return subject?{subject,name:'Synthetic',email:'test@example.test'}:null;
 },
 async execute(){return {body:{ok:true}};},
};
const fixture=validateProfile({label:'Synthetic',birth:{name:'Synthetic',gender:'',date:'2000-01-01',time:'12:00',unknownTime:false,city:'Delhi',lat:28.6,lon:77.2,offset:5.5,returnLocation:'birth'}});

test('DynamoDB conditional writes, owner keys, list order and Nest isolation',async()=>{
 const table='vd-test-'+randomUUID();
 let created=false,app:Awaited<ReturnType<typeof createApp>>|undefined;
 const document=DynamoDBDocumentClient.from(client);
 let tick=0;
 const repo=createDynamoProfileRepository(document,table,()=>new Date(1700000000000+(tick++)*1000));
 try{
  await client.send(new CreateTableCommand({
   TableName:table,BillingMode:'PAY_PER_REQUEST',
   AttributeDefinitions:[{AttributeName:'ownerId',AttributeType:'S'},{AttributeName:'id',AttributeType:'S'}],
   KeySchema:[{AttributeName:'ownerId',KeyType:'HASH'},{AttributeName:'id',KeyType:'RANGE'}],
  }));created=true;
  await waitUntilTableExists({client,maxWaitTime:20,minDelay:1,maxDelay:2},{TableName:table});
  const id=randomUUID(),second=randomUUID();
  const first=await repo.create('a',id,fixture);
  await assert.rejects(repo.create('a',id,{...fixture,label:'Overwrite'}));
  assert.equal((await repo.find('a',id))?.label,'Synthetic');
  assert.equal(await repo.find('b',id),null);
  assert.equal(await repo.update('b',id,fixture),null);
  assert.equal(await repo.remove('b',id),false);
  await repo.create('b',id,{...fixture,label:'Separate owner'});
  await repo.create('a',second,fixture);
  assert.deepEqual((await repo.list('a')).map(x=>x.id),[second,id]);
  const updated=await repo.update('a',id,{...fixture,label:'Updated'});
  assert.equal(updated?.createdAt,first.createdAt);
  assert.deepEqual((await repo.list('a')).map(x=>x.id),[id,second]);
  assert.equal((await repo.find('b',id))?.label,'Separate owner');

  async function start(){
   app=await createApp({auth,repository:createDynamoProfileRepository(document,table),origin:ORIGIN});
   await app.listen(0,'127.0.0.1');
   const base='http://127.0.0.1:'+(app.getHttpServer().address() as AddressInfo).port+'/api/profiles';
   return (who:string,path='',method='GET',body?:unknown,origin=ORIGIN)=>fetch(base+path,{method,headers:{Authorization:'Bearer synthetic-'+who,Origin:origin,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  }
  let request=await start();
  assert.equal((await request('unknown')).status,401);
  assert.equal((await request('a','','POST',fixture,'https://outside.test')).status,403);
  const response=await request('a','','POST',{...fixture,ownerId:'b'});
  assert.equal(response.status,201);
  const saved=await response.json() as SavedProfile;
  assert.equal((await request('b','/'+saved.id)).status,404);
  assert.equal((await request('b','/'+saved.id,'PUT',fixture)).status,404);
  assert.equal((await request('b','/'+saved.id,'DELETE')).status,404);
  await app!.close();app=undefined;request=await start();
  assert.equal((await request('a','/'+saved.id)).status,200);
  assert.equal((await request('a','/'+saved.id,'DELETE')).status,200);
  assert.equal((await request('a','/'+saved.id)).status,404);
 }finally{
  await app?.close();
  if(created)await client.send(new DeleteTableCommand({TableName:table}));
  client.destroy();
 }
});
