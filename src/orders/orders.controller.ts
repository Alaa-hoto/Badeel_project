import { BadRequestException, Body, Controller, Get,Patch, Param, ParseIntPipe, Post, UploadedFiles, UseGuards, UseInterceptors, HttpCode } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { JwtAuthGuard } from '../auth/jwt.auth.guard.js';
import { RolesGuard } from '../common/guard/rules.guard.js';
import { IsEnum } from 'class-validator';
import { OrderStatus} from '../generated/prisma/enums.js';
import { Roles } from '../common/decorater/roles.decorater.js';
import { CurrentUser } from '../common/decorater/current.decorater.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrdersService } from './orders.service.js';
import { FilesInterceptor } from '@nestjs/platform-express';
import { UploadImagesDto } from './dto/upload-images.dto.js';
import { ALLOWED_MIME, MAX_IMAGE_SIZE, MAX_IMAGES } from './images/images.constants.js';
import { MEASURE_GUIDE } from './rules/measure-guide.constants.ts.js';
import { UpdateMeasurementsDto } from './dto/update-measurements.dto.js';
import { SetMaterialDto } from './dto/set-material.dto.js';
import { CheckoutDto } from './dto/checkout.dto.js';
import { ReviewOrderDto } from './dto/review-order.dto.js';

const imagesInterceptor = FilesInterceptor('images', MAX_IMAGES, {
  limits: { fileSize: MAX_IMAGE_SIZE, files: MAX_IMAGES },
  fileFilter: (_req, file, cb) =>
    ALLOWED_MIME.includes(file.mimetype)
      ? cb(null, true)
      : cb(new BadRequestException('Only JPEG, PNG or WEBP images are allowed'), false),
});

class SetStatusDto {
  @IsEnum(OrderStatus)
  status: OrderStatus;
}

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard) 
@Roles(Role.CUSTOMER)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  create(@CurrentUser('id') userId: number, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(userId, dto);
  }

  @Post(':id/images')
  @UseInterceptors(imagesInterceptor)
  uploadImages(
  @CurrentUser('id') userId: number,
  @Param('id', ParseIntPipe) id: number,
  @UploadedFiles() files: Express.Multer.File[],
  @Body() dto: UploadImagesDto,
) {
  return this.ordersService.addImages(userId, id, files, dto.angles);
}
  //MEASURE 
  @Post(':id/measure')
  @HttpCode(200) // ما بينشئ مورد جديد، فمش 201
  measure(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
  return this.ordersService.measure(userId, id);
}
  @Post(':id/quote')
  @HttpCode(200) // ما بينشئ مورد جديد
  quote(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
  return this.ordersService.quote(userId, id);
}
@Post(':id/checkout')   // 201 افتراضياً لأنو بينشئ سجل دفع
checkout(
  @CurrentUser('id') userId: number,
  @Param('id', ParseIntPipe) id: number,
  @Body() dto: CheckoutDto,
) {
  return this.ordersService.checkout(userId, id, dto);
}
@Post(':id/review')
@HttpCode(200) // ما بينشئ مورد جديد
review(
  @CurrentUser('id') userId: number,
  @Param('id', ParseIntPipe) id: number,
  @Body() dto: ReviewOrderDto,
) {
  return this.ordersService.review(userId, id, dto);
}
  @Get()
  findMine(@CurrentUser('id') userId: number) {
    return this.ordersService.findMine(userId);
  }
  @Get('measure-guide')
   measureGuide() {
   return MEASURE_GUIDE;
}
  @Get(':id')
  findOne(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.ordersService.findOne(userId, id);
  }
  
  @Patch(':id/status')
  @Roles(Role.ADMIN)
  setStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: SetStatusDto) {
    return this.ordersService.changeStatus(id, dto.status);
  }
   
  //MEASURE
  @Patch(':id/measurements')
  updateMeasurements(
  @CurrentUser('id') userId: number,
  @Param('id', ParseIntPipe) id: number,
  @Body() dto: UpdateMeasurementsDto,
) {
  return this.ordersService.updateMeasurements(userId, id, dto);
}
@Patch(':id/material')
setMaterial(
  @CurrentUser('id') userId: number,
  @Param('id', ParseIntPipe) id: number,
  @Body() dto: SetMaterialDto,
) {
  return this.ordersService.setMaterial(userId, id, dto);
}


}