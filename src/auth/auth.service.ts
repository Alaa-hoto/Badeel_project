import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

type Meta = { ip?: string; ua?: string };

const ACCESS_TTL = '15m';
const REFRESH_TTL = '7d';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000; // لازم يطابق REFRESH_TTL

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');


@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerdto:RegisterDto) {
    const { password, ...userData } = registerdto;

    const exists = await this.prisma.user.findUnique({ where: {email : userData.email } });
    if (exists) throw new ConflictException('Email is already taken');

    const passwordHash = await bcrypt.hash(password, 10);

    try {
      return await this.prisma.user.create({
        data: {...userData, passwordHash }, 
        omit: { passwordHash: true },
      });
    } 
    catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException('Email is already taken');
      throw e;
    }
  }

  async login(logindto:LoginDto, meta: Meta) {
    const user = await this.prisma.user.findUnique({ where: { email: logindto.email } });

    const isPasswordCorrect = user && (await bcrypt.compare(logindto.password, user.passwordHash));
    if (!user || !isPasswordCorrect) throw new UnauthorizedException('Email or password incorrect');

    const tokens = await this.issueTokens(user.id, meta);
    const { passwordHash, ...safeUser } = user;
    return { ...tokens, user: safeUser };
  }

  async getMyProfile(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id }, omit: { passwordHash: true } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async issueTokens(userId: number, meta: Meta) {
    // placeholder عشوائي (64 حرف) لأن refreshHash فريد، وأكتر من '' بنفس الوقت بيكسر الـ unique
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshHash: randomBytes(32).toString('hex'),
        ip: meta.ip,
        userAgent: meta.ua,
        expiresAt: new Date(Date.now() + SESSION_MS),
      },
    });

    const payload = { sub: userId, sid: session.id };

    const accessToken = await this.jwtService.signAsync(
    payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: ACCESS_TTL,
    });
    const refreshToken = await this.jwtService.signAsync(
    payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: REFRESH_TTL,
    });

    await this.prisma.session.update({
      where: { id: session.id },
      data: { refreshHash: hashToken(refreshToken) },
    });

    return { accessToken, refreshToken };
  }

  async refresh(refreshToken: string, meta: Meta) {
    let payload: { sub: number; sid: number };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, { secret: process.env.JWT_REFRESH_SECRET });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.session.findUnique({ where: { id: payload.sid } });
    if (!session || session.userId !== payload.sub || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }

   
    if (session.refreshHash !== hashToken(refreshToken)) {
      await this.prisma.session.deleteMany({ where: { id: session.id } });
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Rotation: count = 0 يعني طلب موازي سبقنا واستخدم نفس التوكن
    const { count } = await this.prisma.session.deleteMany({ where: { id: session.id } });
    if (!count) throw new UnauthorizedException('Invalid refresh token');

    return this.issueTokens(session.userId, meta);
  }

  async logout(sessionId: number) {
    await this.prisma.session.deleteMany({ where: { id: sessionId } });
    return { message: 'Logged out' };
  }

  async logoutAll(userId: number) {
    await this.prisma.session.deleteMany({ where: { userId } });
    return { message: 'Logged out from all devices' };
  }

  // الأجهزة المتصلة
  listSessions(userId: number) {
    return this.prisma.session.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      select: { id: true, userAgent: true, ip: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteSession(userId: number, sessionId: number) {
    // شرط userId يمنع مستخدم من قفل جلسات غيره
    const { count } = await this.prisma.session.deleteMany({ where: { id: sessionId, userId } });
    if (!count) throw new NotFoundException('Session not found');
    return { message: 'Session closed' };
  }
}