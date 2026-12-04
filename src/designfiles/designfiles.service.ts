import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OrderStatus, WarrantyStatus } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { NeedInfoDto } from './dto/need-info.dto.js';
import { RejectOrderDto } from './dto/reject-order.dto.js';
import { isValidStl } from './rules/stl.util.js';
import { PaymentsService } from '../payments/payments.service.js';

const designFileSelect = {
  id: true, version: true, fileUrl: true, isApproved: true, createdAt: true,
  designer: { select: { name: true } },
} satisfies Prisma.DesignFileSelect;

// بيانات الطلب اللي بيحتاجها المصمم (بدون إيميل الزبون ولا بيانات الدفع)
const designerOrderSelect = {
  id: true, orderType: true, orderStatus: true,
  device: true, brand: true, model: true, partName: true, notes: true, quantity: true,
  images: true, lengthMm: true, widthMm: true, heightMm: true, aiConfidence: true,
  reviewComment: true, warrantyStatus: true, // بحالة WARRANTY: ليش ما ركّبت القطعة
  createdAt: true, updatedAt: true,
  material: { select: { id: true, name: true, color: true } },
  user: { select: { name: true } },
  designFiles: { orderBy: { version: 'desc' }, take: 1, select: designFileSelect },
} satisfies Prisma.OrderSelect;

@Injectable()
export class DesignFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly payments:PaymentsService
  ) {}

  // الأقدم أول: updatedAt = لحظة دخول الطلب لهالحالة تقريباً
  queue(status: OrderStatus = OrderStatus.IN_REVIEW) {
    return this.prisma.order.findMany({
      where: { orderStatus: status },
      orderBy: { updatedAt: 'asc' },
      select: designerOrderSelect,
    });
  }

  async detail(id: number) {
    const order = await this.prisma.order.findFirst({
      // مسودات الزبائن (DRAFT, QUOTED) مش للمصمم
      where: { id, orderStatus: { notIn: [OrderStatus.DRAFT, OrderStatus.QUOTED] } },
      select: { ...designerOrderSelect, designFiles: { orderBy: { version: 'desc' }, select: designFileSelect } },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async needInfo(orderId: number, dto: NeedInfoDto) {
    // الانتقال IN_REVIEW -> NEEDS_INFO بيتحقق منو changeStatus، ورسالة المصمم هي نص الإشعار
    const order = await this.orders.changeStatus(orderId, OrderStatus.NEEDS_INFO, dto.message);
    return { id: order.id, orderStatus: order.orderStatus };
  }

  async uploadDesign(designerId: number, orderId: number, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('STL file is required (field name: file)');
    if (!isValidStl(file.buffer)) throw new BadRequestException('File is not a valid STL');

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { orderStatus: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.orderStatus !== OrderStatus.IN_REVIEW && order.orderStatus !== OrderStatus.WARRANTY) {
      throw new ConflictException(`Cannot upload a design while order is ${order.orderStatus}`);
    }

    // نكتب الملف بعد ما تنجح كل الفحوصات
    const dir = join(process.cwd(), 'uploads', 'designs', String(orderId));
    await mkdir(dir, { recursive: true });
    const name = `${randomUUID()}.stl`;
    const path = join(dir, name);
    await writeFile(path, file.buffer);

    const message = order.orderStatus === OrderStatus.WARRANTY
      ? 'عدّلنا التصميم وسنعيد طباعة قطعتك مجاناً'
      : undefined; // الرسالة الافتراضية: تمت الموافقة على تصميم قطعتك

    try {
      return await this.prisma.$transaction(async (tx) => {
        // أول شي نقفل الحالة: لو مصمم ثاني سبقنا، هون بنفشل قبل ما نكتب أي صف
        await this.orders.applyStatus(tx, orderId, OrderStatus.APPROVED, message);

        const last = await tx.designFile.aggregate({ where: { orderId }, _max: { version: true } });
        const design = await tx.designFile.create({
          data: {
            orderId,
            designerId,
            fileUrl: `/uploads/designs/${orderId}/${name}`,
            version: (last._max.version ?? 0) + 1,
            isApproved: true,
          },
          select: { id: true, version: true, fileUrl: true, isApproved: true, createdAt: true },
        });

        return { orderId, orderStatus: OrderStatus.APPROVED, design };
      });
    } catch (e) {
      await rm(path, { force: true }); // ما منترك ملف يتيم
      throw e;
    }
  }
  
  reject(orderId: number, dto: RejectOrderDto) {
  return this.prisma.$transaction(async (tx) => {
    await this.orders.applyStatus(tx, orderId, OrderStatus.REJECTED, `نعتذر، لا يمكن طباعة هذه القطعة: ${dto.reason}`);

    const refunded = await this.payments.refund(tx, orderId);

    return { orderId, orderStatus: OrderStatus.REJECTED, refunded };
  });
}
 
 refundWarranty(orderId: number) {
  return this.prisma.$transaction(async (tx) => {
    await this.orders.applyStatus(tx, orderId, OrderStatus.COMPLETED, 'تم استرجاع المبلغ بسبب مشكلة في القطعة');
    await tx.order.update({ where: { id: orderId }, data: { warrantyStatus: WarrantyStatus.REFUNDED } });

    const refunded = await this.payments.refund(tx, orderId);

    return { orderId, orderStatus: OrderStatus.COMPLETED, warrantyStatus: WarrantyStatus.REFUNDED, refunded };
  });
}
}