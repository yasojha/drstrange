import {readFile} from 'node:fs/promises';
import {
  SecretsManagerClient, GetSecretValueCommand, CreateSecretCommand, PutSecretValueCommand,
} from '@aws-sdk/client-secrets-manager';

export type SecretValues = Record<string, string>;
export interface SecretManifest {version: 1; region: string; prefix: string; files: string[]}
export interface SecretStore {
  read(name: string): Promise<string | null>;
  create(name: string, value: string): Promise<void>;
  update(name: string, value: string): Promise<void>;
  close?(): void;
}
export class SecretStoreError extends Error {
  constructor(public readonly code: string, operation: string, name: string) {
    super(`Secrets Manager ${operation} failed for ${name} (${code}).`);
  }
}
type Environment = Readonly<Record<string, string | undefined>>;
const manifestURL = new URL('../../secrets/manifest.json', import.meta.url);

function parseJSON(text: string, source: string): unknown {
  try {return JSON.parse(text);}
  catch {throw new Error('Invalid JSON in ' + source + '.');}
}
export function parseSecretManifest(text: string): SecretManifest {
  const value = parseJSON(text, 'the secrets manifest') as Partial<SecretManifest> | null;
  if (!value || value.version !== 1 || typeof value.region !== 'string' || !/^[a-z]{2}(?:-[a-z]+)+-\d+$/.test(value.region) ||
      typeof value.prefix !== 'string' || !/^[A-Za-z0-9/_+=.@-]+$/.test(value.prefix) || value.prefix.endsWith('/') ||
      !Array.isArray(value.files) || !value.files.length ||
      value.files.some(file => typeof file !== 'string' || !/^[a-z0-9][a-z0-9_-]*\.json$/.test(file)) ||
      new Set(value.files).size !== value.files.length) {
    throw new Error('Invalid secrets manifest. Use a region, namespace prefix and unique JSON filenames.');
  }
  return value as SecretManifest;
}
export async function readSecretManifest(): Promise<SecretManifest> {
  return parseSecretManifest(await readFile(manifestURL, 'utf8'));
}
export function secretName(manifest: SecretManifest, file: string): string {
  return manifest.prefix + '/' + file.slice(0, -5);
}
export function parseSecretValues(text: string, source: string): SecretValues {
  const value = parseJSON(text, source);
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Object.keys(value).length) {
    throw new Error('Expected a nonempty JSON object in ' + source + '.');
  }
  for (const [key, entry] of Object.entries(value)) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(key) || typeof entry !== 'string') {
      throw new Error('Expected environment-variable names and string values in ' + source + '.');
    }
  }
  if (Buffer.byteLength(JSON.stringify(value), 'utf8') > 65536) throw new Error('Secret exceeds the Secrets Manager size limit in ' + source + '.');
  return value as SecretValues;
}
function errorCode(error: unknown): string {
  return error instanceof Error ? error.name : 'UnknownError';
}

export function createAwsSecretStore(region: string): SecretStore {
  const client = new SecretsManagerClient({
    region, maxAttempts: 3, requestHandler: {connectionTimeout: 3000, requestTimeout: 10000},
  });
  return {
    async read(name) {
      try {
        const result = await client.send(new GetSecretValueCommand({SecretId: name}));
        if (typeof result.SecretString !== 'string') throw new Error('SecretStringMissing');
        return result.SecretString;
      } catch (error) {
        if (errorCode(error) === 'ResourceNotFoundException') return null;
        throw new SecretStoreError(errorCode(error), 'read', name);
      }
    },
    async create(name, value) {
      try {
        await client.send(new CreateSecretCommand({Name: name, SecretString: value, Tags: [{Key: 'Application', Value: 'vedim'}]}));
      } catch (error) {throw new SecretStoreError(errorCode(error), 'create', name);}
    },
    async update(name, value) {
      try {await client.send(new PutSecretValueCommand({SecretId: name, SecretString: value}));}
      catch (error) {throw new SecretStoreError(errorCode(error), 'update', name);}
    },
    close() {client.destroy();},
  };
}

/** Secrets override matching environment values, including deliberate empty values. */
export async function loadRuntimeSecrets(
  environment: Environment,
  dependencies?: {manifest: SecretManifest; store: SecretStore},
): Promise<Record<string, string | undefined>> {
  const resolved = {...environment};
  if (environment.APP_SECRETS_ENABLED !== 'true') return resolved;
  const manifest = dependencies?.manifest ?? await readSecretManifest();
  const store = dependencies?.store ?? createAwsSecretStore(manifest.region);
  const seen = new Set<string>();
  try {
    for (const file of manifest.files) {
      const name = secretName(manifest, file);
      const text = await store.read(name);
      if (text === null) throw new Error('Missing runtime secret ' + name + '.');
      const values = parseSecretValues(text, name);
      for (const [key, value] of Object.entries(values)) {
        if (seen.has(key)) throw new Error('Duplicate runtime key ' + key + ' across secret files.');
        seen.add(key);
        resolved[key] = value;
      }
    }
    return resolved;
  } finally {
    if (!dependencies?.store) store.close?.();
  }
}
