import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient} from '@aws-sdk/lib-dynamodb';

export interface DynamoTables {
  users: string;
  identities: string;
  profiles: string;
}

export function createDynamoClient(region: string) {
  // The SDK uses the EC2 role in production and the configured AWS profile locally.
  return DynamoDBDocumentClient.from(new DynamoDBClient({region}), {
    marshallOptions: {removeUndefinedValues: true},
  });
}

export function conditionalFailure(error: unknown): boolean {
  return error instanceof Error && error.name === 'ConditionalCheckFailedException';
}
