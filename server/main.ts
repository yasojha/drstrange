import {createApp} from './bootstrap.js';
import {runtimeDependencies} from './runtime.js';
// Local startup only; the Vercel adapter uses the same Nest application factory.
const port=Number(process.env.PORT??3001);
const app=await createApp(await runtimeDependencies({...process.env,APP_ORIGIN:process.env.APP_ORIGIN??'http://localhost:3000'}));
await app.listen(port,'127.0.0.1');
