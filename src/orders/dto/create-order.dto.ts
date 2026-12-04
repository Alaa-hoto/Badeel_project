// orders/dto/create-order.dto.ts
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const toOptionalNumber = ({ value }: { value: unknown }) =>
  value === '' || value === null || value === undefined ? undefined : Number(value);

export class CreateOrderDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  device: string;

  @Transform(trimLower)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  brand: string;

  @Transform(trimLower)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  model: string;

  @Transform(trimLower)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  partName: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt()
  @Min(1)
  @Max(100)
  quantity?: number;

  // --- الأبعاد (Dimensions) ---
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber()
  @Min(0.1)
  lengthMm?: number;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber()
  @Min(0.1)
  widthMm?: number;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber()
  @Min(0.1)
  heightMm?: number;
}


