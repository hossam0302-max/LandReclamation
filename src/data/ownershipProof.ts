export interface OwnershipOption {
  value: string;
  label: string;
}

export const APPLICANT_ROLE_OPTIONS: OwnershipOption[] = [
  { value: 'مالك', label: 'مالك المزرعة الأصلي بموجب صك ملكية' },
  {
    value: 'وريث مفوض',
    label: 'أحد الورثة بموجب صك حصر ورثة ووكالة شرعية سارية',
  },
  {
    value: 'مستأجر / حائز',
    label: 'مستأجر بموجب عقد إيجار زراعي موثق',
  },
  {
    value: 'مستثمر',
    label: 'مستثمر بموجب عقد استثمار وتشغيل زراعي معتمد',
  },
];

export const ROLE_DOC_MAPPING: Record<string, OwnershipOption[]> = {
  مالك: [
    { value: 'صك ملكية إلكتروني', label: 'صك ملكية إلكتروني (وزارة العدل)' },
    { value: 'حجة استحكام مستوفية', label: 'حجة استحكام نظامية مستوفية' },
  ],
  'وريث مفوض': [
    {
      value: 'صك حصر ورثة مشفوع بوكالة شرعية سارية',
      label: 'صك حصر ورثة مشفوع بوكالة شرعية سارية للمفوض',
    },
    {
      value: 'صك ملكية إلكتروني مع وكالة شرعية',
      label: 'صك ملكية إلكتروني باسم المورث مع وكالة شرعية',
    },
  ],
  'مستأجر / حائز': [
    {
      value: 'عقد إيجار زراعي موثق',
      label: 'عقد إيجار زراعي موثق',
    },
    {
      value: 'عقد إيجار زراعي حكومي معتمد',
      label: 'عقد إيجار زراعي حكومي معتمد',
    },
  ],
  مستثمر: [
    {
      value: 'عقد استثمار وتشغيل زراعي معتمد',
      label: 'عقد استثمار وتشغيل زراعي معتمد',
    },
    {
      value: 'عقد امتياز زراعي من جهة حكومية أو وقفية',
      label: 'عقد امتياز زراعي من جهة حكومية أو وقفية',
    },
  ],
};

export const ROLE_HINTS: Record<string, string> = {
  مالك: 'بصفتك مالك المزرعة، يرجى إدخال رقم صك الملكية الإلكتروني الصادر من وزارة العدل وإرفاق نسخة منه (في صفحة المرفقات).',
  'وريث مفوض':
    'بصفتك وكيلاً أو وريثاً مفوضاً، يرجى إدخال رقم صك حصر الورثة مشفوعاً بالوكالة الشرعية الصادرة من وزارة العدل وإرفاق نسخة منها (في صفحة المرفقات).',
  'مستأجر / حائز':
    'بصفتك مستأجراً للمزرعة، يرجى إدخال رقم عقد الإيجار الزراعي الموثق وإرفاق نسخته (في صفحة المرفقات).',
  مستثمر:
    'بصفتك مستثمراً أو مشغلاً، يرجى إدخال رقم عقد الاستثمار والتشغيل الزراعي المعتمد وإرفاق نسخة من العقد (في صفحة المرفقات).',
};

export function getDocsForApplicantRole(role: string): OwnershipOption[] {
  return ROLE_DOC_MAPPING[role] ?? ROLE_DOC_MAPPING['مالك'];
}

export function getApplicantRoleLabel(role: string): string {
  return (
    APPLICANT_ROLE_OPTIONS.find((item) => item.value === role)?.label ?? role
  );
}

export function getOwnershipDocTypeLabel(
  role: string,
  docType: string,
): string {
  const docs = getDocsForApplicantRole(role);
  return docs.find((item) => item.value === docType)?.label ?? docType;
}
