import {
  BadRequestException, Controller, Delete, ForbiddenException, Get, Header, Inject, NotFoundException,
  Param, Post, Put, Body, Req, ServiceUnavailableException, UnauthorizedException
} from '@nestjs/common';
import type {Request} from 'express';
import type {AuthGateway} from '../auth/port.ts';
import type {createProfileService} from '../profiles/service.ts';
import {InvalidProfileError} from '../profiles/domain.ts';
import {AUTH_GATEWAY, PROFILE_SERVICE, APP_ORIGIN} from './tokens.ts';

@Controller('profiles')
export class ProfilesController {
  constructor(
    @Inject(AUTH_GATEWAY) private readonly auth: AuthGateway,
    @Inject(PROFILE_SERVICE) private readonly profiles: ReturnType<typeof createProfileService> | null,
    @Inject(APP_ORIGIN) private readonly origin: string,
  ) {}
  private async owner(request: Request, mutation = false) {
    if (!this.auth.configured || !this.profiles) throw new ServiceUnavailableException('Profile storage is unavailable.');
    if (mutation && (!this.origin || request.headers.origin !== this.origin)) throw new ForbiddenException('Origin not permitted.');
    const identity = await this.auth.session(request.headers);
    if (!identity?.subject) throw new UnauthorizedException('Sign in to manage profiles.');
    return {id:identity.subject, service:this.profiles};
  }
  private async validated<T>(operation:()=>Promise<T>):Promise<T> {
    try { return await operation(); }
    catch(error){if(error instanceof InvalidProfileError)throw new BadRequestException(error.message);throw error;}
  }
  @Get()
  @Header('Cache-Control','private, no-store')
  async list(@Req() request: Request) {
    const {id,service}=await this.owner(request);return service.list(id);
  }
  @Post()
  @Header('Cache-Control','private, no-store')
  async create(@Req() request: Request,@Body() input:unknown) {
    const {id,service}=await this.owner(request,true);return this.validated(()=>service.create(id,input));
  }
  @Get(':profileId')
  @Header('Cache-Control','private, no-store')
  async find(@Req() request: Request,@Param('profileId') profileId:string) {
    const {id,service}=await this.owner(request);const profile=await this.validated(()=>service.find(id,profileId));
    if(!profile)throw new NotFoundException();return profile;
  }
  @Put(':profileId')
  @Header('Cache-Control','private, no-store')
  async update(@Req() request: Request,@Param('profileId') profileId:string,@Body() input:unknown) {
    const {id,service}=await this.owner(request,true);const profile=await this.validated(()=>service.update(id,profileId,input));
    if(!profile)throw new NotFoundException();return profile;
  }
  @Delete(':profileId')
  @Header('Cache-Control','private, no-store')
  async remove(@Req() request: Request,@Param('profileId') profileId:string) {
    const {id,service}=await this.owner(request,true);const removed=await this.validated(()=>service.remove(id,profileId));
    if(!removed)throw new NotFoundException();return {removed:true};
  }
}
