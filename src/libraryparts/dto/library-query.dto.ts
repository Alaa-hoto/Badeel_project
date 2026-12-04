import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const trimLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class LibraryQueryDto {
  @IsOptional() @Transform(trimLower) @IsString() @MaxLength(100)
  brand?: string;

  @IsOptional() @Transform(trimLower) @IsString() @MaxLength(100)
  model?: string;

  // بحث بجزء من اسم القطعة
  @IsOptional() @Transform(trimLower) @IsString() @MaxLength(100)
  q?: string;
}

export class ModelsQueryDto {
  @Transform(trimLower) @IsString() @IsNotEmpty() @MaxLength(100)
  brand: string;
}