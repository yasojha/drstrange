import {BadRequestException,Body,Controller,ForbiddenException,Get,Header,Inject,NotFoundException,Param,Put,Req,ServiceUnavailableException,UnauthorizedException} from '@nestjs/common';
import type {Request} from 'express';
import type {AuthGateway} from '../auth/port.js';
import {validSlug,validatePublicProfile,eligiblePublicProfiles} from '../explore/domain.js';
import type {PublicProfileRepository} from '../explore/repository.js';
import {AUTH_GATEWAY,APP_ORIGIN,EXPLORE_REPOSITORY,EXPLORE_ADMINS} from './tokens.js';
@Controller('explore')
export class ExploreController{
 constructor(@Inject(AUTH_GATEWAY) private auth:AuthGateway,@Inject(APP_ORIGIN) private origin:string,@Inject(EXPLORE_REPOSITORY) private repository:PublicProfileRepository|null,@Inject(EXPLORE_ADMINS) private admins:ReadonlySet<string>){}
 private async identity(req:Request,write=false){
  if(!this.auth.configured||!this.repository)throw new ServiceUnavailableException('Explore Profiles unavailable.');
  const user=await this.auth.session(req.headers);if(!user?.subject)throw new UnauthorizedException('Sign in to explore profiles.');
  if(write&&(!this.origin||req.headers.origin!==this.origin))throw new ForbiddenException('Origin not permitted.');
  return {user,repo:this.repository};
 }
 @Get() @Header('Cache-Control','private, no-store')
 async list(@Req() req:Request){const {user,repo}=await this.identity(req);const [profiles,favourites]=await Promise.all([repo.list(),repo.favourites(user.subject)]);const eligible=eligiblePublicProfiles(profiles);return {profiles:eligible,favourites:favourites.filter(id=>eligible.some(p=>p.id===id)),canPublish:this.admins.has(user.subject)};}
 @Get(':id') @Header('Cache-Control','private, no-store')
 async read(@Req() req:Request,@Param('id') id:string){
  const {repo}=await this.identity(req);const profile=eligiblePublicProfiles(await repo.list()).find(p=>p.id===id);
  if(!profile)throw new NotFoundException();return profile;
 }
 @Put('favourites/:id') @Header('Cache-Control','private, no-store')
 async favourite(@Req() req:Request,@Param('id') id:string,@Body() input:{enabled?:unknown}){
  const {user,repo}=await this.identity(req,true);
  try{validSlug(id);}catch{throw new BadRequestException();}
  if(typeof input?.enabled!=='boolean')throw new BadRequestException();
  if(!eligiblePublicProfiles(await repo.list()).some(p=>p.id===id))throw new NotFoundException();
  await repo.favourite(user.subject,id,input.enabled);return {enabled:input.enabled};
 }
 @Put('publish/:id') @Header('Cache-Control','private, no-store')
 async publish(@Req() req:Request,@Param('id') id:string,@Body() input:unknown){
  const {user,repo}=await this.identity(req,true);
  if(!this.admins.has(user.subject))throw new ForbiddenException();
  let profile;try{profile=validatePublicProfile(input);if(profile.id!==id)throw Error();}catch{throw new BadRequestException('A sourced birth time (AA, A or B, or explicitly disputed DD) and matching ID are required.');}
  await repo.publish(profile);return profile;
 }
}
