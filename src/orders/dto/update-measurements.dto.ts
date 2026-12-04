import { IsNumber, Max, Min } from 'class-validator';

export class UpdateMeasurementsDto {
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(300)
  lengthMm: number;

  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(300)
  widthMm: number;

  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(300)
  heightMm: number;
}