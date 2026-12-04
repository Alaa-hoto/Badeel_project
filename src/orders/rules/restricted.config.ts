
// قطع ممنوعة لأسباب سلامة (بدل جدول بقاعدة البيانات)
const RESTRICTED_KEYWORDS = [
  'عنصر تسخين', 'سخان', 'مقاومة كهربائية', 'سلك كهربائي', 'مقبس',
  'ملامس للطعام', 'heating element', 'heater',
];

// يرجّع الكلمة المحظورة اللي لقاها، أو null
export function findRestricted(...texts: (string | undefined)[]): string | null {
  const text = texts.filter(Boolean).join(' ').toLowerCase();
  return RESTRICTED_KEYWORDS.find((w) => text.includes(w.toLowerCase())) ?? null;
}