import {
  Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus,
  Ip, Param, ParseIntPipe, Post, UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshDto } from './dto/refresh.dto.js';
import { CurrentUser } from '../common/decorater/current.decorater.js';
import { JwtAuthGuard } from './jwt.auth.guard.js';
import { Throttle } from '@nestjs/throttler';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ───── مفتوحة (بدون توكن) ─────

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  login(
    @Body() dto: LoginDto,
    @Ip() ip: string,
    @Headers('user-agent') ua?: string,
  ) {
    return this.authService.login(dto, { ip, ua });
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(
    @Body() dto: RefreshDto,
    @Ip() ip: string,
    @Headers('user-agent') ua?: string,
  ) {
    return this.authService.refresh(dto.refreshToken, { ip, ua });
  }

  // ───── محمية (لازم Access Token) ─────

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser('id') userId: number) {
    return this.authService.getMyProfile(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@CurrentUser('sid') sessionId: number) {
    return this.authService.logout(sessionId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  logoutAll(@CurrentUser('id') userId: number) {
    return this.authService.logoutAll(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  sessions(@CurrentUser('id') userId: number) {
    return this.authService.listSessions(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:id')
  closeSession(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) sessionId: number,
  ) {
    return this.authService.deleteSession(userId, sessionId);
  }
}