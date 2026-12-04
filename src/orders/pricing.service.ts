import { Injectable } from '@nestjs/common';
import { OrderType } from '../generated/prisma/enums.js';
import { PRICING } from './rules/pricing.config.js';

const money = (n: number) => Math.round(n * 100) / 100;
const round1 = (n: number) => Math.round(n * 10) / 10;

export type Dims = { lengthMm: number; widthMm: number; heightMm: number };
export type MaterialInfo = { type: string; pricePerGram: number };

export type QuoteBreakdown =
  | {
      kind: 'custom';
      weightGrams: number; printHours: number;
      materialCost: number; printCost: number; markup: number;
      designFee: number; shipping: number; total: number;
    }
  | { kind: 'library'; partPrice: number; shipping: number; total: number };

@Injectable()
export class PricingService {
  // حسابات القطعة الواحدة (بدون تقريب)
  private unit(dims: Dims, material: MaterialInfo) {
    const volumeCm3 = (dims.lengthMm * dims.widthMm * dims.heightMm) / 1000;
    const density = PRICING.densityByType[material.type] ?? PRICING.defaultDensity;
    const weightGrams = volumeCm3 * PRICING.fillFactor * density;
    const printHours = Math.max(PRICING.minPrintHours, weightGrams / PRICING.printGramsPerHour);
    return {
      volumeCm3, weightGrams, printHours,
      materialRaw: weightGrams * material.pricePerGram,
      printRaw: printHours * PRICING.hourlyRate,
    };
  }

  private designFee(volumeCm3: number) {
    return PRICING.designFeeTiers.find((t) => volumeCm3 <= t.maxCm3)!.fee;
  }

  // طلب CUSTOM
  quoteCustom(input: { dims: Dims; quantity: number; material: MaterialInfo }): QuoteBreakdown {
    const u = this.unit(input.dims, input.material);
    const materialCost = money(u.materialRaw * input.quantity);
    const printCost = money(u.printRaw * input.quantity);
    const markup = money((materialCost + printCost) * (PRICING.margin - 1));
    const designFee = this.designFee(u.volumeCm3); // مرة وحدة، مش لكل قطعة
    const shipping = PRICING.shipping;

    return {
      kind: 'custom',
      weightGrams: round1(u.weightGrams),
      printHours: round1(u.printHours),
      materialCost, printCost, markup, designFee, shipping,
      total: money(materialCost + printCost + markup + designFee + shipping),
    };
  }

  // طلب LIBRARY: بدون رسوم تصميم (انحسبت مرة وحدة)
  quoteLibrary(basePrice: number, quantity: number): QuoteBreakdown {
    const partPrice = money(basePrice * quantity);
    return { kind: 'library', partPrice, shipping: PRICING.shipping, total: money(partPrice + PRICING.shipping) };
  }
      
  // سعر القطعة الواحدة للمكتبة (مادة + طباعة + هامش). بنستخدمو لما تدخل قطعة للمكتبة بمرحلة التقييم
  libraryBasePrice(dims: Dims, material: MaterialInfo): number {
    const u = this.unit(dims, material);
    return money((money(u.materialRaw) + money(u.printRaw)) * PRICING.margin);
  }

  etaDays(orderType: OrderType, queueSize: number): number {
    const base = orderType === OrderType.LIBRARY ? PRICING.eta.libraryBaseDays : PRICING.eta.customBaseDays;
    return base + Math.floor(queueSize / PRICING.eta.jobsPerDay);
  }
}