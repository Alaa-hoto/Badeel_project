import { Controller, Get, HttpCode, Param, ParseIntPipe, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt.auth.guard.js';
import { CurrentUser } from '../common/decorater/current.decorater.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  list(@CurrentUser('id') userId: number) {
    return this.service.findMine(userId);
  }

  // لازم قبل ':id/read' حتى ما ينقرأ "read-all" كـ id
  @Patch('read-all')
  @HttpCode(204)
  async readAll(@CurrentUser('id') userId: number) {
    await this.service.markAllRead(userId);
  }

  @Patch(':id/read')
  @HttpCode(204)
  async read(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    await this.service.markRead(userId, id);
  }
}
