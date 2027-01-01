import {DeleteCommand,PutCommand,QueryCommand,type DynamoDBDocumentClient} from '@aws-sdk/lib-dynamodb';
import {eligiblePublicProfiles,type PublicProfile} from './domain.js';
import {initialProfiles} from './seed.js';
export interface PublicProfileRepository {
 list():Promise<PublicProfile[]>; publish(profile:PublicProfile):Promise<void>;
 favourites(subject:string):Promise<string[]>; favourite(subject:string,id:string,enabled:boolean):Promise<void>;
}
// A distinct namespace, never a valid private account UUID. Supports a dedicated
// table with the same key schema or the existing table without an IAM migration.
const catalogue='explore:catalogue';
const fav=(subject:string)=>'explore:favourites:'+subject;
export function createDynamoPublicProfileRepository(db:DynamoDBDocumentClient,table:string):PublicProfileRepository{
 async function read(userId:string){
  const items:Record<string,unknown>[]=[];let cursor:Record<string,unknown>|undefined;
  do{const page=await db.send(new QueryCommand({TableName:table,KeyConditionExpression:'userId = :id',ExpressionAttributeValues:{':id':userId},ConsistentRead:true,ExclusiveStartKey:cursor}));items.push(...(page.Items??[]));cursor=page.LastEvaluatedKey;}while(cursor);
  return items;
 }
 return {
  async list(){const profiles=new Map(initialProfiles.map(p=>[p.id,p]));for(const item of await read(catalogue)){const p=item.publicProfile as PublicProfile;profiles.set(p.id,p);}return eligiblePublicProfiles([...profiles.values()]).sort((a,b)=>a.name.localeCompare(b.name));},
  async publish(profile){await db.send(new PutCommand({TableName:table,Item:{userId:catalogue,profileId:profile.id,publicProfile:profile}}));},
  async favourites(subject){return (await read(fav(subject))).map(item=>String(item.profileId));},
  async favourite(subject,id,enabled){const key={userId:fav(subject),profileId:id};if(enabled)await db.send(new PutCommand({TableName:table,Item:key}));else await db.send(new DeleteCommand({TableName:table,Key:key}));}
 };
}
