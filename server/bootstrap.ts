import 'reflect-metadata';
import {NestFactory} from '@nestjs/core';
import {AppModule, type AppDependencies} from './app.module.js';

export async function createApp(dependencies: AppDependencies = {}) {
  const app=await NestFactory.create(AppModule.register(dependencies),{logger:false,abortOnError:false});
  app.setGlobalPrefix('api');
  await app.init();
  return app;
}
