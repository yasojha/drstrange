import assert from 'node:assert/strict';
import type {AddressInfo} from 'node:net';
import test from 'node:test';
import {createApp} from '../server/bootstrap.ts';

test('deployment health is available when account services are unconfigured', async () => {
  const app = await createApp();
  try {
    await app.listen(0, '127.0.0.1');
    const {port} = app.getHttpServer().address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), {status: 'ok'});
  } finally {
    await app.close();
  }
});
