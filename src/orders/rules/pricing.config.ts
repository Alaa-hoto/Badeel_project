export const PRICING = {
  fillFactor: 0.4,          // شكل القطعة + نسبة الحشو (القطعة أصغر من صندوقها المحيط)
  printGramsPerHour: 8,     // سرعة الطباعة التقريبية
  minPrintHours: 0.5,       // أقل وقت طباعة (يمنع سعر شبه صفر للقطع الصغيرة)
  hourlyRate: 1,            // $ لكل ساعة طباعة
  margin: 1.5,              // الهامش على المادة والطباعة فقط
  shipping: 2,              // $
  quoteValidityHours: 48,

  // كثافة المادة (غ/سم³) حسب حقل materials.type
  densityByType: { rigid: 1.27, flexible: 1.21, heat: 1.04 } as Record<string, number>,
  defaultDensity: 1.2,

  // رسوم التصميم حسب حجم القطعة (تقريب للتعقيد)
  designFeeTiers: [
    { maxCm3: 5, fee: 2 },
    { maxCm3: 30, fee: 3 },
    { maxCm3: Infinity, fee: 5 },
  ],

  // مدة التنفيذ
  eta: { customBaseDays: 3, libraryBaseDays: 1, jobsPerDay: 4 },
};