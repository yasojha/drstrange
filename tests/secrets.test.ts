import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {
  loadRuntimeSecrets, parseSecretManifest, parseSecretValues, secretName, SecretStoreError,
  type SecretManifest, type SecretStore,
} from '../server/config/secrets.ts';
import {initializeSecretFiles, readSecretFiles, syncSecretFiles} from '../scripts/secrets/files.ts';

const manifest: SecretManifest = {version: 1, region: 'ap-southeast-2', prefix: 'vedim/prod', files: ['runtime.json']};
function fakeStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const writes: {name: string; operation: string}[] = [];
  const store: SecretStore = {
    async read(name) {return data.get(name) ?? null;},
    async create(name, value) {data.set(name, value); writes.push({name, operation: 'create'});},
    async update(name, value) {data.set(name, value); writes.push({name, operation: 'update'});},
  };
  return {store, data, writes};
}

test('JSON filenames map to namespaced Secrets Manager entries and reject path traversal', () => {
  assert.deepEqual(parseSecretManifest(JSON.stringify(manifest)), manifest);
  assert.equal(secretName(manifest, 'runtime.json'), 'vedim/prod/runtime');
  for (const files of [['../runtime.json'], ['/tmp/runtime.json'], ['runtime.json', 'runtime.json'], []]) {
    assert.throws(() => parseSecretManifest(JSON.stringify({...manifest, files})));
  }
  assert.throws(() => parseSecretManifest(JSON.stringify({...manifest, prefix: 'vedim/*'})));
});

test('secret JSON accepts string pairs and intentional blanks without disclosing malformed values', () => {
  assert.deepEqual(parseSecretValues('{"GCP_CLIENT_SECRET":"","APP_ORIGIN":"https://example.test"}', 'runtime.json'), {
    GCP_CLIENT_SECRET: '', APP_ORIGIN: 'https://example.test',
  });
  const sensitive = 'synthetic-private-value-must-not-be-logged';
  for (const raw of [sensitive, '["' + sensitive + '"]', '{"KEY":123}', '{"KEY":{"NESTED":"' + sensitive + '"}}', '{"bad.key":"' + sensitive + '"}', '{}']) {
    assert.throws(() => parseSecretValues(raw, 'runtime.json'), error => error instanceof Error && !error.message.includes(sensitive));
  }
  assert.throws(() => parseSecretValues(JSON.stringify({KEY: 'a'.repeat(65536)}), 'runtime.json'));
});

test('local initialization preserves edits and validates every file before upload', async () => {
  const root = await mkdtemp(join(tmpdir(), 'vedim-secrets-'));
  try {
    const examples = join(root, 'examples'), local = join(root, 'local');
    await mkdir(examples);
    await writeFile(join(examples, 'runtime.json'), '{"GCP_CLIENT_SECRET":""}');
    assert.deepEqual(await initializeSecretFiles(manifest, examples, local), ['runtime.json']);
    await writeFile(join(local, 'runtime.json'), '{"GCP_CLIENT_SECRET":"synthetic-private-value"}');
    assert.deepEqual(await initializeSecretFiles(manifest, examples, local), []);
    assert.equal(JSON.parse(await readFile(join(local, 'runtime.json'), 'utf8')).GCP_CLIENT_SECRET, 'synthetic-private-value');
    const files = await readSecretFiles(manifest, local);
    assert.equal(files[0].name, 'vedim/prod/runtime');
    await writeFile(join(local, 'email.json'), '{"MAIL_API_KEY":123}');
    await assert.rejects(readSecretFiles({...manifest, files: ['runtime.json', 'email.json']}, local));
    await writeFile(join(local, 'email.json'), '{"GCP_CLIENT_SECRET":"duplicate"}');
    await assert.rejects(readSecretFiles({...manifest, files: ['runtime.json', 'email.json']}, local), /Duplicate runtime key/);
  } finally {await rm(root, {recursive: true, force: true});}
});

test('uploads create, update and skip unchanged values without returning sensitive payloads', async () => {
  const {store, data, writes} = fakeStore();
  const secret = 'synthetic-value-never-returned';
  const files = [{file: 'runtime.json', name: 'vedim/prod/runtime', values: {GCP_CLIENT_SECRET: secret, APP_ORIGIN: ''}}];
  const first = await syncSecretFiles(files, store);
  assert.equal(first[0].action, 'created');
  assert.deepEqual(first[0].emptyKeys, ['APP_ORIGIN']);
  assert.ok(!JSON.stringify(first).includes(secret));
  assert.equal(JSON.parse(data.get('vedim/prod/runtime')!).GCP_CLIENT_SECRET, secret);
  assert.equal((await syncSecretFiles([{...files[0], values: {APP_ORIGIN: '', GCP_CLIENT_SECRET: secret}}], store))[0].action, 'unchanged');
  assert.equal(writes.length, 1);
  assert.equal((await syncSecretFiles([{...files[0], values: {...files[0].values, APP_ORIGIN: 'https://example.test'}}], store))[0].action, 'updated');
  assert.equal(writes.length, 2);
});

test('dry runs make no writes and create races recover with a value update', async () => {
  const {store, writes} = fakeStore();
  const file = {file: 'runtime.json', name: 'vedim/prod/runtime', values: {KEY: 'synthetic'}};
  assert.equal((await syncSecretFiles([file], store, true))[0].action, 'would-create');
  assert.equal(writes.length, 0);
  store.create = async () => {throw new SecretStoreError('ResourceExistsException', 'create', file.name);};
  assert.equal((await syncSecretFiles([file], store))[0].action, 'updated');
  assert.equal(writes.length, 1);
});

test('valid local JSON replaces malformed cloud content without exposing it', async () => {
  const secret = 'synthetic-invalid-cloud-value';
  const {store, data} = fakeStore({'vedim/prod/runtime': secret});
  const result = await syncSecretFiles([{file: 'runtime.json', name: 'vedim/prod/runtime', values: {KEY: 'synthetic-fixed-value'}}], store);
  assert.equal(result[0].action, 'updated');
  assert.ok(!JSON.stringify(result).includes(secret));
  assert.equal(JSON.parse(data.get('vedim/prod/runtime')!).KEY, 'synthetic-fixed-value');
});

test('runtime reads declared secrets once, preserves public settings and supports clearing values', async () => {
  const {store} = fakeStore({'vedim/prod/runtime': '{"GCP_CLIENT_SECRET":"synthetic-cloud-secret","APP_ORIGIN":""}'});
  const original = {APP_SECRETS_ENABLED: 'true', AWS_REGION: 'ap-southeast-2', GCP_CLIENT_SECRET: 'old-value', APP_ORIGIN: 'https://old.test'};
  let reads = 0;
  const read = store.read;
  store.read = async name => {reads++; return read(name);};
  const resolved = await loadRuntimeSecrets(original, {manifest, store});
  assert.equal(resolved.GCP_CLIENT_SECRET, 'synthetic-cloud-secret');
  assert.equal(resolved.APP_ORIGIN, '');
  assert.equal(resolved.AWS_REGION, original.AWS_REGION);
  assert.equal(original.GCP_CLIENT_SECRET, 'old-value');
  assert.equal(reads, 1);
  assert.deepEqual(await loadRuntimeSecrets({...original, APP_SECRETS_ENABLED: 'false'}, {manifest, store}), {...original, APP_SECRETS_ENABLED: 'false'});
  assert.equal(reads, 1);
});

test('enabled runtime refuses missing, malformed and overlapping secret groups', async () => {
  const environment = {APP_SECRETS_ENABLED: 'true'};
  await assert.rejects(loadRuntimeSecrets(environment, {manifest, store: fakeStore().store}), /Missing runtime secret/);
  await assert.rejects(loadRuntimeSecrets(environment, {manifest, store: fakeStore({'vedim/prod/runtime': '{"KEY":false}'}).store}));
  await assert.rejects(loadRuntimeSecrets(environment, {
    manifest: {...manifest, files: ['runtime.json', 'email.json']},
    store: fakeStore({'vedim/prod/runtime': '{"KEY":"a"}', 'vedim/prod/email': '{"KEY":"b"}'}).store,
  }), /Duplicate runtime key/);
});
