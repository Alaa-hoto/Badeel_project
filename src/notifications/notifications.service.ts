import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js'; // نفس مسار PrismaClient اللي بيستورد منو PrismaService
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  // db = الـ tx القادم من transaction، فالإشعار بينكتب مع الحالة بنفس العملية
  create(db: Prisma.TransactionClient, data: { userId: number; orderId: number; message: string }) {
    return db.notification.create({ data });
  }

  async findMine(userId: number) {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({ where: { userId }, orderBy: { sentAt: 'desc' }, take: 30 }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);
    return { unread, items };
  }

  // شرط userId يمنع مستخدم من تعليم إشعارات غيره
  markRead(userId: number, id: number) {
    return this.prisma.notification.updateMany({ where: { id, userId }, data: { isRead: true } });
  }

  markAllRead(userId: number) {
    return this.prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });
  }
}
