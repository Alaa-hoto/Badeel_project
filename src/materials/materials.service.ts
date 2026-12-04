import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class MaterialsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(heatResistant?: boolean) {
    return this.prisma.material.findMany({
      where: { stock: { gt: 0 }, ...(heatResistant !== undefined && { heatResistant }) },
      orderBy: { id: 'asc' },
    });
  }
}