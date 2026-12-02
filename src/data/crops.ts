export const CROP_VARIETIES: readonly string[] = [
  'القمح',
  'الشعير',
  'الذرة الرفيعة',
  'الذرة الشامية',
  'البرسيم (الأعلاف)',
  'النخيل والتمور',
  'الزيتون',
  'العنب',
  'الرمان',
  'التين',
  'الحمضيات (البرتقال والليمون)',
  'المانجو',
  'البن السعودي',
  'الورد الطائفي',
  'الطماطم',
  'الخيار',
  'البطاطس',
  'البصل',
  'البطيخ والشمام',
  'النباتات العطرية والطبية',
  // فواكه إضافية (20 صنفاً)
  'التفاح',
  'الكمثرى',
  'الخوخ',
  'المشمش',
  'البرقوق',
  'الكرز',
  'الفراولة',
  'التوت',
  'الموز',
  'الجوافة',
  'البابايا',
  'الأفوكادو',
  'الكيوي',
  'الأناناس',
  'اليوسفي',
  'الجريب فروت',
  'الكاكا',
  'القشطة',
  'التين الشوكي',
  'السفرجل',
  // خضروات إضافية (20 صنفاً)
  'الكوسة',
  'الباذنجان',
  'الفلفل الرومي',
  'الفلفل الحار',
  'الجزر',
  'الثوم',
  'البامية',
  'الفاصوليا الخضراء',
  'البازلاء',
  'الفول الأخضر',
  'اللوبيا',
  'القرع العسلي',
  'الملوخية',
  'السبانخ',
  'الخس',
  'الجرجير',
  'البقدونس',
  'الكزبرة',
  'الكرنب (الملفوف)',
  'القرنبيط',
];

export function parseSelectedCrops(value: string): string[] {
  return value
    .split(/[،,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function formatSelectedCrops(items: string[]): string {
  return items.join(' ، ');
}

export function mapRecordCropToDefaultCrops(cropType: string): string {
  const normalized = cropType.trim();
  if (!normalized) return '';
  if (normalized.includes('علف')) return 'البرسيم (الأعلاف)';
  if (normalized.includes('نخيل') || normalized.includes('تمور')) {
    return 'النخيل والتمور';
  }
  if (normalized.includes('قمح')) return 'القمح';
  if (normalized.includes('استراتيجية')) return 'القمح ، الشعير';
  return normalized;
}
