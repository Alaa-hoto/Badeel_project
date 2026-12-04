export const MAX_IMAGES = 5;
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_ANGLES = ['top', 'side', 'front', 'reference', 'break_point', 'mount', 'other'] as const;

export type ImageAngle = (typeof IMAGE_ANGLES)[number];
// type مش interface: عشان Prisma تقبلو كـ JSON
export type OrderImage = { url: string; angle: ImageAngle };
export const MIN_IMAGES_FOR_MEASURE = 3;
export const MIN_AI_CONFIDENCE = 0.6;