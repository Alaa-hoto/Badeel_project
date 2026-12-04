import { Injectable } from '@nestjs/common';
import { OrderImage } from './images/images.constants.js';

export type MeasureResult = { lengthMm: number; widthMm: number; heightMm: number; confidence: number };

// Mock: بيتصرف من برّا زي AI حقيقي. لما تبني AI فعلي بتبدّل جسم estimate فقط وباقي النظام ما بيتغيّر
@Injectable()
export class MeasureService {
  async estimate(images: OrderImage[]): Promise<MeasureResult> {
    const hasReference = images.some((i) => i.angle === 'reference');
    const jitter = () => 1 + (Math.random() - 0.5) * 0.1; // ±5%
    const round1 = (n: number) => Math.round(n * 10) / 10;

    return {
      lengthMm: round1(78 * jitter()),
      widthMm: round1(22 * jitter()),
      heightMm: round1(15 * jitter()),
      confidence: hasReference ? 0.86 : 0.5,
    };
  }
}