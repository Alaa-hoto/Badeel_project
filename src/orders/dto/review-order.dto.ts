import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ReviewOrderDto {
  @IsBoolean()
  fits: boolean;

  @IsInt() @Min(1) @Max(5)
  rating: number;

  // إجباري (5 أحرف على الأقل) إذا القطعة ما ركّبت، ويتفحص بالـ service
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @MaxLength(500)
  reviewComment?: string;
}