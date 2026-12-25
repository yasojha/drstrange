import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient} from '@aws-sdk/lib-dynamodb';
import {awsCredentialsProvider} from '@vercel/oidc-aws-credentials-provider';
import {createDynamoProfileRepository} from './dynamodb-repository.js';

export interface DynamoProfileConfiguration {
  table: string;
  region: string;
  roleArn: string;
}

/** Runtime composition only: no IAM user credentials and no implicit resource creation. */
export function createVercelDynamoProfileRepository(config: DynamoProfileConfiguration) {
  const client = new DynamoDBClient({
    region: config.region,
    credentials: awsCredentialsProvider({roleArn:config.roleArn}),
    maxAttempts:2,
  });
  const document = DynamoDBDocumentClient.from(client);
  return createDynamoProfileRepository(document,config.table);
}
