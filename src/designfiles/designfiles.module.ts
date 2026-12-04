import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module.js';
import { DesignFilesController } from './designfiles.controller.js';
import { DesignFilesService } from './designfiles.service.js';
import { PaymentsModule } from '../payments/payments.module.js';

@Module({
  imports: [OrdersModule,PaymentsModule], // OrdersModule بتصدّر OrdersService
  controllers: [DesignFilesController],
  providers: [DesignFilesService],
})
export class DesignFilesModule {}