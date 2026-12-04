import {
  BadRequestException, Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query,
  UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { extname } from 'node:path';
import { Role } from '../generated/prisma/enums.js';
import { JwtAuthGuard } from '../auth/jwt.auth.guard.js';
import { RolesGuard } from '../common/guard/rules.guard.js';
import { Roles } from '../common/decorater/roles.decorater.js';
import { CurrentUser } from '../common/decorater/current.decorater.js';
import { DesignFilesService } from './designfiles.service.js';
import { DesignerQueueQueryDto } from './dto/designer-queue-query.dto.js';
import { NeedInfoDto } from './dto/need-info.dto.js';
import { RejectOrderDto } from './dto/reject-order.dto.js';
import { MAX_STL_SIZE } from './rules/designer.constants.js';

const stlInterceptor = FileInterceptor('file', {
  limits: { fileSize: MAX_STL_SIZE, files: 1 },
  fileFilter: (_req, file, cb) =>
    extname(file.originalname).toLowerCase() === '.stl'
      ? cb(null, true)
      : cb(new BadRequestException('Only .stl files are allowed'), false),
});

@Controller('designer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.DESIGNER, Role.ADMIN)
export class DesignFilesController {
  constructor(private readonly designerService: DesignFilesService) {}

  @Get('orders')
  queue(@Query() query: DesignerQueueQueryDto) {
    return this.designerService.queue(query.status);
  }

  @Get('orders/:id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.designerService.detail(id);
  }

  @Post('orders/:id/design')
  @UseInterceptors(stlInterceptor)
  uploadDesign(
    @CurrentUser('id') designerId: number,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.designerService.uploadDesign(designerId, id, file);
  }

  @Patch('orders/:id/need-info')
  needInfo(@Param('id', ParseIntPipe) id: number, @Body() dto: NeedInfoDto) {
    return this.designerService.needInfo(id, dto);
  }

  @Patch('orders/:id/reject')
  reject(@Param('id', ParseIntPipe) id: number, @Body() dto: RejectOrderDto) {
    return this.designerService.reject(id, dto);
  }
  @Patch('orders/:id/warranty/refund')
  refundWarranty(@Param('id', ParseIntPipe) id: number) {
  return this.designerService.refundWarranty(id);
}
}
