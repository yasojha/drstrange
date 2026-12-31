import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {AddressInfo} from 'node:net';
import {createApp} from '../server/bootstrap.ts';

test('direct ALB hosting serves frontend, isolates API paths and rejects spoofed client IP prefixes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'vedim-hosting-'));
  await mkdir(join(root, 'assets'));
  await mkdir(join(root, 'api'));
  await writeFile(join(root, 'index.html'), '<html>Vedim</html>');
  await writeFile(join(root, 'signin.html'), '<html>Sign in</html>');
  await writeFile(join(root, 'assets', 'app.js'), '/* bundled */');
  await writeFile(join(root, '.private'), 'hidden');
  await writeFile(join(root, 'api', 'missing'), 'must not be served');
  const app = await createApp({authHandler: async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({address: request.headers['x-forwarded-for']}));
  }}, {publicDirectory: root, trustProxy: ['loopback', '172.31.0.0/16']});
  try {
    await app.listen(0, '127.0.0.1');
    const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    const home = await fetch(base + '/');
    assert.equal(await home.text(), '<html>Vedim</html>');
    assert.equal(home.headers.get('cache-control'), 'no-cache');
    assert.equal((await fetch(base + '/signin.html')).status, 200);
    const asset = await fetch(base + '/assets/app.js');
    assert.equal(asset.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    assert.equal((await fetch(base + '/.private')).status, 404);
    assert.equal((await fetch(base + '/api/missing')).status, 404);
    assert.deepEqual(await (await fetch(base + '/api/health')).json(), {status: 'ok'});
    const callback = await fetch(base + '/api/auth/callback/google', {headers: {'X-Forwarded-For': '198.51.100.99, 203.0.113.42'}});
    assert.deepEqual(await callback.json(), {address: '203.0.113.42'});
  } finally {
    await app.close();
    await rm(root, {recursive: true, force: true});
  }
});
