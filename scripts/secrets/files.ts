import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseSecretValues, secretName, SecretStoreError, type SecretManifest, type SecretStore, type SecretValues} from '../../server/config/secrets.js';

export interface SecretFile {file: string; name: string; values: SecretValues}
export type SyncResult = {file: string; name: string; action: 'created' | 'updated' | 'unchanged' | 'would-create' | 'would-update'; keys: string[]; emptyKeys: string[]};

export async function initializeSecretFiles(manifest: SecretManifest, examples: string, directory: string): Promise<string[]> {
  await mkdir(directory, {recursive: true, mode: 0o700});
  const created: string[] = [];
  for (const file of manifest.files) {
    const example = await readFile(join(examples, file), 'utf8');
    parseSecretValues(example, file);
    try {
      await writeFile(join(directory, file), example, {flag: 'wx', mode: 0o600});
      created.push(file);
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'EEXIST') throw error;
    }
  }
  return created;
}

export async function readSecretFiles(manifest: SecretManifest, directory: string): Promise<SecretFile[]> {
  const files: SecretFile[] = [];
  const seen = new Set<string>();
  // Validate every file before writing anything to AWS.
  for (const file of manifest.files) {
    const values = parseSecretValues(await readFile(join(directory, file), 'utf8'), file);
    for (const key of Object.keys(values)) {
      if (seen.has(key)) throw new Error('Duplicate runtime key ' + key + ' across secret files.');
      seen.add(key);
    }
    files.push({file, name: secretName(manifest, file), values});
  }
  return files;
}

function canonical(values: SecretValues): string {
  return JSON.stringify(Object.fromEntries(Object.entries(values).sort(([a], [b]) => a.localeCompare(b))));
}

export async function syncSecretFiles(files: SecretFile[], store: SecretStore, dryRun = false): Promise<SyncResult[]> {
  const results: SyncResult[] = [];
  for (const file of files) {
    const current = await store.read(file.name);
    const payload = canonical(file.values);
    let unchanged = false;
    if (current !== null) {
      try {unchanged = canonical(parseSecretValues(current, file.name)) === payload;}
      catch { /* A valid local file can replace an incorrectly formatted cloud value. */ }
    }
    let action: SyncResult['action'] = unchanged ? 'unchanged' : current === null ? 'would-create' : 'would-update';
    if (!unchanged && !dryRun) {
      if (current === null) {
        try {await store.create(file.name, payload); action = 'created';}
        catch (error) {
          if (!(error instanceof SecretStoreError) || error.code !== 'ResourceExistsException') throw error;
          // Another upload may have created the entry after our read.
          await store.update(file.name, payload);
          action = 'updated';
        }
      } else {
        await store.update(file.name, payload);
        action = 'updated';
      }
    }
    results.push({file: file.file, name: file.name, action, keys: Object.keys(file.values), emptyKeys: Object.keys(file.values).filter(key => !file.values[key])});
  }
  return results;
}
