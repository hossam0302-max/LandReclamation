import type { Attachment } from '../types';
import { getOwnershipDocTypeLabel } from './ownershipProof';

export interface MandatoryAttachmentItem {
  key: string;
  label: string;
}

export interface AttachmentPdfMetadata {
  category: string;
  summary: string;
  details: Array<{ label: string; value: string }>;
}

export const SAMPLE_PDF_DATA_URL =
  'data:application/pdf;base64,JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFszIDAgUl0KL0NvdW50IDEKPD4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgovTWVkaWFCb3ggWzAgMCA2MTIgNzkyXQovQ29udGVudHMgNCAwIFIKPj4KZW5kb2JqCjQgMCBvYmoKPDwKL0xlbmd0aCA0NAo+PgpzdHJlYW0KQlQKL0YxIDI0IFRmCjEwMCA3MDAgVGQKKFNhbXBsZSBTdXJ2ZXkgUmVwb3J0KSBUagpFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA1CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxNSAwMDAwMCBuIAowMDAwMDAwMDY0IDAwMDAwIG4gCjAwMDAwMDAxMjEgMDAwMDAgbiAKMDAwMDAwMDIyMCAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDUKL1Jvb3QgMSAwIFIKPj4Kc3RhcnR4cmVmCjMxNQolJUVPRgo=';

interface DefaultFileTemplate {
  name: string;
  size: number;
}

const DEFAULT_ATTACHMENT_TEMPLATES: Record<string, DefaultFileTemplate> = {
  titleDeed: {
    name: 'وثيقة_إثبات_الملكية.pdf',
    size: 184320,
  },
  supervisionContract: {
    name: 'عقد_الإشراف_الهندسي.pdf',
    size: 215040,
  },
  engineeringLicense: {
    name: 'ترخيص_المكتب_الهندسي.pdf',
    size: 152600,
  },
  cutFillReport: {
    name: 'تقرير_حساب_كميات_الحفر_والردم.pdf',
    size: 312400,
  },
  contourPlan: {
    name: 'المخطط_الكنتوري_الرقمي.pdf',
    size: 428160,
  },
  topographicSurvey: {
    name: 'الرفع_المساحي_الطبوغرافي_XYZ.pdf',
    size: 196256,
  },
  utmSansrsData: {
    name: 'بيانات_UTM_SANSRS.pdf',
    size: 184992,
  },
  tinModel: {
    name: 'نموذج_سطحي_رقمي_TIN.pdf',
    size: 268288,
  },
  groundLevelShp: {
    name: 'Ground_Level.pdf',
    size: 143360,
  },
  boundaryShapefile: {
    name: 'أرصاد_حدود_الأرض.pdf',
    size: 176128,
  },
};

export const ATTACHMENT_PDF_METADATA: Record<string, AttachmentPdfMetadata> = {
  'وثيقة_إثبات_الملكية.pdf': {
    category: 'مستند إثبات الملكية أو الحيازة النظامية',
    summary:
      'نسخة إلكترونية معتمدة بصيغة PDF لإثبات صفة مقدم الطلب وربط الوثيقة بالطلب الزراعي.',
    details: [
      { label: 'حالة التحقق', value: 'وثيقة سارية ومطابقة للبيانات المدخلة' },
      { label: 'جهة الاعتماد', value: 'منصة نما — خدمات استصلاح الأراضي' },
      { label: 'صيغة المرفق', value: 'ملف PDF معتمد' },
    ],
  },
  'عقد_الإشراف_الهندسي.pdf': {
    category: 'عقد إشراف هندسي',
    summary:
      'اتفاقية الإشراف الفني والهندسي على تنفيذ أعمال التسوية والاستصلاح وفق الاشتراطات المعتمدة.',
    details: [
      { label: 'رقم العقد المرجعي', value: 'SUP-2026-0842' },
      { label: 'نطاق الإشراف', value: 'الإشراف الميداني والرفع المساحي والتسوية' },
      { label: 'حالة العقد', value: 'ساري وموقع إلكترونياً' },
    ],
  },
  'ترخيص_المكتب_الهندسي.pdf': {
    category: 'ترخيص مكتب استشارات هندسية',
    summary:
      'مستند ترخيص المكتب الهندسي المشرف على إعداد المخططات والرفع المساحي للموقع.',
    details: [
      { label: 'رقم الترخيص', value: 'ENG-LIC-44109' },
      { label: 'الاختصاص', value: 'أعمال المساحة والهندسة المدنية والزراعية' },
      { label: 'حالة الترخيص', value: 'ساري المفعول' },
    ],
  },
  'تقرير_حساب_كميات_الحفر_والردم.pdf': {
    category: 'تقرير هندسي — كميات الحفر والردم',
    summary:
      'تقرير تفصيلي يوضح حساب كميات الحفر والردم وصافي الفائض من التربة المطلوب نقلها.',
    details: [
      { label: 'منهجية الحساب', value: 'تحليل سطحي شبكي ومقارنة المناسيب' },
      { label: 'البيانات المشمولة', value: 'أحجام الحفر والردم والفائض الترابي' },
      { label: 'الاعتماد الفني', value: 'مختوم ومعتمد من المكتب الهندسي' },
    ],
  },
  'المخطط_الكنتوري_الرقمي.pdf': {
    category: 'مخطط كنتوري رقمي (فاصل ٢ م)',
    summary:
      'مخطط كنتوري رقمي بفاصل كنتوري ٢ متر يوضح مناسيب الأرض ومساحات التسوية والفائض.',
    details: [
      { label: 'الفاصل الكنتوري', value: '٢ متر' },
      { label: 'نطاق التغطية', value: 'كامل حدود قطعة الأرض المستهدفة' },
      { label: 'صيغة العرض', value: 'مخطط رقمي محفوظ بصيغة PDF' },
    ],
  },
  'الرفع_المساحي_الطبوغرافي_XYZ.pdf': {
    category: 'رفع مساحي طبوغرافي (X, Y, Z)',
    summary:
      'بيانات الرفع المساحي الطبوغرافي للنقاط المرصودة داخل قطعة الأرض شاملة الإحداثيات والمناسيب.',
    details: [
      { label: 'الحقول المشمولة', value: 'رقم النقطة والإحداثيات والمنسوب (X, Y, Z)' },
      { label: 'تغطية الرصد', value: 'كامل المساحة المطلوب تسويتها' },
      { label: 'صيغة الملف', value: 'مستند PDF منظم للعرض والطباعة' },
    ],
  },
  'بيانات_UTM_SANSRS.pdf': {
    category: 'بيانات الإحداثيات (UTM / SANSRS)',
    summary:
      'جدول الإحداثيات المعتمدة بنظام الإسقاط العالمي UTM والمرجع المكاني الوطني SANSRS.',
    details: [
      { label: 'النظام الإحداثي', value: 'UTM — SANSRS (ITRF2014)' },
      { label: 'الاستخدام', value: 'تثبيت حدود الموقع ومطابقة السجل الزراعي' },
      { label: 'صيغة الملف', value: 'مستند PDF معتمد' },
    ],
  },
  'نموذج_سطحي_رقمي_TIN.pdf': {
    category: 'نموذج سطحي رقمي (TIN)',
    summary:
      'تمثيل الشبكة المثلثية غير المنتظمة (TIN) لسطح الأرض الطبيعي والتصميمي لكامل الموقع.',
    details: [
      { label: 'نوع النموذج', value: 'Triangulated Irregular Network (TIN)' },
      { label: 'الغرض', value: 'حساب كميات التسوية وتدقيق الانحدارات' },
      { label: 'صيغة الملف', value: 'ملف PDF جاهز للمعاينة' },
    ],
  },
  'Ground_Level.pdf': {
    category: 'بيانات المنسوب التصميمي المقترح',
    summary:
      'مستند بيانات المنسوب التصميمي المقترح المتضمن حقول (ID, X, Y, Z, D) للموقع.',
    details: [
      { label: 'الحقول المعتمدة', value: 'ID, X, Y, Z, D' },
      { label: 'المرجع المرتبط', value: 'Ground Level — بيانات المناسيب التصميمية' },
      { label: 'صيغة الملف', value: 'ملف PDF جاهز للمعاينة' },
    ],
  },
  'أرصاد_حدود_الأرض.pdf': {
    category: 'أرصاد حدود الأرض والنقاط الداخلية',
    summary:
      'ملخص الأرصاد المساحية لحدود قطعة الأرض والأرصاد الداخلية المستخدمة في حساب كميات الحفر والردم.',
    details: [
      { label: 'نقاط الحدود', value: 'أرصاد الزوايا والحدود المحيطية للأرض' },
      { label: 'الأرصاد الداخلية', value: 'شبكة نقاط داخلية لحساب الحفر والردم' },
      { label: 'حالة المطابقة', value: 'مكتمل ومرفق بصيغة PDF' },
    ],
  },
};

export function createDefaultMandatoryAttachments(): Record<
  string,
  Attachment | null
> {
  const result: Record<string, Attachment | null> = {};
  for (const item of MANDATORY_ATTACHMENT_ITEMS) {
    const template = DEFAULT_ATTACHMENT_TEMPLATES[item.key];
    result[item.key] = {
      name: template?.name ?? `${item.key}.pdf`,
      size: template?.size ?? 163840,
      type: 'application/pdf',
      dataUrl: SAMPLE_PDF_DATA_URL,
      description: item.label,
    };
  }
  return result;
}

export function getMandatoryAttachmentLabel(
  item: MandatoryAttachmentItem,
  applicantRole?: string,
  ownershipDocType?: string,
): string {
  if (item.key === 'titleDeed' && ownershipDocType) {
    return getOwnershipDocTypeLabel(applicantRole ?? 'مالك', ownershipDocType);
  }
  return item.label;
}

export const MANDATORY_ATTACHMENT_ITEMS: MandatoryAttachmentItem[] = [
  {
    key: 'titleDeed',
    label: 'صك الملكية',
  },
  {
    key: 'supervisionContract',
    label: 'عقد الإشراف',
  },
  {
    key: 'engineeringLicense',
    label: 'ارفاق ترخيص المكتب الهندسي',
  },
  {
    key: 'cutFillReport',
    label:
      'تقرير تفصيلي يوضح حساب كميات الحفر والردم والفائض من التربة المراد نقلها',
  },
  {
    key: 'contourPlan',
    label:
      'مخطط كنتوري رقمي بفاصل كنتوري (٢ م) يوضح مساحات اعمال التسوية والفائض',
  },
  {
    key: 'topographicSurvey',
    label: 'رفع مساحي طبوغرافي لقطعة الأرض بنقاط (X,Y,Z)',
  },
  {
    key: 'utmSansrsData',
    label:
      'البيانات بنظام الاحداثيات (UTM) والمرجع المكاني المعتمد (SANSRS)',
  },
  {
    key: 'tinModel',
    label: 'نموذج سطحي رقمي (TIN) لكامل الموقع',
  },
  {
    key: 'groundLevelShp',
    label:
      'عمود خاص بقيمة المنسوب التصميمي المقترح ، (ID,X,Y,Z,D) وتسمية الملف بـ (Ground Level. Shp)',
  },
  {
    key: 'boundaryShapefile',
    label:
      'ملف (shapefile)، يتضمن الأرصاد لحدود الأرض والأرصاد التي تم رصدها داخل الأرض لحساب كميات الحفر والردم',
  },
];
