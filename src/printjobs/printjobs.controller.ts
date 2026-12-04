
import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { JwtAuthGuard } from '../auth/jwt.auth.guard.js';
import { RolesGuard } from '../common/guard/rules.guard.js';
import { Roles } from '../common/decorater/roles.decorater.js';
import { PrintjobService } from './printjobs.service.js';
import { OperatorQueueQueryDto } from './dto/operator-queue-query.dto.js';
import { StartPrintDto } from './dto/start-print.dto.js';
import { CompleteJobDto } from './dto/complete-job.dto.js';

@Controller('operator')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OPERATOR, Role.ADMIN)
export class PrintjobController {
  constructor(private readonly printjobService: PrintjobService) {}

  @Get('orders')
  queue(@Query() query: OperatorQueueQueryDto) {
    return this.printjobService.queue(query.status);
  }

  @Get('orders/:id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.printjobService.detail(id);
  }

  @Post('orders/:id/print/start') // 201: بينشئ سجل محاولة
  startPrint(@Param('id', ParseIntPipe) id: number, @Body() dto: StartPrintDto) {
    return this.printjobService.startPrint(id, dto);
  }

  @Patch('print-jobs/:jobId/complete')
  completeJob(@Param('jobId', ParseIntPipe) jobId: number, @Body() dto: CompleteJobDto) {
    return this.printjobService.completeJob(jobId, dto);
  }

  @Post('orders/:id/ship')
  @HttpCode(200)
  ship(@Param('id', ParseIntPipe) id: number) {
    return this.printjobService.ship(id);
  }

  @Post('orders/:id/deliver')
  @HttpCode(200)
  deliver(@Param('id', ParseIntPipe) id: number) {
    return this.printjobService.deliver(id);
  }
}