import { ConflictException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Role } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStaffDto } from './dto/create-staff.dto.js';

const userSelect = { id: true, name: true, email: true, role: true, createdAt: true } satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  list(role?: Role) {
    return this.prisma.user.findMany({ where: role ? { role } : {}, orderBy: { id: 'asc' }, select: userSelect });
  }

  async createStaff(dto: CreateStaffDto) {
    const { password, ...data } = dto; // data = name, email, role
    try {
      return await this.prisma.user.create({
        data: { ...data, passwordHash: await bcrypt.hash(password, 10) },
        select: userSelect,
      });
    } catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException('Email is already taken');
      throw e;
    }
  }
}