import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { MeasureService } from './measure.service.js';
import { PricingService } from './pricing.service.js';
import { PaymentsModule } from '../payments/payments.module.js';

@Module({
  imports: [NotificationsModule,PaymentsModule],
  controllers: [OrdersController],
  providers: [OrdersService,MeasureService,PricingService],
  exports: [OrdersService], // المراحل الجاية (مصمم، موظف) بتستخدم changeStatus
})
export class OrdersModule {}
