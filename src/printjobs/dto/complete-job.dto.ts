// operator/dto/complete-job.dto.ts
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { DIMS_REGEX } from './printjob.constants.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CompleteJobDto {
  @IsBoolean()
  qcPassed: boolean;

  // إجباري عند النجاح. وعند الفشل اختياري (بس إذا انبعت لازم تكون صيغتو صح)
  @Transform(trim)
  @ValidateIf((o) => o.qcPassed === true || o.measuredDims !== undefined)
  @Matches(DIMS_REGEX, { message: 'measuredDims must look like 79.8x22.1x15.0' })
  measuredDims?: string;

  // إجباري عند الفشل بس
  @Transform(trim)
  @ValidateIf((o) => o.qcPassed === false)
  @IsString() @MinLength(3) @MaxLength(200)
  failureReason?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(500)
  qcNotes?: string;
}