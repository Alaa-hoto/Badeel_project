// orders/order-status.constants.ts
import { OrderStatus } from "../../generated/prisma/enums.js"

export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ['QUOTED'],
  QUOTED: ['PAID'],
  PAID: ['IN_REVIEW', 'APPROVED'],      // custom ← مراجعة، library ← موافقة مباشرة
  IN_REVIEW: ['NEEDS_INFO', 'APPROVED', 'REJECTED'],
  NEEDS_INFO: ['IN_REVIEW'],
  APPROVED: ['PRINTING'],
  PRINTING: ['READY_TO_SHIP'],
  READY_TO_SHIP: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: ['COMPLETED', 'WARRANTY'],
  WARRANTY: ['APPROVED', 'COMPLETED'],
  REJECTED: [],
  COMPLETED: [],
};

// الحالات اللي بتولّد إشعار تلقائي (الباقي بدون رسالة)
export const STATUS_MESSAGES: Partial<Record<OrderStatus, string>> = {
  PAID: 'تم استلام طلبك، المصمم رح يراجعه',
  NEEDS_INFO: 'نحتاج صورة إضافية لإكمال طلبك',
  APPROVED: 'تمت الموافقة على تصميم قطعتك',
  PRINTING: 'قطعتك قيد الطباعة الآن',
  SHIPPED: 'طلبك بالطريق، رح يوصلك قريباً',
  DELIVERED: 'وصلت قطعتك، هل ركّبتها بنجاح؟',
  REJECTED: 'نعتذر، لا يمكن طباعة هذه القطعة',
  WARRANTY: 'استلمنا طلب الضمان وسنعيد المعالجة',
};