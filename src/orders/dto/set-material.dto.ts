import { IsInt, Min } from 'class-validator';

export class SetMaterialDto {
  @IsInt()
  @Min(1)
  materialId: number;
}