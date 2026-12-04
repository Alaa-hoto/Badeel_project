import { IsBoolean, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class UpdateLibraryPartDto {
  @IsOptional() @IsBoolean()
  isAvailable?: boolean;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.5) @Max(1000)
  basePrice?: number;
}