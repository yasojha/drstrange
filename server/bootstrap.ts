import 'reflect-metadata';
import {NestFactory} from '@nestjs/core';
import {AppModule, type AppDependencies} from './app.module.js';
import type {Request, Response, NextFunction} from 'express';

export async function createApp(dependencies: AppDependencies = {}) {
  const app=await NestFactory.create(AppModule.register(dependencies),{logger:false,abortOnError:false});
  // OAuth callback needs the original URL and request stream before Nest's body parser.
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (!request.path.startsWith('/api/auth/')) return next();
    response.setHeader('Cache-Control', 'private, no-store');
    if (!dependencies.authHandler) return response.status(503).json({message: 'Account services are not available yet.'});
    void dependencies.authHandler(request, response).catch(() => {
      if (!response.headersSent) response.status(503).json({message: 'Account request could not be completed.'});
      else response.end();
    });
  });
  app.setGlobalPrefix('api');
  await app.init();
  return app;
}
