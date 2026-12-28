import {Module, type DynamicModule} from '@nestjs/common';
import type {AuthGateway} from './auth/port.js';
import {unavailableAuth} from './auth/port.js';
import type {ProfileRepository} from './profiles/repository.js';
import {createProfileService} from './profiles/service.js';
import {AccountController} from './http/account.controller.js';
import {ProfilesController} from './http/profiles.controller.js';
import {HealthController} from './http/health.controller.js';
import {AUTH_GATEWAY, PROFILE_SERVICE, APP_ORIGIN} from './http/tokens.js';
import type {IncomingMessage, ServerResponse} from 'node:http';

export interface AppDependencies {
  auth?: AuthGateway; repository?: ProfileRepository; origin?: string;
  authHandler?: (request: IncomingMessage, response: ServerResponse) => Promise<void>;
}
@Module({})
export class AppModule {
  static register(dependencies: AppDependencies): DynamicModule {
    return {
      module:AppModule,
      controllers:[AccountController,ProfilesController,HealthController],
      providers:[
        {provide:AUTH_GATEWAY,useValue:dependencies.auth??unavailableAuth},
        {provide:PROFILE_SERVICE,useValue:dependencies.repository?createProfileService(dependencies.repository):null},
        {provide:APP_ORIGIN,useValue:dependencies.origin??''},
      ],
    };
  }
}
