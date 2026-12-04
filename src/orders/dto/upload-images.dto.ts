import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsOptional } from 'class-validator';
import { IMAGE_ANGLES, MAX_IMAGES } from '../images/images.constants.js';

export class UploadImagesDto {
  // زاوية كل صورة بنفس ترتيب الملفات (اختياري). صورة وحدة بتوصل كنص، فبنحوّلها لمصفوفة
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : Array.isArray(value) ? value : [value]))
  @IsArray()
  @ArrayMaxSize(MAX_IMAGES)
  @IsIn(IMAGE_ANGLES, { each: true })
  angles?: string[];
}