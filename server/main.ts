import {createApp} from './bootstrap.js';
import {runtimeDependencies} from './runtime.js';
import {fileURLToPath} from 'node:url';
// Standalone startup for local development and the EC2 systemd service.
const port=Number(process.env.PORT??3001);
const environment={...process.env};
if(environment.NODE_ENV!=='production')environment.APP_ORIGIN??='http://localhost:3000';
const app=await createApp(await runtimeDependencies(environment), {
  publicDirectory: fileURLToPath(new URL('../dist/', import.meta.url)),
  trustProxy: environment.NODE_ENV === 'production' ? ['loopback', '172.31.0.0/16'] : undefined,
});
await app.listen(port,environment.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
