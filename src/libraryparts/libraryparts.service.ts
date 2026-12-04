import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LibraryQueryDto } from './dto/library-query.dto.js';
import { UpdateLibraryPartDto } from './dto/update-library-part.dto.js';

// ما فيه stlUrl: ملف التصميم مش للزبائن
const publicSelect = {
  id: true, brand: true, model: true, partName: true, previewImage: true, basePrice: true,
  recommendedMaterial: { select: { id: true, name: true, color: true } },
} satisfies Prisma.LibraryPartSelect;

const adminSelect = {
  ...publicSelect, stlUrl: true, isAvailable: true,
} satisfies Prisma.LibraryPartSelect;

@Injectable()
export class LibrarypartsService {
  constructor(private readonly prisma: PrismaService) {}

  list(q: LibraryQueryDto) {
    return this.prisma.libraryPart.findMany({
      where: {
        isAvailable: true,
        ...(q.brand && { brand: q.brand }),
        ...(q.model && { model: q.model }),
        ...(q.q && { partName: { contains: q.q, mode: 'insensitive' } }),
      },
      orderBy: [{ brand: 'asc' }, { model: 'asc' }, { partName: 'asc' }],
      take: 100,
      select: publicSelect,
    });
  }

  async findOne(id: number) {
    const part = await this.prisma.libraryPart.findFirst({ where: { id, isAvailable: true }, select: publicSelect });
    if (!part) throw new NotFoundException('Library part not found');
    return part;
  }

  async brands() {
    const rows = await this.prisma.libraryPart.findMany({
      where: { isAvailable: true }, distinct: ['brand'], orderBy: { brand: 'asc' }, select: { brand: true },
    });
    return rows.map((r) => r.brand);
  }

  async models(brand: string) {
    const rows = await this.prisma.libraryPart.findMany({
      where: { isAvailable: true, brand }, distinct: ['model'], orderBy: { model: 'asc' }, select: { model: true },
    });
    return rows.map((r) => r.model);
  }

  // ===== الإدارة =====
  adminList() {
    return this.prisma.libraryPart.findMany({ orderBy: { id: 'desc' }, select: adminSelect });
  }

  async adminUpdate(id: number, dto: UpdateLibraryPartDto) {
    if (dto.isAvailable === undefined && dto.basePrice === undefined) {
      throw new BadRequestException('Send isAvailable or basePrice');
    }
    try {
      return await this.prisma.libraryPart.update({ where: { id }, data: { ...dto }, select: adminSelect });
    } catch (e: any) {
      if (e?.code === 'P2025') throw new NotFoundException('Library part not found'); // السجل مش موجود
      throw e;
    }
  }
}