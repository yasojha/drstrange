import {
  BadRequestException, Controller, ForbiddenException, Get, Header, HttpCode, Inject,
  Post, Param, Body, Req, Res, ServiceUnavailableException, UnauthorizedException, HttpException, HttpStatus
} from '@nestjs/common';
import type {Request, Response} from 'express';
import type {AuthGateway, AccountAction} from '../auth/port.js';
import {accountInput, accountActions} from '../auth/input.js';
import type {createProfileService} from '../profiles/service.js';
import {AUTH_GATEWAY, PROFILE_SERVICE, APP_ORIGIN} from './tokens.js';
import {AuthRateLimitError} from '../auth/port.js';

function assertSameOrigin(request: Request, origin: string) {
  if (!origin || request.headers.origin !== origin) throw new ForbiddenException('Origin not permitted.');
}

@Controller('account')
export class AccountController {
  constructor(
    @Inject(AUTH_GATEWAY) private readonly auth: AuthGateway,
    @Inject(PROFILE_SERVICE) private readonly profiles: ReturnType<typeof createProfileService> | null,
    @Inject(APP_ORIGIN) private readonly origin: string,
  ) {}
  @Get('session')
  @Header('Cache-Control', 'private, no-store')
  async session(@Req() request: Request) {
    if (!this.auth.configured || !this.profiles) return {ready:false,user:null};
    const user = await this.auth.session(request.headers);
    return {ready:true,user:user ? {
      name:user.name,email:user.email,
      ...(user.firstName !== undefined ? {firstName:user.firstName,lastName:user.lastName ?? ''} : {}),
    } : null,...(this.auth.methods?{methods:this.auth.methods}:{})};
  }
  @Post(':action')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  async execute(@Param('action') action: AccountAction, @Body() body: unknown, @Req() request: Request, @Res({passthrough:true}) response: Response) {
    if (!accountActions.includes(action)) throw new BadRequestException('Unsupported account operation.');
    if (!this.auth.configured || !this.profiles) throw new ServiceUnavailableException('Account services are not available yet.');
    assertSameOrigin(request, this.origin);
    if (!request.is('application/json')) throw new BadRequestException('Expected JSON input.');
    let input;
    try { input = accountInput(action,body); }
    catch { throw new BadRequestException('Invalid account input.'); }
    try {
      const result = await this.auth.execute(action,input,request.headers);
      if (result.cookies?.length) response.setHeader('Set-Cookie',[...result.cookies]);
      return result.body;
    } catch (error) {
      if (error instanceof AuthRateLimitError) throw new HttpException(error.message, HttpStatus.TOO_MANY_REQUESTS);
      // Provider errors can contain passwords or tokens. Never log or expose them.
      throw new UnauthorizedException('Account request could not be completed.');
    }
  }
}
