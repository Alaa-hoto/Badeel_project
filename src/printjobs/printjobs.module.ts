import { Module } from '@nestjs/common';
import { PrintjobService } from './printjobs.service.js';
import { PrintjobController } from './printjobs.controller.js';
import { OrdersModule } from '../orders/orders.module.js';

@Module({
  imports: [OrdersModule], 
  controllers: [PrintjobController],
  providers: [PrintjobService],
})
export class PrintjobsModule {}
