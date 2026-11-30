import { Module } from '@nestjs/common';
import { AppService } from './app.service.js';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SeedModule } from './seed/seed.module.js';

@Module({
  imports: [
  ConfigModule.forRoot({ isGlobal: true }),
  ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
  PrismaModule,
  AuthModule,
  SeedModule
  ],
  controllers: [],
  providers: [AppService],
})
export class AppModule {}
