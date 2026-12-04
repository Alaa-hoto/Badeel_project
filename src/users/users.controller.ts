import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { JwtAuthGuard } from '../auth/jwt.auth.guard.js';
import { RolesGuard } from '../common/guard/rules.guard.js';
import { Roles } from '../common/decorater/roles.decorater.js';
import { UsersService } from './users.service.js';
import { CreateStaffDto, UsersQueryDto } from './dto/create-staff.dto.js';

@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Get() list(@Query() q: UsersQueryDto) { return this.service.list(q.role); }
  @Post() create(@Body() dto: CreateStaffDto) { return this.service.createStaff(dto); }
}
