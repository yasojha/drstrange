import {Module, type DynamicModule} from '@nestjs/common';
import type {AuthGateway} from './auth/port.ts';
import {unavailableAuth} from './auth/port.ts';
import type {ProfileRepository} from './profiles/repository.ts';
import {createProfileService} from './profiles/service.ts';
import {AccountController} from './http/account.controller.ts';
import {ProfilesController} from './http/profiles.controller.ts';
import {AUTH_GATEWAY, PROFILE_SERVICE, APP_ORIGIN} from './http/tokens.ts';

export interface AppDependencies { auth?: AuthGateway; repository?: ProfileRepository; origin?: string }
@Module({})
export class AppModule {
  static register(dependencies: AppDependencies): DynamicModule {
    return {
      module:AppModule,
      controllers:[AccountController,ProfilesController],
      providers:[
        {provide:AUTH_GATEWAY,useValue:dependencies.auth??unavailableAuth},
        {provide:PROFILE_SERVICE,useValue:dependencies.repository?createProfileService(dependencies.repository):null},
        {provide:APP_ORIGIN,useValue:dependencies.origin??''},
      ],
    };
  }
}
