import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt.auth.guard.js';
import { MaterialsQueryDto } from './dto/materials-query.dto.js';
import { MaterialsService } from './materials.service.js';

@Controller('materials')
@UseGuards(JwtAuthGuard)
export class MaterialsController {
  constructor(private readonly service: MaterialsService) {}

  @Get()
  findAll(@Query() query: MaterialsQueryDto) {
    return this.service.findAll(query.heatResistant);
  }
}