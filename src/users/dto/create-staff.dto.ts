import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Role } from '../../generated/prisma/enums.js';

export class CreateStaffDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @IsNotEmpty() @MaxLength(100)
  name: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'email is not valid' }) @MaxLength(255)
  email: string;

  @IsString() @MinLength(8) @MaxLength(72)
  password: string;

  @IsIn([Role.DESIGNER, Role.OPERATOR])
  role: Role;
}

export class UsersQueryDto {
  @IsOptional() @IsEnum(Role)
  role?: Role;
}
