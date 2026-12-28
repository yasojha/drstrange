import {createApp} from './bootstrap.js';
import {runtimeDependencies} from './runtime.js';
// Standalone startup for local development and the EC2 systemd service.
const port=Number(process.env.PORT??3001);
const environment={...process.env};
if(environment.NODE_ENV!=='production')environment.APP_ORIGIN??='http://localhost:3000';
const app=await createApp(await runtimeDependencies(environment));
await app.listen(port,'127.0.0.1');
