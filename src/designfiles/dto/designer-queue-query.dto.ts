// designer/dto/designer-queue-query.dto.ts
import { IsIn, IsOptional } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/enums.js';

export const DESIGNER_QUEUE_STATUSES = [OrderStatus.IN_REVIEW, OrderStatus.NEEDS_INFO, OrderStatus.WARRANTY];

export class DesignerQueueQueryDto {
  @IsOptional() @IsIn(DESIGNER_QUEUE_STATUSES)
  status?: OrderStatus;
}