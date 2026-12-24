import {createApp} from './bootstrap.js';
// Local startup only; the Vercel adapter uses the same Nest application factory.
// Production composition must inject verified auth and persistence adapters.
const port=Number(process.env.PORT??3001);
const app=await createApp({origin:process.env.APP_ORIGIN??'http://localhost:3000'});
await app.listen(port,'127.0.0.1');
