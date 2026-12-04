// operator/dto/operator-queue-query.dto.ts
import { IsIn, IsOptional } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/enums.js';
import { OPERATOR_QUEUE_STATUSES } from './printjob.constants.js';

export class OperatorQueueQueryDto {
  @IsOptional() @IsIn(OPERATOR_QUEUE_STATUSES)
  status?: OrderStatus;
}