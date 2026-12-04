// materials/dto/materials-query.dto.ts
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export class MaterialsQueryDto {
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  heatResistant?: boolean;
}