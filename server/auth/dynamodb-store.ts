import {createHash, randomUUID} from 'node:crypto';
import {DeleteCommand, GetCommand, PutCommand, TransactWriteCommand, UpdateCommand} from '@aws-sdk/lib-dynamodb';
import type {DynamoDBDocumentClient} from '@aws-sdk/lib-dynamodb';
import {conditionalFailure, type DynamoTables} from '../dynamodb/client.js';
import {AuthRateLimitError} from './port.js';

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: true;
  firstName: string;
  lastName: string;
  displayName: string;
  avatarUrl: string;
}

export interface UserRecord {
  userId: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  emailVerified: true;
  avatarUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface OAuthFlow {
  verifier: string;
  nonce: string;
  returnTo: string;
}

const digest = (value: string) => createHash('sha256').update(value).digest('hex');

/** Expiring session, OAuth and rate-limit items share the identities table using separate key prefixes. */
export function createDynamoAccountStore(db: DynamoDBDocumentClient, tables: DynamoTables, now = () => new Date()) {
  const seconds = () => Math.floor(now().getTime() / 1000);
  async function identity(identityId: string) {
    return (await db.send(new GetCommand({TableName: tables.identities, Key: {identityId}, ConsistentRead: true}))).Item;
  }
  async function findUser(userId: string): Promise<UserRecord | null> {
    const result = await db.send(new GetCommand({TableName: tables.users, Key: {userId}, ConsistentRead: true}));
    return result.Item ? result.Item as UserRecord : null;
  }
  async function existingGoogleUser(identityId: string) {
    const mapping = await identity(identityId);
    if (!mapping) return null;
    const user = await findUser(mapping.userId as string);
    if (!user) throw new Error('Account identity has no user record.');
    return user;
  }
  return {
    findUser,
    async userForGoogle(profile: GoogleIdentity): Promise<UserRecord> {
      if (profile.emailVerified !== true || !profile.sub || profile.sub.length > 255 || !profile.email) {
        throw new Error('Verified Google identity is required.');
      }
      const identityId = 'google:' + profile.sub;
      const existing = await existingGoogleUser(identityId);
      if (existing) return existing;
      const timestamp = now().toISOString();
      const user: UserRecord = {
        userId: randomUUID(), firstName: profile.firstName, lastName: profile.lastName,
        displayName: profile.displayName, email: profile.email, emailVerified: true,
        avatarUrl: profile.avatarUrl, createdAt: timestamp, updatedAt: timestamp,
      };
      try {
        await db.send(new TransactWriteCommand({TransactItems: [
          {Put: {TableName: tables.users, Item: user, ConditionExpression: 'attribute_not_exists(userId)'}},
          {Put: {
            TableName: tables.identities,
            Item: {identityId, userId: user.userId, provider: 'google', providerUserId: profile.sub, recordType: 'identity', createdAt: timestamp},
            ConditionExpression: 'attribute_not_exists(identityId)',
          }},
        ]}));
        return user;
      } catch (error) {
        if (!(error instanceof Error) || error.name !== 'TransactionCanceledException') throw error;
        // Another callback for this Google account may have won the conditional transaction.
        for (let attempt = 0; attempt < 4; attempt++) {
          const winner = await existingGoogleUser(identityId);
          if (winner) return winner;
          await new Promise(resolve => setTimeout(resolve, 25 * (attempt + 1)));
        }
        throw error;
      }
    },
    async createSession(userId: string, token: string, lifetime: number) {
      await db.send(new PutCommand({
        TableName: tables.identities,
        Item: {identityId: 'session:' + digest(token), recordType: 'session', userId, createdAt: now().toISOString(), expiresAtEpoch: seconds() + lifetime},
        ConditionExpression: 'attribute_not_exists(identityId)',
      }));
    },
    async sessionUser(token: string) {
      const session = await identity('session:' + digest(token));
      if (!session || session.recordType !== 'session' || typeof session.expiresAtEpoch !== 'number' ||
          !Number.isFinite(session.expiresAtEpoch) || session.expiresAtEpoch <= seconds()) return null;
      return findUser(session.userId as string);
    },
    async revokeSession(token: string) {
      await db.send(new DeleteCommand({TableName: tables.identities, Key: {identityId: 'session:' + digest(token)}}));
    },
    async saveOAuthFlow(state: string, browserToken: string, flow: OAuthFlow) {
      await db.send(new PutCommand({
        TableName: tables.identities,
        Item: {identityId: 'oauth:' + digest(state), recordType: 'oauth', browserHash: digest(browserToken), ...flow, expiresAtEpoch: seconds() + 600},
        ConditionExpression: 'attribute_not_exists(identityId)',
      }));
    },
    async consumeOAuthFlow(state: string, browserToken: string): Promise<OAuthFlow | null> {
      try {
        const result = await db.send(new DeleteCommand({
          TableName: tables.identities, Key: {identityId: 'oauth:' + digest(state)}, ReturnValues: 'ALL_OLD',
          ConditionExpression: 'browserHash = :browser AND expiresAtEpoch > :now',
          ExpressionAttributeValues: {':browser': digest(browserToken), ':now': seconds()},
        }));
        const item = result.Attributes;
        return item ? {verifier: item.verifier as string, nonce: item.nonce as string, returnTo: item.returnTo as string} : null;
      } catch (error) {
        if (conditionalFailure(error)) return null;
        throw error;
      }
    },
    async limitRequest(action: string, address: string, limit: number) {
      const window = Math.floor(seconds() / 60);
      const result = await db.send(new UpdateCommand({
        TableName: tables.identities, Key: {identityId: `rate:${action}:${digest(address)}:${window}`},
        UpdateExpression: 'SET recordType = :type, expiresAtEpoch = :expiry ADD attempts :one',
        ExpressionAttributeValues: {':type': 'rate', ':expiry': (window + 2) * 60, ':one': 1}, ReturnValues: 'ALL_NEW',
      }));
      if (Number(result.Attributes?.attempts) > limit) throw new AuthRateLimitError();
    },
  };
}

export type DynamoAccountStore = ReturnType<typeof createDynamoAccountStore>;
