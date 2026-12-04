import { MAX_IMAGES, MIN_IMAGES_FOR_MEASURE } from '../../orders/images/images.constants.js';

export const MEASURE_GUIDE = {
  minImages: MIN_IMAGES_FOR_MEASURE,
  maxImages: MAX_IMAGES,
  requiredAngles: ['top', 'side', 'reference'],
  steps: [
    { angle: 'reference', text: 'ضع عملة معدنية أو مسطرة بجانب القطعة، فهي التي نحسب منها الأبعاد' },
    { angle: 'top', text: 'صوّر القطعة من الأعلى مباشرة وبشكل مستقيم' },
    { angle: 'side', text: 'صوّر القطعة من الجانب لنعرف سماكتها' },
    { angle: 'break_point', text: 'صوّر مكان الكسر عن قرب' },
    { angle: 'other', text: 'استخدم إضاءة جيدة وخلفية سادة، وثبّت الجوال حتى لا تهتز الصورة' },
  ],
};