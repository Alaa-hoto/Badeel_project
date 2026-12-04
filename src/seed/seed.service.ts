import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { Role } from '../generated/prisma/enums.js';


@Injectable()
export class SeedService implements OnModuleInit {
   
  private readonly logger = new Logger(SeedService.name);
 
  constructor(
    
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    
    await this.seedStaff();
    await this.seedMaterials();
  }

  private readStaff(prefix: 'ADMIN' | 'DESIGNER' | 'OPERATOR', name: string, role: Role) {
    return {
      name,
      role,
      email: this.config.getOrThrow<string>(`${prefix}_EMAIL`).trim().toLowerCase(),
      password: this.config.getOrThrow<string>(`${prefix}_PASSWORD`),
    };
  }

 async seedStaff() {
  const staff = [
    this.readStaff('ADMIN', 'Admin', Role.ADMIN),
    this.readStaff('DESIGNER', 'Designer', Role.DESIGNER),
    this.readStaff('OPERATOR', 'Operator', Role.OPERATOR),
  ];

  let created = 0;
  let skipped = 0;

  for (const { password, ...data } of staff) {
    const exists = await this.prisma.user.findUnique({ where: { email: data.email } });

    if (exists) {
      if (exists.role !== data.role) {
        console.warn(`[Seed] ${data.email} exists with role ${exists.role}, expected ${data.role}`);
      }
      skipped++;
      continue;
    }

    await this.prisma.user.create({
      data: { ...data, passwordHash: await bcrypt.hash(password, 10) },
    });
    created++;
  }

  console.log(`[Seed] staff done: ${created} created, ${skipped} already existed`);
}

async seedMaterials() {
  if ((await this.prisma.material.count()) > 0) return;

  await this.prisma.material.createMany({
    data: [
      { name: 'PETG', description: ' Powerful for general use ', type: 'rigid',    color: 'Gray', pricePerGram: '0.0250', heatResistant: false, stock: 2000 },
      { name: 'TPU',  description: ' Flexible ',                 type: 'flexible', color: 'Black',  pricePerGram: '0.0400', heatResistant: false, stock: 800 },
      { name: 'ABS',  description: ' Heat resistance ',          type: 'heat',     color: 'White',  pricePerGram: '0.0300', heatResistant: true,  stock: 1500 },
    ],
  });
  console.log('[Seed] materials created');
}
}
