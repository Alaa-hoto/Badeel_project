import { Module } from '@nestjs/common';
import { AppService } from './app.service.js';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SeedModule } from './seed/seed.module.js';
import { UsersModule } from './users/users.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { DesignFilesModule } from './designfiles/designfiles.module.js';
import { LibrarypartsModule } from './libraryparts/libraryparts.module.js';
import { PrintjobsModule } from './printjobs/printjobs.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { MaterialsModule } from './materials/materials.module.js';

@Module({
  imports: [
  ConfigModule.forRoot({ isGlobal: true }),
  ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
  PrismaModule,
  AuthModule,
  SeedModule,
  UsersModule,
  PaymentsModule,
  DesignFilesModule,
  LibrarypartsModule,
  PrintjobsModule,
  NotificationsModule,
  OrdersModule,
  MaterialsModule,
  ],
  controllers: [],
  providers: [AppService],
})
export class AppModule {}
