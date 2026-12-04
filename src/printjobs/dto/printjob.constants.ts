import { OrderStatus } from "../../generated/prisma/enums.js";

export const OPERATOR_QUEUE_STATUSES = [
  OrderStatus.APPROVED, OrderStatus.PRINTING, OrderStatus.READY_TO_SHIP, OrderStatus.SHIPPED,
];
export const OPERATOR_VISIBLE_STATUSES = [...OPERATOR_QUEUE_STATUSES, OrderStatus.DELIVERED];

// 79.8x22.1x15.0
export const DIMS_REGEX = /^\d{1,3}(\.\d)?x\d{1,3}(\.\d)?x\d{1,3}(\.\d)?$/;