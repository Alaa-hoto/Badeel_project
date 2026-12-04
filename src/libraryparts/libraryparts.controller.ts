import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { JwtAuthGuard } from '../auth/jwt.auth.guard.js';
import { RolesGuard } from '../common/guard/rules.guard.js';
import { Roles } from '../common/decorater/roles.decorater.js';
import { LibrarypartsService } from './libraryparts.service.js';
import { LibraryQueryDto, ModelsQueryDto } from './dto/library-query.dto.js';
import { UpdateLibraryPartDto } from './dto/update-library-part.dto.js';

// أي مستخدم مسجّل بيتصفح المكتبة
@Controller('library')
@UseGuards(JwtAuthGuard)
export class LibrarypartsController {
  constructor(private readonly service: LibrarypartsService) {}

  @Get() list(@Query() q: LibraryQueryDto) { return this.service.list(q); }

  // brands و models قبل ':id' حتى ما تنقرأ كـ id
  @Get('brands') brands() { return this.service.brands(); }
  @Get('models') models(@Query() q: ModelsQueryDto) { return this.service.models(q.brand); }

  @Get(':id') one(@Param('id', ParseIntPipe) id: number) { return this.service.findOne(id); }
}

@Controller('admin/library')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminLibraryController {
  constructor(private readonly service: LibrarypartsService) {}

  @Get() list() { return this.service.adminList(); }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateLibraryPartDto) {
    return this.service.adminUpdate(id, dto);
  }
}