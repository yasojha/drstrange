import 'reflect-metadata';
import {NestFactory} from '@nestjs/core';
import {AppModule, type AppDependencies} from './app.module.js';
import type {Request, Response, NextFunction} from 'express';
import express from 'express';
import {resolve, sep} from 'node:path';

export async function createApp(dependencies: AppDependencies = {}, hosting: {publicDirectory?: string; trustProxy?: string[]} = {}) {
  const app=await NestFactory.create(AppModule.register(dependencies),{logger:false,abortOnError:false});
  if (hosting.trustProxy) {
    app.getHttpAdapter().getInstance().set('trust proxy', hosting.trustProxy);
    app.use((request: Request, _response: Response, next: NextFunction) => {
      // ALB appends the actual client address. Express walks from the trusted peer
      // so a caller cannot rotate rate-limit identities with a forged XFF prefix.
      const address = request.ip;
      if (address) request.headers['x-forwarded-for'] = address;
      else delete request.headers['x-forwarded-for'];
      next();
    });
  }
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
  if (hosting.publicDirectory) {
    const root = resolve(hosting.publicDirectory);
    const serve = express.static(root, {
      dotfiles: 'deny',
      setHeaders(response, filePath) {
        response.setHeader('Cache-Control', filePath.startsWith(root + sep + 'assets' + sep)
          ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
    app.use((request: Request, response: Response, next: NextFunction) => {
      if (request.path === '/api' || request.path.startsWith('/api/')) return next();
      serve(request, response, next);
    });
  }
  app.setGlobalPrefix('api');
  await app.init();
  return app;
}
