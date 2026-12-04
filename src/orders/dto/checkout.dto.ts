import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { PaymentMethod } from '../../generated/prisma/enums.js';

export class CheckoutDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @IsNotEmpty() @MinLength(8) @MaxLength(500)
  deliveryAddress: string;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;
}