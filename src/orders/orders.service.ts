import {BadRequestException,ConflictException, Injectable, NotFoundException, UnprocessableEntityException,GoneException } from '@nestjs/common';
import { OrderStatus, OrderType, WarrantyStatus  } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { ALLOWED_TRANSITIONS, STATUS_MESSAGES } from './rules/order-status.constants.js';
import { findRestricted } from './rules/restricted.config.js';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { detectImageExt } from './images/image-type.util.js';
import { ImageAngle, MAX_IMAGES, OrderImage } from './images/images.constants.js';
import { join } from 'node:path';
import 'multer';
import { MeasureService } from './measure.service.js';
import { UpdateMeasurementsDto } from './dto/update-measurements.dto.js';
import { MIN_AI_CONFIDENCE, MIN_IMAGES_FOR_MEASURE } from './images/images.constants.js';
import { PricingService, QuoteBreakdown } from './pricing.service.js';
import { PRICING } from './rules/pricing.config.js';
import { SetMaterialDto } from './dto/set-material.dto.js'
import { Prisma } from '../generated/prisma/client.js'; // نفس المسار اللي استخدمتو بـ NotificationsService
import { CheckoutDto } from './dto/checkout.dto.js';
import { ReviewOrderDto } from './dto/review-order.dto.js';
import { PaymentsService } from '../payments/payments.service.js';
@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly measureService: MeasureService,
    private readonly pricing: PricingService,
    private readonly payments:PaymentsService
  ) {}

  async create(userId: number, dto: CreateOrderDto) {
    const blocked = findRestricted(dto.partName, dto.notes);
    if (blocked) {
      throw new UnprocessableEntityException(`This part is not allowed for safety reasons (${blocked})`);
    }

    // بحث بالمكتبة: إذا القطعة جاهزة ومتاحة يصير الطلب LIBRARY
    const found = await this.prisma.libraryPart.findUnique({
      where: { brand_model_partName: { brand: dto.brand, model: dto.model, partName: dto.partName } },
    });
    const part = found?.isAvailable ? found : null;

    return this.prisma.order.create({
      data: {
        ...dto, // device, brand, model, partName, notes, quantity
        userId,
        orderType: part ? OrderType.LIBRARY : OrderType.CUSTOM,
        libraryPartId: part?.id ?? null,
        materialId: part?.recommendedMaterialId ?? null,
      },
      include: { libraryPart: { select: { id: true, previewImage: true, basePrice: true } } },
    });
  }

  findMine(userId: number) {
    return this.prisma.order.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  async findOne(userId: number, id: number) {
    const order = await this.prisma.order.findFirst({
      where: { id, userId }, // شرط userId: ما بتقدر تقرأ طلب غيرك
      include: {
        libraryPart: { select: { id: true, previewImage: true, basePrice: true } },
        material: { select: { id: true, name: true, color: true } },
        payment: { select: { id: true, amount: true, paymentMethod: true, paymentTiming: true, paymentStatus: true, paidAt: true } },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  // الدالة الوحيدة اللي بتغيّر orderStatus بكل المشروع
 // للخارج: بتفتح transaction وبتنفّذ
async changeStatus(orderId: number, to: OrderStatus, message?: string) {
  return this.prisma.$transaction((tx) => this.applyStatus(tx, orderId, to, message));
}

// منطق تغيير الحالة جوّا transaction موجودة. ما بتفتح وحدة جديدة
 async applyStatus(tx: Prisma.TransactionClient, orderId: number, to: OrderStatus, message?: string) {
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order) throw new NotFoundException('Order not found');

  if (!ALLOWED_TRANSITIONS[order.orderStatus].includes(to)) {
    throw new ConflictException(`Invalid transition: ${order.orderStatus} -> ${to}`);
  }

  const { count } = await tx.order.updateMany({
    where: { id: orderId, orderStatus: order.orderStatus },
    data: { orderStatus: to },
  });
  if (!count) throw new ConflictException('Order status changed, try again');

  const text = message ?? STATUS_MESSAGES[to];
  if (text) {
    await this.notifications.create(tx, { userId: order.userId, orderId, message: text });
  }

  return tx.order.findUniqueOrThrow({ where: { id: orderId } });
}

  //upload image 

  // helper: بيجيب الطلب بس إذا هو للمستخدم (المراحل الجاية بتستخدمو كمان)
private async getOwnedOrder(userId: number, id: number) {
  const order = await this.prisma.order.findFirst({ where: { id, userId } });
  if (!order) throw new NotFoundException('Order not found');
  return order;
}

async addImages(userId: number, orderId: number, files: Express.Multer.File[], angles?: string[]) {
  if (!files?.length) throw new BadRequestException('At least one image is required');
  if (angles && angles.length !== files.length) {
    throw new BadRequestException('angles count must match images count');
  }

  const order = await this.getOwnedOrder(userId, orderId);

  if (order.orderType !== OrderType.CUSTOM) {
    throw new ConflictException('Library orders do not need images');
  }
  if (order.orderStatus !== OrderStatus.DRAFT && order.orderStatus !== OrderStatus.NEEDS_INFO) {
    throw new ConflictException(`Cannot add images while order is ${order.orderStatus}`);
  }

  const current = (Array.isArray(order.images) ? order.images : []) as unknown as OrderImage[];
  if (current.length + files.length > MAX_IMAGES) {
    throw new ConflictException(`Maximum ${MAX_IMAGES} images per order`);
  }

  // نتحقق من المحتوى الحقيقي لكل الملفات قبل ما نكتب أي ملف على القرص
  const exts = files.map((f) => detectImageExt(f.buffer));
  if (exts.some((e) => !e)) throw new BadRequestException('One or more files are not valid images');

  const dir = join(process.cwd(), 'uploads', 'orders', String(orderId));
  await mkdir(dir, { recursive: true });

  const added: OrderImage[] = [];
  for (const [i, file] of files.entries()) {
    const name = `${randomUUID()}.${exts[i]}`; // اسم عشوائي، ما منستخدم اسم الملف الأصلي
    await writeFile(join(dir, name), file.buffer);
    added.push({
      url: `/uploads/orders/${orderId}/${name}`,
      angle: (angles?.[i] ?? 'other') as ImageAngle,
    });
  }

  await this.prisma.order.update({
    where: { id: orderId },
    data: { images: [...current, ...added] },
  });

  // الزبون رفع الصورة اللي طلبها المصمم، فبيرجع الطلب للمراجعة
  if (order.orderStatus === OrderStatus.NEEDS_INFO) {
    await this.changeStatus(orderId, OrderStatus.IN_REVIEW);
  }

  return this.prisma.order.findUniqueOrThrow({
    where:  { id: orderId },
    select: { id: true, orderStatus: true, images: true },
  });
 }

 
//measure 

 private assertMeasurable(order: { orderType: OrderType; orderStatus: OrderStatus }) {
  if (order.orderType !== OrderType.CUSTOM) {
    throw new ConflictException('Library orders do not need measurements');
  }
  if (order.orderStatus !== OrderStatus.DRAFT) {
    throw new ConflictException(`Measurements can only be changed while order is DRAFT (now ${order.orderStatus})`);
  }
}

private measurementsView(orderId: number) {
  return this.prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { id: true, orderStatus: true, lengthMm: true, widthMm: true, heightMm: true, aiConfidence: true },
  });
}

async measure(userId: number, orderId: number) {
  const order = await this.getOwnedOrder(userId, orderId);
  this.assertMeasurable(order);

  const images = (Array.isArray(order.images) ? order.images : []) as unknown as OrderImage[];
  if (images.length < MIN_IMAGES_FOR_MEASURE) {
    throw new UnprocessableEntityException(`At least ${MIN_IMAGES_FOR_MEASURE} images are required for measurement`);
  }

  const r = await this.measureService.estimate(images);
  if (r.confidence < MIN_AI_CONFIDENCE) {
    throw new UnprocessableEntityException(
      'Photos are not clear enough. Place a coin or ruler next to the part and upload another photo',
    );
  }

  // الشرط orderStatus بالـ where: إذا تغيّرت الحالة بنفس اللحظة ما بينكتب شي
  const { count } = await this.prisma.order.updateMany({
    where: { id: orderId, orderStatus: OrderStatus.DRAFT },
    data: { lengthMm: r.lengthMm, widthMm: r.widthMm, heightMm: r.heightMm, aiConfidence: r.confidence },
  });
  if (!count) throw new ConflictException('Order is no longer editable');

  return this.measurementsView(orderId);
}

async updateMeasurements(userId: number, orderId: number, dto: UpdateMeasurementsDto) {
  const order = await this.getOwnedOrder(userId, orderId);
  this.assertMeasurable(order);

  const { count } = await this.prisma.order.updateMany({
    where: { id: orderId, orderStatus: OrderStatus.DRAFT },
    data: { ...dto }, // lengthMm, widthMm, heightMm فقط (الـ DTO بيحدد)
  });
  if (!count) throw new ConflictException('Order is no longer editable');

  return this.measurementsView(orderId);
}

 //pricing 
 private assertQuotable(status: OrderStatus) {
  if (status !== OrderStatus.DRAFT && status !== OrderStatus.QUOTED) {
    throw new ConflictException(`Cannot change quote or material while order is ${status}`);
  }
}

async setMaterial(userId: number, orderId: number, dto: SetMaterialDto) {
  const order = await this.getOwnedOrder(userId, orderId);
  this.assertQuotable(order.orderStatus);

  const material = await this.prisma.material.findUnique({ where: { id: dto.materialId } });
  if (!material) throw new NotFoundException('Material not found');
  if (material.stock <= 0) throw new ConflictException('Material is out of stock');

  const wasQuoted = order.orderStatus === OrderStatus.QUOTED;
  const { count } = await this.prisma.order.updateMany({
    where: { id: orderId, orderStatus: order.orderStatus },
    data: {
      materialId: material.id,
      // تغيير المادة بعد التسعير بيبطّل السعر القديم
      ...(wasQuoted && { totalPrice: null, etaDays: null, quoteExpiresAt: null }),
    },
  });
  if (!count) throw new ConflictException('Order status changed, try again');

  return this.prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      id: true, orderStatus: true, materialId: true, totalPrice: true, etaDays: true, quoteExpiresAt: true,
      material: { select: { id: true, name: true, color: true } },
    },
  });
}

async quote(userId: number, orderId: number) {
  const order = await this.getOwnedOrder(userId, orderId);
  this.assertQuotable(order.orderStatus);

  if (!order.materialId) throw new UnprocessableEntityException('Choose a material first');
  const material = await this.prisma.material.findUnique({ where: { id: order.materialId } });
  if (!material || material.stock <= 0) throw new ConflictException('Selected material is not available');

  let breakdown: QuoteBreakdown;

  if (order.orderType === OrderType.LIBRARY) {
    const part = order.libraryPartId
      ? await this.prisma.libraryPart.findUnique({ where: { id: order.libraryPartId } })
      : null;
    if (!part || !part.isAvailable) throw new ConflictException('Library part is no longer available');
    breakdown = this.pricing.quoteLibrary(Number(part.basePrice), order.quantity);
  } else {
    if (order.lengthMm == null || order.widthMm == null || order.heightMm == null) {
      throw new UnprocessableEntityException('Measurements are required before quoting');
    }
    breakdown = this.pricing.quoteCustom({
      dims: { lengthMm: order.lengthMm, widthMm: order.widthMm, heightMm: order.heightMm },
      quantity: order.quantity,
      material: { type: material.type, pricePerGram: Number(material.pricePerGram) },
    });
    if (breakdown.kind === 'custom' && material.stock < breakdown.weightGrams * order.quantity) {
      throw new ConflictException('Not enough stock for this material');
    }
  }

  // الطابور: الطلبات المعتمدة وقيد الطباعة
  const queue = await this.prisma.order.count({
    where: { orderStatus: { in: [OrderStatus.APPROVED, OrderStatus.PRINTING] } },
  });
  const etaDays = this.pricing.etaDays(order.orderType, queue);
  const quoteExpiresAt = new Date(Date.now() + PRICING.quoteValidityHours * 3_600_000);

  const { count } = await this.prisma.order.updateMany({
    where: { id: orderId, orderStatus: { in: [OrderStatus.DRAFT, OrderStatus.QUOTED] } },
    data: { totalPrice: breakdown.total, etaDays, quoteExpiresAt },
  });
  if (!count) throw new ConflictException('Order is no longer editable');

  if (order.orderStatus === OrderStatus.DRAFT) {
    await this.changeStatus(orderId, OrderStatus.QUOTED); // بدون إشعار (QUOTED مالها رسالة)
  }

  return { id: orderId, orderStatus: OrderStatus.QUOTED, totalPrice: breakdown.total, etaDays, quoteExpiresAt, breakdown };
}

 //checkout

 async checkout(userId: number, orderId: number, dto: CheckoutDto) {
  const { deliveryAddress, paymentMethod } = dto;


  try {
    return await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({ where: { id: orderId, userId } });
      if (!order) throw new NotFoundException('Order not found');

      if (order.orderStatus !== OrderStatus.QUOTED) {
        throw new ConflictException(`Checkout requires a quoted order (now ${order.orderStatus})`);
      }
      // تغيير المادة بعد التسعير بيمسح السعر (القرار السابق)، فلازم تسعير جديد
      if (order.totalPrice == null || order.quoteExpiresAt == null) {
        throw new UnprocessableEntityException('Request a new quote first');
      }
      if (order.quoteExpiresAt <= new Date()) {
        throw new GoneException('Quote expired, request a new quote');
      }

      // بين التسعير والدفع ممكن المادة تخلص أو القطعة تتوقف
      const material = order.materialId
        ? await tx.material.findUnique({ where: { id: order.materialId } })
        : null;
      if (!material || material.stock <= 0) throw new ConflictException('Selected material is not available');

      const isLibrary = order.orderType === OrderType.LIBRARY;
      if (isLibrary) {
        const part = order.libraryPartId
          ? await tx.libraryPart.findUnique({ where: { id: order.libraryPartId } })
          : null;
        if (!part?.isAvailable) throw new ConflictException('Library part is no longer available');
      }

      // قفل: بينجح بس إذا الطلب لسا QUOTED وعرضو صالح. لو ضغط الزبون الزر مرتين، التاني بيستنى ثم بيفشل هون
      const locked = await tx.order.updateMany({
        where: { id: orderId, orderStatus: OrderStatus.QUOTED, quoteExpiresAt: { gt: new Date() } },
        data: { deliveryAddress },
      });
      if (!locked.count) throw new ConflictException('Order is no longer available for checkout');

      const payment = await this.payments.createForOrder(tx, {
      orderId,
      amount: order.totalPrice, // من النظام، مش من الزبون
      method: paymentMethod,
});

      await this.applyStatus(tx, orderId, OrderStatus.PAID, isLibrary ? 'تم استلام طلبك' : undefined);
      const next = isLibrary ? OrderStatus.APPROVED : OrderStatus.IN_REVIEW;
      await this.applyStatus(tx, orderId, next);

      return { orderId, orderStatus: next, payment };
    });
  } catch (e: any) {
    // payments.order_id فريد: دفعة وحدة لكل طلب
    if (e?.code === 'P2002') throw new ConflictException('This order already has a payment');
    throw e;
  }
}
  //review 
  async review(userId: number, orderId: number, dto: ReviewOrderDto) {
  const comment = dto.reviewComment?.trim() || null;
  if (!dto.fits && (!comment || comment.length < 5)) {
    throw new BadRequestException('Describe the problem (at least 5 characters) when the part does not fit');
  }

  return this.prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { id: orderId, userId } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.orderStatus !== OrderStatus.DELIVERED) {
      throw new ConflictException(`Review requires a delivered order (now ${order.orderStatus})`);
    }

    if (dto.fits) {
      // أول شي: قفل الحالة. طلبين بنفس اللحظة: الثاني بيفشل هون
      await this.applyStatus(tx, orderId, OrderStatus.COMPLETED, 'شكراً لتقييمك');
      await tx.order.update({
        where: { id: orderId },
        data: {
          fits: true,
          rating: dto.rating,
          reviewComment: comment,
          warrantyStatus: order.warrantyStatus === WarrantyStatus.OPEN ? WarrantyStatus.RESOLVED : order.warrantyStatus,
        },
      });
      const part = await this.addToLibrary(tx, order);
      return { orderId, orderStatus: OrderStatus.COMPLETED, libraryPartId: part?.id ?? null, addedToLibrary: !!part };
    }

    // ما ركّبت: فتح الضمان
    await this.applyStatus(tx, orderId, OrderStatus.WARRANTY); // الإشعار الافتراضي: استلمنا طلب الضمان
    await tx.order.update({
      where: { id: orderId },
      data: { fits: false, rating: dto.rating, reviewComment: comment, warrantyStatus: WarrantyStatus.OPEN },
    });
    // القطعة الجاهزة اللي ما ركّبت: ما منعرضها لزبون ثاني لحد ما تتصلح
    if (order.libraryPartId) {
      await tx.libraryPart.update({ where: { id: order.libraryPartId }, data: { isAvailable: false } });
    }
    return { orderId, orderStatus: OrderStatus.WARRANTY, warrantyStatus: WarrantyStatus.OPEN };
  });
}

// بتدخل (أو بتحدّث) القطعة بالمكتبة إذا للطلب تصميم معتمد
private async addToLibrary(
  tx: Prisma.TransactionClient,
  order: { id: number; brand: string; model: string; partName: string; materialId: number | null;
           lengthMm: number | null; widthMm: number | null; heightMm: number | null; images: Prisma.JsonValue },
) {
  const design = await tx.designFile.findFirst({
    where: { orderId: order.id, isApproved: true },
    orderBy: { version: 'desc' },
    select: { fileUrl: true },
  });
  if (!design) return null; // طلب مكتبة عادي: ما في شي جديد

  const key = { brand_model_partName: { brand: order.brand, model: order.model, partName: order.partName } };

  // القطعة موجودة (مثلاً موقوفة بالضمان): بنحدّث الملف وبنرجّعها متاحة
  const existing = await tx.libraryPart.findUnique({ where: key });
  if (existing) {
    return tx.libraryPart.update({
      where: { id: existing.id },
      data: { stlUrl: design.fileUrl, isAvailable: true },
    });
  }

  // قطعة جديدة: لازم أبعاد ومادة حتى نحسب السعر الأساسي
  const material = order.materialId ? await tx.material.findUnique({ where: { id: order.materialId } }) : null;
  if (!material || order.lengthMm == null || order.widthMm == null || order.heightMm == null) return null;

  const basePrice = this.pricing.libraryBasePrice(
    { lengthMm: order.lengthMm, widthMm: order.widthMm, heightMm: order.heightMm },
    { type: material.type, pricePerGram: Number(material.pricePerGram) },
  );
  const images = (Array.isArray(order.images) ? order.images : []) as unknown as OrderImage[];

  // upsert: لو طلبين سجّلوا نفس القطعة بنفس اللحظة ما بنكسر الـ unique
  return tx.libraryPart.upsert({
    where: key,
    update: { stlUrl: design.fileUrl, isAvailable: true },
    create: {
      brand: order.brand, model: order.model, partName: order.partName,
      recommendedMaterialId: material.id,
      stlUrl: design.fileUrl,
      previewImage: images[0]?.url ?? null,
      basePrice,
      isAvailable: true,
    },
  });
}
}
