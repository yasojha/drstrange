import type {IncomingMessage, ServerResponse} from 'node:http';
import {createApp} from '../server/bootstrap.js';
import {runtimeDependencies} from '../server/runtime.js';

// One Nest application handles both profile and account API routes.
let application: ReturnType<typeof createApp> | undefined;
export default async function handler(request:IncomingMessage,response:ServerResponse){
  application??=runtimeDependencies().then(createApp);
  try{
    const app=await application;
    const server=app.getHttpAdapter().getInstance();
    return server(request,response);
  }catch{
    application=undefined;
    response.statusCode=503;
    response.setHeader('Cache-Control','no-store');
    response.end();
  }
}
