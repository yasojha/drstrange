import {DeleteCommand, GetCommand, PutCommand, QueryCommand, UpdateCommand} from '@aws-sdk/lib-dynamodb';
import type {DynamoDBDocumentClient} from '@aws-sdk/lib-dynamodb';
import {conditionalFailure} from '../dynamodb/client.js';
import type {ProfileInput, SavedProfile} from './domain.js';
import type {ProfileRepository} from './repository.js';

interface ProfileItem extends ProfileInput {
  userId: string;
  profileId: string;
  createdAt: string;
  updatedAt: string;
}

function toProfile(item: ProfileItem): SavedProfile {
  return {id: item.profileId, label: item.label, birth: item.birth, createdAt: item.createdAt, updatedAt: item.updatedAt};
}

export function createDynamoProfileRepository(
  db: DynamoDBDocumentClient, table: string, now = () => new Date(),
): ProfileRepository {
  const key = (userId: string, profileId: string) => ({userId, profileId});
  return {
    async list(userId) {
      const profiles: SavedProfile[] = [];
      let cursor: Record<string, unknown> | undefined;
      do {
        const page = await db.send(new QueryCommand({
          TableName: table, IndexName: 'userId-updatedAt-index',
          KeyConditionExpression: 'userId = :owner', ExpressionAttributeValues: {':owner': userId},
          ScanIndexForward: false, Limit: 100, ExclusiveStartKey: cursor,
        }));
        profiles.push(...(page.Items ?? []).map(item => toProfile(item as ProfileItem)));
        cursor = page.LastEvaluatedKey;
      } while (cursor);
      return profiles.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
    },
    async find(userId, profileId) {
      const result = await db.send(new GetCommand({TableName: table, Key: key(userId, profileId), ConsistentRead: true}));
      return result.Item ? toProfile(result.Item as ProfileItem) : null;
    },
    async create(userId, profileId, input) {
      const timestamp = now().toISOString();
      const item: ProfileItem = {...input, ...key(userId, profileId), createdAt: timestamp, updatedAt: timestamp};
      await db.send(new PutCommand({
        TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(userId)',
      }));
      return toProfile(item);
    },
    async update(userId, profileId, input) {
      try {
        const result = await db.send(new UpdateCommand({
          TableName: table, Key: key(userId, profileId),
          ConditionExpression: 'attribute_exists(userId) AND attribute_exists(profileId)',
          UpdateExpression: 'SET #label = :label, birth = :birth, updatedAt = :updated',
          ExpressionAttributeNames: {'#label': 'label'},
          ExpressionAttributeValues: {':label': input.label, ':birth': input.birth, ':updated': now().toISOString()},
          ReturnValues: 'ALL_NEW',
        }));
        return toProfile(result.Attributes as ProfileItem);
      } catch (error) {
        if (conditionalFailure(error)) return null;
        throw error;
      }
    },
    async remove(userId, profileId) {
      const result = await db.send(new DeleteCommand({
        TableName: table, Key: key(userId, profileId), ReturnValues: 'ALL_OLD',
      }));
      return !!result.Attributes;
    },
  };
}
