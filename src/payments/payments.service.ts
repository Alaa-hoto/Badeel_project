import { Injectable } from '@nestjs/common';
import { PaymentMethod, PaymentStatus, PaymentTiming } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';

const paymentSelect = {
  id: true, amount: true, paymentMethod: true, paymentTiming: true, paymentStatus: true, paidAt: true,
} satisfies Prisma.PaymentSelect;

@Injectable()
export class PaymentsService {
  // إنشاء الدفعة. التوقيت والحالة بيتحددوا من الطريقة، مش من الزبون:
  // CARD (محاكاة) = تُدفع فوراً. COD = تبقى PENDING وتُحصَّل عند التسليم.
  // لما تركّب بوابة دفع حقيقية، بتعدّل هون فقط
  createForOrder(
    tx: Prisma.TransactionClient,
    input: { orderId: number; amount: Prisma.Decimal | number | string; method: PaymentMethod },
  ) {
    const isCard = input.method === PaymentMethod.CARD;
    return tx.payment.create({
      data: {
        orderId: input.orderId,
        amount: input.amount,
        paymentMethod: input.method,
        paymentTiming: isCard ? PaymentTiming.ON_ORDER : PaymentTiming.ON_DELIVERY,
        paymentStatus: isCard ? PaymentStatus.PAID : PaymentStatus.PENDING,
        paidAt: isCard ? new Date() : null,
      },
      select: paymentSelect,
    });
  }

  // الموظف سلّم الطلب وقبض المبلغ (COD فقط). بترجّع true إذا انحصّل شي فعلاً
  async collectOnDelivery(tx: Prisma.TransactionClient, orderId: number) {
    const { count } = await tx.payment.updateMany({
      where: { orderId, paymentTiming: PaymentTiming.ON_DELIVERY, paymentStatus: PaymentStatus.PENDING },
      data: { paymentStatus: PaymentStatus.PAID, paidAt: new Date() },
    });
    return count > 0;
  }

  // استرجاع الدفعة إذا كانت انسحبت فعلاً. بترجّع true إذا صار استرجاع
  async refund(tx: Prisma.TransactionClient, orderId: number) {
    const { count } = await tx.payment.updateMany({
      where: { orderId, paymentStatus: PaymentStatus.PAID },
      data: { paymentStatus: PaymentStatus.REFUNDED },
    });
    return count > 0;
  }
}
