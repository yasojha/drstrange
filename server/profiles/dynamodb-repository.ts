import {ConditionalCheckFailedException} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient, DeleteCommand, GetCommand, PutCommand, QueryCommand, UpdateCommand,
  type QueryCommandInput, type QueryCommandOutput,
} from '@aws-sdk/lib-dynamodb';
import type {SavedProfile, ProfileInput} from './domain.js';
import {validateProfile} from './domain.js';
import type {ProfileRepository} from './repository.js';

export const PROFILE_SCHEMA_VERSION = 1;
type Document = Record<string, unknown>;

const key = (ownerId: string, id: string) => ({ownerId, id});
const conditionalFailure = (error: unknown) => error instanceof ConditionalCheckFailedException;
function toProfile(row: Document): SavedProfile {
  // Fail closed on incompatible future schema instead of returning malformed data.
  if (row.schemaVersion !== PROFILE_SCHEMA_VERSION || typeof row.id !== 'string' ||
      typeof row.createdAt !== 'string' || typeof row.updatedAt !== 'string') {
    throw new Error('Unsupported profile storage schema.');
  }
  const input = validateProfile({label: row.label, birth: row.birth});
  return {id: row.id, ...input, createdAt: row.createdAt, updatedAt: row.updatedAt};
}

/** Same domain contract as Postgres, with owner partition keys rather than SQL.
 * No Scan, global index, or client-controlled owner ID. */
export function createDynamoProfileRepository(
  client: DynamoDBDocumentClient, table: string, now = () => new Date(),
): ProfileRepository {
  if (!table.trim()) throw new Error('Profile table is required.');
  return {
    async list(ownerId) {
      const rows: SavedProfile[] = [];
      let cursor: QueryCommandInput["ExclusiveStartKey"];
      do {
        const page: QueryCommandOutput = await client.send(new QueryCommand({
          TableName: table, KeyConditionExpression: '#owner = :owner',
          ExpressionAttributeNames: {'#owner': 'ownerId'},
          ExpressionAttributeValues: {':owner': ownerId}, ConsistentRead: true,
          ExclusiveStartKey: cursor,
        }));
        for (const row of page.Items ?? []) rows.push(toProfile(row));
        cursor = page.LastEvaluatedKey;
      } while (cursor);
      return rows.sort((a,b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
    },
    async find(ownerId,id) {
      const result = await client.send(new GetCommand({
        TableName:table, Key:key(ownerId,id), ConsistentRead:true,
      }));
      return result.Item ? toProfile(result.Item) : null;
    },
    async create(ownerId,id,input:ProfileInput) {
      const timestamp = now().toISOString();
      const row = {...key(ownerId,id), label:input.label,birth:input.birth, createdAt:timestamp, updatedAt:timestamp, schemaVersion:PROFILE_SCHEMA_VERSION};
      await client.send(new PutCommand({
        TableName:table, Item:row,
        ConditionExpression:'attribute_not_exists(#owner) AND attribute_not_exists(#id)',
        ExpressionAttributeNames:{'#owner':'ownerId','#id':'id'},
      }));
      return toProfile(row);
    },
    async update(ownerId,id,input:ProfileInput) {
      try {
        const result = await client.send(new UpdateCommand({
          TableName:table, Key:key(ownerId,id),
          ConditionExpression:'attribute_exists(#owner) AND attribute_exists(#id) AND #v = :v',
          UpdateExpression:'SET #label = :label, #birth = :birth, #updated = :updated',
          ExpressionAttributeNames:{'#owner':'ownerId','#id':'id','#v':'schemaVersion','#label':'label','#birth':'birth','#updated':'updatedAt'},
          ExpressionAttributeValues:{':v':PROFILE_SCHEMA_VERSION,':label':input.label,':birth':input.birth,':updated':now().toISOString()},
          ReturnValues:'ALL_NEW',
        }));
        if(!result.Attributes)throw new Error('Profile update returned no row.');
        return toProfile(result.Attributes);
      } catch(error) {
        if(conditionalFailure(error))return null;
        throw error;
      }
    },
    async remove(ownerId,id) {
      const result = await client.send(new DeleteCommand({
        TableName:table, Key:key(ownerId,id), ReturnValues:'ALL_OLD',
      }));
      return Boolean(result.Attributes);
    },
  };
}
