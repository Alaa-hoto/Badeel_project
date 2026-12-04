import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, PaymentStatus, PaymentTiming, PrintJobStatus } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { CompleteJobDto } from './dto/complete-job.dto.js';
import { StartPrintDto } from './dto/start-print.dto.js';
import { OPERATOR_VISIBLE_STATUSES } from './dto/printjob.constants.js';

const printJobSelect = {
  id: true, printerName: true, startedAt: true, finishedAt: true, printStatus: true,
  failureReason: true, measuredDims: true, qcPassed: true, qcNotes: true,
} satisfies Prisma.PrintJobSelect;

// بيانات الطلب اللي بيحتاجها الموظف (اسم الزبون والعنوان للتوصيل، بدون إيميل)
const operatorOrderSelect = {
  id: true, orderType: true, orderStatus: true,
  device: true, brand: true, model: true, partName: true, notes: true, quantity: true,
  lengthMm: true, widthMm: true, heightMm: true,
  deliveryAddress: true, libraryPartId: true, createdAt: true, updatedAt: true,
  material: { select: { id: true, name: true, color: true } },
  user: { select: { name: true } },
  payment: { select: { amount: true, paymentMethod: true, paymentTiming: true, paymentStatus: true } },
} satisfies Prisma.OrderSelect;

@Injectable()
export class PrintjobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

  // ملف الطباعة: أحدث تصميم معتمد للطلب، وإذا ما في فملف القطعة من المكتبة
  private async resolvePrintFile(db: Prisma.TransactionClient, order: { id: number; libraryPartId: number | null }) {
    const design = await db.designFile.findFirst({
      where: { orderId: order.id, isApproved: true },
      orderBy: { version: 'desc' },
      select: { fileUrl: true },
    });
    if (design) return design.fileUrl;

    if (order.libraryPartId) {
      const part = await db.libraryPart.findUnique({
        where: { id: order.libraryPartId },
        select: { stlUrl: true },
      });
      return part?.stlUrl ?? null;
    }
    return null;
  }

  queue(status: OrderStatus = OrderStatus.APPROVED) {
    return this.prisma.order.findMany({
      where: { orderStatus: status },
      orderBy: { updatedAt: 'asc' },
      select: { ...operatorOrderSelect, printJobs: { orderBy: { id: 'desc' }, take: 1, select: printJobSelect } },
    });
  }

  async detail(id: number) {
    const order = await this.prisma.order.findFirst({
      where: { id, orderStatus: { in: OPERATOR_VISIBLE_STATUSES } },
      select: { ...operatorOrderSelect, printJobs: { orderBy: { id: 'desc' }, select: printJobSelect } },
    });
    if (!order) throw new NotFoundException('Order not found');

    const printFile = await this.resolvePrintFile(this.prisma, order);
    return { ...order, printFile };
  }

  startPrint(orderId: number, dto: StartPrintDto) {
    return this.prisma.$transaction(async (tx) => {
      // أول شي: الانتقال APPROVED -> PRINTING (بيتحقق ويقفل ويكتب الإشعار)
      const order = await this.orders.applyStatus(tx, orderId, OrderStatus.PRINTING);

      // لو ما في ملف للطباعة، الـ throw بيعمل rollback للحالة كمان
      const stlUrl = await this.resolvePrintFile(tx, order);
      if (!stlUrl) throw new ConflictException('No print file available for this order');

      const job = await tx.printJob.create({
        data: { orderId, printerName: dto.printerName, startedAt: new Date(), printStatus: PrintJobStatus.PRINTING },
        select: printJobSelect,
      });

      return { orderId, orderStatus: OrderStatus.PRINTING, job, stlUrl };
    });
  }

  completeJob(jobId: number, dto: CompleteJobDto) {
    return this.prisma.$transaction(async (tx) => {
      const job = await tx.printJob.findUnique({
        where: { id: jobId },
        include: { order: { select: { orderStatus: true } } },
      });
      if (!job) throw new NotFoundException('Print job not found');
      if (job.printStatus !== PrintJobStatus.PRINTING) throw new ConflictException('Print job is already finished');
      if (job.order.orderStatus !== OrderStatus.PRINTING) {
        throw new ConflictException(`Order is ${job.order.orderStatus}, not PRINTING`);
      }

      const now = new Date();
      const passed = dto.qcPassed;

      // قفل المحاولة: لو ضغط الموظف الزر مرتين، التاني بيفشل هون
      const locked = await tx.printJob.updateMany({
        where: { id: jobId, printStatus: PrintJobStatus.PRINTING },
        data: {
          printStatus: passed ? PrintJobStatus.DONE : PrintJobStatus.FAILED,
          finishedAt: now,
          qcPassed: passed,
          measuredDims: dto.measuredDims ?? null,
          qcNotes: dto.qcNotes ?? null,
          failureReason: passed ? null : dto.failureReason,
        },
      });
      if (!locked.count) throw new ConflictException('Print job is already finished');

      if (passed) {
        await this.orders.applyStatus(tx, job.orderId, OrderStatus.READY_TO_SHIP); // بدون إشعار
        return { orderId: job.orderId, orderStatus: OrderStatus.READY_TO_SHIP, result: 'passed' as const };
      }

      // فشلت: محاولة جديدة تلقائياً، وحالة الطلب بتضل PRINTING والزبون ما بيحس
      const retry = await tx.printJob.create({
        data: { orderId: job.orderId, printerName: job.printerName, startedAt: now, printStatus: PrintJobStatus.PRINTING },
        select: { id: true },
      });
      const failedAttempts = await tx.printJob.count({
        where: { orderId: job.orderId, printStatus: PrintJobStatus.FAILED },
      });

      return {
        orderId: job.orderId,
        orderStatus: OrderStatus.PRINTING,
        result: 'failed' as const,
        failedAttempts,
        nextJobId: retry.id,
      };
    });
  }

  async ship(orderId: number) {
    const order = await this.orders.changeStatus(orderId, OrderStatus.SHIPPED); // إشعار: طلبك بالطريق
    return { id: order.id, orderStatus: order.orderStatus };
  }

  deliver(orderId: number) {
    return this.prisma.$transaction(async (tx) => {
      await this.orders.applyStatus(tx, orderId, OrderStatus.DELIVERED); // إشعار: هل ركّبتها؟

      // الدفع عند الاستلام: المندوب قبض المبلغ، فبتصير PAID
      const { count } = await tx.payment.updateMany({
        where: { orderId, paymentTiming: PaymentTiming.ON_DELIVERY, paymentStatus: PaymentStatus.PENDING },
        data: { paymentStatus: PaymentStatus.PAID, paidAt: new Date() },
      });

      return { orderId, orderStatus: OrderStatus.DELIVERED, paymentCollected: count > 0 };
    });
  }
}