import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  FilePenLine,
  Info,
  MapPin,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ActionModal } from '../components/ActionModal';
import { CustomSelect } from '../components/CustomSelect';
import { DatePickerField } from '../components/DatePickerField';
import { MultiSelectCropsField } from '../components/MultiSelectCropsField';
import { SearchableSelectField } from '../components/SearchableSelectField';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { AGRICULTURAL_RECORDS } from '../data/agriculturalRecords';
import {
  CROP_VARIETIES,
  formatSelectedCrops,
  parseSelectedCrops,
} from '../data/crops';
import {
  createDefaultMandatoryAttachments,
  getMandatoryAttachmentLabel,
  MANDATORY_ATTACHMENT_ITEMS,
} from '../data/mandatoryAttachments';
import {
  APPLICANT_ROLE_OPTIONS,
  getApplicantRoleLabel,
  getDocsForApplicantRole,
  getOwnershipDocTypeLabel,
  ROLE_HINTS,
} from '../data/ownershipProof';
import type {
  Attachment,
  IrrigationSource,
  ReclamationRequest,
  RequestFormData,
} from '../types';
import { openAttachmentInNewTab } from '../utils/attachmentPreview';
import {
  formatArea,
  formatFileSize,
  isBeneficiaryReadOnlyRequest,
} from '../utils/status';

const MANDATORY_ACCEPTED = '.pdf,application/pdf';

const IRRIGATION_OPTIONS: IrrigationSource[] = [
  'آبار جوفية',
  'شبكة حكومية',
  'مياه أمطار',
  'أخرى',
];

const CURRENT_USE_OPTIONS: string[] = [
  'أرض بور غير مستصلحة',
  'أرض غير مستغلة',
  'أجزاء مزروعة جزئياً',
  'أراضي صحراوية',
  'أرض صحراوية قابلة للاستصلاح',
  'أراضي زراعية متوقفة',
  'أراضٍ زراعية جزئياً مستصلحة',
  'أراضٍ زراعية متفرقة',
  'أراضٍ سهلية',
  'أراضٍ جبلية غير مستصلحة',
  'أراضٍ ساحلية غير مستغلة',
  'أرض رملية / كثبان رملية',
  'أرض صخرية / وعرة',
];

const SOIL_TYPE_OPTIONS: string[] = [
  'تربة رملية',
  'تربة طينية',
  'تربة طميية (غرينية)',
  'تربة طينية رملية',
  'تربة جيرية (كلسية)',
  'تربة ملحية',
  'تربة صخرية / حصوية',
  'تربة مختلطة',
  'تربة خصبة (دبالية)',
  'أخرى',
];

const emptyForm = (defaults?: Partial<RequestFormData>): RequestFormData => ({
  fullName: '',
  nationalId: '',
  mobile: '',
  email: '',
  address: '',
  landLocation: '',
  deedNumber: '',
  applicantRole: 'مالك',
  ownershipDocType: 'صك ملكية إلكتروني',
  ownershipDocNumber: '',
  ownershipDocDate: '',
  agriculturalRecordId: '',
  agriculturalRecordNumber: '',
  area: '',
  coordinates: '',
  soilType: '',
  currentUse: '',
  purposeAccepted: false,
  reclamationPlan: '',
  levelingArea: '',
  plannedCrops: '',
  irrigationSources: [],
  irrigationOther: '',
  attachmentDescription: '',
  surveyReport: null,
  requiredAttachments: createDefaultMandatoryAttachments(),
  commitmentsAccepted: false,
  ...defaults,
});

function inferIrrigationFromWaterSource(waterSource: string): {
  sources: IrrigationSource[];
  other: string;
} {
  const trimmed = waterSource.trim();
  if (!trimmed) return { sources: [], other: '' };

  const sources: IrrigationSource[] = [];
  if (trimmed.includes('بئر') || trimmed.includes('آبار')) {
    sources.push('آبار جوفية');
  }
  if (trimmed.includes('شبكة')) {
    sources.push('شبكة حكومية');
  }
  if (trimmed.includes('أمطار')) {
    sources.push('مياه أمطار');
  }
  if (sources.length === 0 || trimmed.includes('أخرى')) {
    if (!sources.includes('أخرى')) sources.push('أخرى');
    return { sources, other: trimmed };
  }
  return { sources, other: '' };
}

function resolveAgriculturalRecord(request: ReclamationRequest) {
  if (request.agriculturalRecordId) {
    const byId = AGRICULTURAL_RECORDS.find(
      (r) => r.id === request.agriculturalRecordId,
    );
    if (byId) return byId;
  }

  if (request.agriculturalRecordNumber) {
    const byNumber = AGRICULTURAL_RECORDS.find(
      (r) => r.recordNumber === request.agriculturalRecordNumber,
    );
    if (byNumber) return byNumber;
  }

  return (
    AGRICULTURAL_RECORDS.find(
      (r) =>
        r.region === request.region &&
        r.governorate === request.governorate &&
        (r.deedNumber === request.deedNumber ||
          r.siteName === request.siteName ||
          r.farmName === request.siteName),
    ) ??
    AGRICULTURAL_RECORDS.find(
      (r) =>
        r.region === request.region && r.governorate === request.governorate,
    ) ??
    AGRICULTURAL_RECORDS.find(
      (r) =>
        r.latitude === request.latitude &&
        r.longitude === request.longitude,
    ) ??
    null
  );
}

function formFromRequest(request: ReclamationRequest): RequestFormData {
  const isSubmitted = request.status !== 'draft';
  const record = resolveAgriculturalRecord(request);
  const inferred = request.irrigationSources?.length
    ? {
        sources: request.irrigationSources,
        other: request.irrigationOther ?? '',
      }
    : inferIrrigationFromWaterSource(request.waterSource);

  const areaInSqm =
    request.area > 0
      ? request.areaUnit === 'hectare'
        ? String(request.area * 10000)
        : String(request.area)
      : '';

  const surveyReport = request.surveyReport ?? null;

  return emptyForm({
    fullName: request.fullName,
    nationalId: request.nationalId,
    mobile: request.mobile,
    email: request.email,
    address:
      request.address ??
      [request.region, request.governorate].filter(Boolean).join(' — '),
    landLocation:
      request.siteName ||
      [request.region, request.governorate].filter(Boolean).join(' — '),
    deedNumber: request.deedNumber,
    applicantRole: request.applicantRole ?? 'مالك',
    ownershipDocType:
      request.ownershipDocType ??
      getDocsForApplicantRole(request.applicantRole ?? 'مالك')[0]?.value ??
      'صك ملكية إلكتروني',
    ownershipDocNumber: request.ownershipDocNumber ?? request.deedNumber ?? '',
    ownershipDocDate: request.ownershipDocDate ?? '',
    agriculturalRecordId: record?.id ?? request.agriculturalRecordId ?? '',
    agriculturalRecordNumber:
      request.agriculturalRecordNumber ?? record?.recordNumber ?? '',
    area: areaInSqm,
    coordinates:
      request.coordinates ??
      [request.latitude, request.longitude].filter(Boolean).join(' ، '),
    soilType: request.soilType ?? '',
    currentUse: request.currentUse,
    purposeAccepted: request.purposeAccepted ?? isSubmitted,
    reclamationPlan: request.reclamationPlan,
    levelingArea: request.levelingArea ?? '',
    plannedCrops: request.plannedCrops ?? '',
    irrigationSources: inferred.sources,
    irrigationOther: inferred.other,
    attachmentDescription:
      request.attachmentDescription || surveyReport?.description || '',
    surveyReport,
    requiredAttachments:
      request.requiredAttachments &&
      Object.keys(request.requiredAttachments).length > 0
        ? request.requiredAttachments
        : createDefaultMandatoryAttachments(),
    commitmentsAccepted: request.commitmentsAccepted ?? isSubmitted,
  });
}

type FormTab = 'details' | 'ownership_request' | 'attachments' | 'actions';

const FORM_TAB_ORDER: FormTab[] = [
  'details',
  'ownership_request',
  'attachments',
  'actions',
];

const OWNERSHIP_REQUEST_ERROR_KEYS = new Set<string>([
  'applicantRole',
  'ownershipDocType',
  'ownershipDocNumber',
  'ownershipDocDate',
  'soilType',
  'currentUse',
  'reclamationPlan',
  'levelingArea',
  'plannedCrops',
  'irrigationSources',
  'irrigationOther',
]);

type FormErrors = Partial<Record<keyof RequestFormData, string>> & {
  requiredAttachmentKeys?: Record<string, string>;
};

function validate(data: RequestFormData): FormErrors {
  const errors: FormErrors = {};

  if (!data.agriculturalRecordId) {
    errors.agriculturalRecordId = 'يجب اختيار سجل زراعي';
  }

  const requiredText: (keyof RequestFormData)[] = [
    'fullName',
    'nationalId',
    'mobile',
    'email',
    'address',
    'applicantRole',
    'ownershipDocType',
    'ownershipDocNumber',
    'ownershipDocDate',
    'soilType',
    'currentUse',
    'reclamationPlan',
    'levelingArea',
    'plannedCrops',
  ];

  for (const key of requiredText) {
    if (!String(data[key] ?? '').trim()) {
      errors[key] = 'هذا الحقل إلزامي';
    }
  }

  if (data.irrigationSources.length === 0) {
    errors.irrigationSources = 'يجب اختيار مصدر ري واحد على الأقل';
  }
  if (
    data.irrigationSources.includes('أخرى') &&
    !data.irrigationOther.trim()
  ) {
    errors.irrigationOther = 'يرجى تحديد مصدر الري الآخر';
  }

  const missingRequired: Record<string, string> = {};
  for (const item of MANDATORY_ATTACHMENT_ITEMS) {
    if (!data.requiredAttachments[item.key]) {
      missingRequired[item.key] = 'هذا المرفق إجباري';
    }
  }
  if (Object.keys(missingRequired).length > 0) {
    errors.requiredAttachmentKeys = missingRequired;
  }

  if (!data.commitmentsAccepted) {
    errors.commitmentsAccepted =
      'يجب الموافقة على التعهدات والالتزامات قبل إرسال الطلب';
  }

  return errors;
}

interface MissingItemGroup {
  tab: FormTab;
  tabLabel: string;
  items: string[];
}

const DETAILS_FIELD_LABELS: Array<{ key: keyof RequestFormData; label: string }> = [
  { key: 'agriculturalRecordId', label: 'السجلات الزراعية' },
  { key: 'fullName', label: 'الاسم الكامل' },
  { key: 'nationalId', label: 'رقم الهوية' },
  { key: 'mobile', label: 'رقم الجوال' },
  { key: 'email', label: 'البريد الإلكتروني' },
  { key: 'address', label: 'العنوان' },
];

const OWNERSHIP_FIELD_LABELS: Array<{
  key: keyof RequestFormData;
  label: string;
}> = [
  { key: 'applicantRole', label: 'صفة مقدم الطلب' },
  { key: 'ownershipDocType', label: 'نوع وثيقة الإثبات المناسبة' },
  { key: 'ownershipDocNumber', label: 'رقم الوثيقة / الصك / العقد' },
  { key: 'ownershipDocDate', label: 'تاريخ إصدار الوثيقة' },
  { key: 'soilType', label: 'نوع التربة' },
  { key: 'currentUse', label: 'الاستخدام الحالي للأرض' },
  { key: 'reclamationPlan', label: 'خطة الاستصلاح' },
  { key: 'levelingArea', label: 'المساحة المطلوب تسويتها (م²)' },
  { key: 'plannedCrops', label: 'أصناف المحاصيل المخطط زراعتها' },
  { key: 'irrigationSources', label: 'مصدر الري' },
  { key: 'irrigationOther', label: 'تحديد مصدر الري الآخر' },
];

function buildMissingItemGroups(
  data: RequestFormData,
  errors: FormErrors,
): MissingItemGroup[] {
  const groups: MissingItemGroup[] = [];

  const detailsItems = DETAILS_FIELD_LABELS.filter(({ key }) =>
    Boolean(errors[key]),
  ).map(({ label }) => label);
  if (detailsItems.length > 0) {
    groups.push({
      tab: 'details',
      tabLabel: 'بيانات المستفيد ، السجل الزراعي',
      items: detailsItems,
    });
  }

  const ownershipItems = OWNERSHIP_FIELD_LABELS.filter(({ key }) =>
    Boolean(errors[key]),
  ).map(({ label }) => label);
  if (ownershipItems.length > 0) {
    groups.push({
      tab: 'ownership_request',
      tabLabel: 'الملكية وبيانات الطلب',
      items: ownershipItems,
    });
  }

  const attachmentItems: string[] = [];
  if (errors.requiredAttachmentKeys) {
    for (const item of MANDATORY_ATTACHMENT_ITEMS) {
      if (errors.requiredAttachmentKeys[item.key]) {
        attachmentItems.push(
          getMandatoryAttachmentLabel(
            item,
            data.applicantRole,
            data.ownershipDocType,
          ),
        );
      }
    }
  }
  if (attachmentItems.length > 0) {
    groups.push({
      tab: 'attachments',
      tabLabel: 'المرفقات',
      items: attachmentItems,
    });
  }

  if (errors.commitmentsAccepted) {
    groups.push({
      tab: 'actions',
      tabLabel: 'عرض الطلب',
      items: ['الإقرار والموافقة على جميع التعهدات والالتزامات'],
    });
  }

  return groups;
}

export function RequestFormPage({ readOnly = false }: { readOnly?: boolean }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    currentUser,
    requests,
    createRequest,
    saveDraft,
    updateReturnedRequest,
  } = useApp();
  const mandatoryFileRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const farmMapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapScrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (mapScrollTimerRef.current !== null) {
        window.clearTimeout(mapScrollTimerRef.current);
      }
    };
  }, []);

  const editing = useMemo(() => {
    if (!id) return null;
    return requests.find((r) => r.id === id) ?? null;
  }, [id, requests]);

  const [form, setForm] = useState<RequestFormData>(() => {
    if (editing) return formFromRequest(editing);
    return emptyForm({
      fullName: currentUser?.name ?? '',
      nationalId: currentUser?.nationalId ?? '',
      mobile: currentUser?.mobile ?? '',
      email: currentUser?.email ?? '',
    });
  });

  useEffect(() => {
    if (!editing) return;
    setForm(formFromRequest(editing));
  }, [editing?.id]);

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitPopup, setSubmitPopup] = useState<{
    requestNumber: string;
    fullName: string;
    isEdit: boolean;
    fromDraft: boolean;
  } | null>(null);
  const [showDraftPopup, setShowDraftPopup] = useState(false);
  const [showResubmitConfirm, setShowResubmitConfirm] = useState(false);
  const [missingItemsModal, setMissingItemsModal] = useState<
    MissingItemGroup[] | null
  >(null);
  const [formTab, setFormTab] = useState<FormTab>('details');

  const switchFormTab = (tab: FormTab) => {
    setFormTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    setFormTab('details');
  }, [editing?.id]);

  const selectedRecord = useMemo(
    () =>
      AGRICULTURAL_RECORDS.find((r) => r.id === form.agriculturalRecordId) ??
      null,
    [form.agriculturalRecordId],
  );

  useEffect(() => {
    if (!submitPopup) return;
    const timer = window.setTimeout(() => {
      setSubmitPopup(null);
      if (submitPopup.isEdit && editing) {
        navigate(`/requests/${editing.id}`);
      } else {
        navigate('/app');
      }
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [submitPopup, editing, navigate]);

  useEffect(() => {
    if (!showDraftPopup) return;
    const timer = window.setTimeout(() => {
      setShowDraftPopup(false);
      navigate('/app');
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [showDraftPopup, navigate]);

  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role !== 'beneficiary') return <Navigate to="/app" replace />;
  if (readOnly) {
    if (!editing || !isBeneficiaryReadOnlyRequest(editing.status)) {
      return <Navigate to="/app" replace />;
    }
  } else if (
    id &&
    !submitPopup &&
    (!editing ||
      (editing.status !== 'returned_to_beneficiary' &&
        editing.status !== 'draft'))
  ) {
    return <Navigate to="/app" replace />;
  }

  const isDraft = editing?.status === 'draft';

  const setField = <K extends keyof RequestFormData>(
    key: K,
    value: RequestFormData[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const applyAgriculturalRecord = (recordId: string) => {
    const record = AGRICULTURAL_RECORDS.find((r) => r.id === recordId);
    if (!record) {
      setForm((prev) => ({
        ...prev,
        agriculturalRecordId: '',
        agriculturalRecordNumber: '',
        address: '',
      }));
      return;
    }

    const inferred = inferIrrigationFromWaterSource(record.waterSource);
    const areaInSqm =
      record.areaUnit === 'hectare'
        ? String(record.area * 10000)
        : String(record.area);

    setForm((prev) => ({
      ...prev,
      agriculturalRecordId: record.id,
      agriculturalRecordNumber: record.recordNumber,
      address: `${record.region} — ${record.governorate}`,
      landLocation: record.siteName,
      deedNumber: record.deedNumber,
      area: areaInSqm,
      coordinates: `${record.latitude} ، ${record.longitude}`,
      currentUse: record.currentUse,
      reclamationPlan: `استصلاح مزرعة «${record.farmName}» وزراعة ${record.cropType} وفق الخطة المعتمدة.`,
      irrigationSources: inferred.sources,
      irrigationOther: inferred.other,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.agriculturalRecordId;
      delete next.agriculturalRecordNumber;
      delete next.address;
      return next;
    });

    // إزاحة الصفحة بسلاسة لإظهار الخريطة كاملة بعد إغلاق القائمة المنسدلة
    if (mapScrollTimerRef.current !== null) {
      window.clearTimeout(mapScrollTimerRef.current);
    }
    mapScrollTimerRef.current = window.setTimeout(() => {
      mapScrollTimerRef.current = null;
      const target = farmMapContainerRef.current;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const offset = Math.max(24, (window.innerHeight - rect.height) / 2);
      window.scrollTo({
        top: Math.max(0, rect.top + window.scrollY - offset),
        behavior: 'smooth',
      });
    }, 80);
  };

  const onApplicantRoleChanged = (role: string) => {
    if (readOnly) return;
    const docs = getDocsForApplicantRole(role);
    const firstDoc = docs[0]?.value ?? '';
    setForm((prev) => ({
      ...prev,
      applicantRole: role,
      ownershipDocType: firstDoc,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.applicantRole;
      delete next.ownershipDocType;
      return next;
    });
  };

  const selectIrrigationSource = (value: string) => {
    if (readOnly) return;
    const nextSources: IrrigationSource[] = value
      ? [value as IrrigationSource]
      : [];
    setForm((prev) => ({
      ...prev,
      irrigationSources: nextSources,
      irrigationOther: value === 'أخرى' ? prev.irrigationOther : '',
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.irrigationSources;
      delete next.irrigationOther;
      return next;
    });
  };

  const handleMandatoryAttachment = (
    key: string,
    label: string,
    file: File | undefined,
  ) => {
    if (!file || readOnly) return;
    const isPdfFile =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');
    if (!isPdfFile) {
      setErrors((prev) => ({
        ...prev,
        requiredAttachmentKeys: {
          ...prev.requiredAttachmentKeys,
          [key]: 'يرجى إرفاق ملف بصيغة PDF فقط',
        },
      }));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert('حجم الملف يجب ألا يتجاوز 10 ميجابايت');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const attachment: Attachment = {
        name: file.name,
        size: file.size,
        type: 'application/pdf',
        dataUrl: String(reader.result),
        description: label,
      };
      setForm((prev) => ({
        ...prev,
        requiredAttachments: {
          ...prev.requiredAttachments,
          [key]: attachment,
        },
      }));
      setErrors((prev) => {
        if (!prev.requiredAttachmentKeys?.[key]) return prev;
        const nextKeys = { ...prev.requiredAttachmentKeys };
        delete nextKeys[key];
        const next = { ...prev };
        if (Object.keys(nextKeys).length === 0) {
          delete next.requiredAttachmentKeys;
        } else {
          next.requiredAttachmentKeys = nextKeys;
        }
        return next;
      });
    };
    reader.readAsDataURL(file);
  };

  const removeMandatoryAttachment = (key: string) => {
    if (readOnly) return;
    setForm((prev) => ({
      ...prev,
      requiredAttachments: {
        ...prev.requiredAttachments,
        [key]: null,
      },
    }));
  };

  const submitValidatedRequest = () => {
    if (editing) {
      updateReturnedRequest(editing.id, form);
      setShowResubmitConfirm(false);
      setSubmitPopup({
        requestNumber: editing.requestNumber,
        fullName: form.fullName,
        isEdit: true,
        fromDraft: editing.status === 'draft',
      });
      return;
    }

    const number = createRequest(form);
    setSubmitPopup({
      requestNumber: number,
      fullName: form.fullName,
      isEdit: false,
      fromDraft: false,
    });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly || formTab !== 'actions') return;
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      const groups = buildMissingItemGroups(form, nextErrors);
      setMissingItemsModal(groups);
      return;
    }

    if (editing) {
      setShowResubmitConfirm(true);
      return;
    }

    submitValidatedRequest();
  };

  const onSaveDraft = () => {
    saveDraft(form);
    setShowDraftPopup(true);
  };

  const fieldClass = (key: keyof RequestFormData) =>
    `w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 ${
      errors[key]
        ? 'border-red-300 focus:border-red-400'
        : 'border-border focus:border-primary'
    }`;

  const lockedFieldClass =
    'w-full cursor-not-allowed rounded-lg border border-border bg-slate-50 px-3 py-2.5 text-sm text-slate-700';

  const editableClass = (key: keyof RequestFormData) =>
    readOnly ? lockedFieldClass : fieldClass(key);

  const hasAttachmentErrors = Boolean(
    errors.requiredAttachmentKeys &&
      Object.keys(errors.requiredAttachmentKeys).length > 0,
  );
  const hasOwnershipRequestErrors = Object.keys(errors).some((key) =>
    OWNERSHIP_REQUEST_ERROR_KEYS.has(key),
  );
  const hasDetailsErrors = Object.keys(errors).some(
    (key) =>
      key !== 'requiredAttachmentKeys' &&
      key !== 'commitmentsAccepted' &&
      !OWNERSHIP_REQUEST_ERROR_KEYS.has(key),
  );
  const isOwnershipRequestNextBlocked =
    !form.currentUse.trim() ||
    parseSelectedCrops(form.plannedCrops).length === 0 ||
    form.irrigationSources.length === 0 ||
    (form.irrigationSources.includes('أخرى') && !form.irrigationOther.trim());

  const currentTabIndex = FORM_TAB_ORDER.indexOf(formTab);

  const tabButtonClass = (tab: FormTab) =>
    `inline-flex items-center gap-2 rounded-t-lg px-4 py-2.5 text-sm font-extrabold transition ${
      formTab === tab
        ? 'bg-emerald-500 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
    }`;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <ActionModal
        open={showResubmitConfirm}
        title={isDraft ? 'تأكيد إرسال الطلب' : 'تأكيد إعادة إرسال الطلب'}
        description={
          isDraft
            ? 'هل أنت متأكد من إرسال الطلب إلى موظف الفرع؟'
            : 'هل أنت متأكد من إعادة إرسال الطلب بعد استكمال الملاحظات؟'
        }
        confirmLabel="نعم"
        cancelLabel="لا"
        onClose={() => setShowResubmitConfirm(false)}
        onConfirm={() => submitValidatedRequest()}
      />

      {missingItemsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="missing-items-modal-title"
        >
          <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-red-100 bg-red-50/70 px-5 py-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="missing-items-modal-title"
                    className="text-base font-extrabold text-slate-900"
                  >
                    لا يمكن إرسال الطلب لوجود نواقص
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    يرجى استكمال جميع الحقول والمرفقات المطلوبة التالية قبل
                    إرسال الطلب:
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setMissingItemsModal(null)}
                className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-red-100/70 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto p-5">
              {missingItemsModal.map((group) => (
                <div
                  key={group.tab}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-red-100 px-2 text-xs font-extrabold text-red-700">
                        {group.items.length}
                      </span>
                      <h4 className="text-sm font-extrabold text-slate-800">
                        {group.tabLabel}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMissingItemsModal(null);
                        switchFormTab(group.tab);
                      }}
                      className="cursor-pointer rounded-lg border border-primary/30 bg-white px-3 py-1 text-xs font-bold text-primary transition hover:bg-primary-light"
                    >
                      الانتقال للتبويب
                    </button>
                  </div>
                  <ul className="mt-2.5 list-disc space-y-1.5 pr-5 text-xs font-semibold leading-5 text-slate-700">
                    {group.items.map((itemLabel) => (
                      <li key={itemLabel}>{itemLabel}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-slate-50 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setMissingItemsModal(null)}
                className="cursor-pointer rounded-lg border border-border bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => {
                  const firstTab = missingItemsModal[0]?.tab;
                  setMissingItemsModal(null);
                  if (firstTab) switchFormTab(firstTab);
                }}
                className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white transition hover:bg-primary-dark"
              >
                الانتقال إلى أول نقص
              </button>
            </div>
          </div>
        </div>
      )}

      {submitPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary-light text-primary">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-800">
              {submitPopup.isEdit && !submitPopup.fromDraft
                ? 'تم إعادة إرسال الطلب بنجاح'
                : 'تم إرسال الطلب بنجاح'}
            </h3>
            <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface px-4 py-3 text-right">
              <div>
                <p className="text-xs text-slate-500">رقم الطلب</p>
                <p className="text-base font-extrabold text-primary">
                  {submitPopup.requestNumber}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">اسم مقدم الطلب</p>
                <p className="text-base font-bold text-slate-800">
                  {submitPopup.fullName}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDraftPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <FilePenLine className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-800">
              تم حفظ الطلب كمسودة
            </h3>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              يمكنك الرجوع لاحقاً واستكمال بيانات الطلب من قائمة طلباتك
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        {editing ? (
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-extrabold text-slate-800">
              {editing.requestNumber}
            </h2>
            <StatusBadge status={editing.status} forBeneficiary />
          </div>
        ) : (
          <h2 className="text-2xl font-extrabold text-slate-800">
            نموذج طلب تسوية واستصلاح الأراضي الزراعية
          </h2>
        )}
        <Link
          to="/app"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-primary-dark"
        >
          <ArrowRight className="h-4 w-4" />
          رجوع
        </Link>
      </div>

      {editing?.returnReason && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-bold">سبب الإرجاع</p>
          <p className="mt-1 leading-6">{editing.returnReason}</p>
        </div>
      )}

      <form
        onSubmit={onSubmit}
        className="space-y-6 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap gap-2 border-b border-border pb-0">
          <button
            type="button"
            onClick={() => switchFormTab('details')}
            className={tabButtonClass('details')}
          >
            <span>بيانات المستفيد ، السجل الزراعي</span>
            {hasDetailsErrors && (
              <span className="h-2 w-2 rounded-full bg-red-500 ring-1 ring-white" />
            )}
          </button>
          <button
            type="button"
            onClick={() => switchFormTab('ownership_request')}
            className={tabButtonClass('ownership_request')}
          >
            <span>الملكية وبيانات الطلب</span>
            {hasOwnershipRequestErrors && (
              <span className="h-2 w-2 rounded-full bg-red-500 ring-1 ring-white" />
            )}
          </button>
          <button
            type="button"
            onClick={() => switchFormTab('attachments')}
            className={tabButtonClass('attachments')}
          >
            <span>المرفقات</span>
            {hasAttachmentErrors && (
              <span className="h-2 w-2 rounded-full bg-red-500 ring-1 ring-white" />
            )}
          </button>
          <button
            type="button"
            onClick={() => switchFormTab('actions')}
            className={tabButtonClass('actions')}
          >
            <span>عرض الطلب</span>
          </button>
        </div>

        {formTab === 'details' && (
          <>
            {/* بيانات المتقدم */}
            <section className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                الاسم الكامل *
              </label>
              <input
                className={lockedFieldClass}
                value={form.fullName}
                disabled
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                رقم الهوية *
              </label>
              <input
                className={lockedFieldClass}
                value={form.nationalId}
                disabled
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                رقم الجوال *
              </label>
              <input
                className={lockedFieldClass}
                value={form.mobile}
                disabled
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                البريد الإلكتروني *
              </label>
              <input
                type="email"
                className={lockedFieldClass}
                value={form.email}
                disabled
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold">
                العنوان *
              </label>
              <input
                className={lockedFieldClass}
                value={form.address}
                readOnly
                disabled
                placeholder="يُعبأ تلقائياً عند اختيار السجل الزراعي"
              />
              {errors.address && (
                <p className="mt-1 text-xs text-red-600">{errors.address}</p>
              )}
            </div>
          </div>
        </section>

        {/* السجلات الزراعية */}
        <section className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              السجلات الزراعية *
            </label>
            <CustomSelect
              className={
                readOnly
                  ? lockedFieldClass
                  : `w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 ${
                      errors.agriculturalRecordId
                        ? 'border-red-300'
                        : 'border-border focus:border-primary'
                    }`
              }
              value={form.agriculturalRecordId}
              disabled={readOnly}
              onChange={applyAgriculturalRecord}
              options={[
                { value: '', label: 'اختر سجلاً زراعياً' },
                ...AGRICULTURAL_RECORDS.map((record) => ({
                  value: record.id,
                  label: `${record.recordNumber} — ${record.farmName}`,
                })),
              ]}
            />
            {errors.agriculturalRecordId && (
              <p className="mt-1 text-xs text-red-600">
                {errors.agriculturalRecordId}
              </p>
            )}
          </div>

          {selectedRecord && (
            <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-primary-light/40 p-4">
              <p className="mb-3 text-sm font-bold text-primary">
                بيانات المزرعة المرتبطة بالسجل
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <InfoItem label="اسم المزرعة" value={selectedRecord.farmName} />
                <InfoItem
                  label="رقم السجل"
                  value={selectedRecord.recordNumber}
                />
                <InfoItem label="المالك" value={selectedRecord.ownerName} />
                <InfoItem label="المنطقة" value={selectedRecord.region} />
                <InfoItem
                  label="المحافظة / المركز"
                  value={selectedRecord.governorate}
                />
                <InfoItem label="اسم الموقع" value={selectedRecord.siteName} />
                <InfoItem label="رقم الصك" value={selectedRecord.deedNumber} />
                <InfoItem
                  label="المساحة"
                  value={formatArea(
                    selectedRecord.area,
                    selectedRecord.areaUnit,
                  )}
                />
                <InfoItem
                  label="الإحداثيات"
                  value={`${selectedRecord.latitude} ، ${selectedRecord.longitude}`}
                />
                <InfoItem
                  label="الاستخدام الحالي"
                  value={selectedRecord.currentUse}
                />
                <InfoItem
                  label="مصدر المياه"
                  value={selectedRecord.waterSource}
                />
                <InfoItem label="نوع المحصول" value={selectedRecord.cropType} />
              </div>
              <div ref={farmMapContainerRef}>
                <FarmMapPanel
                  key={selectedRecord.id}
                  latitude={selectedRecord.latitude}
                  longitude={selectedRecord.longitude}
                  farmName={selectedRecord.farmName}
                />
              </div>
            </div>
          )}
        </section>
          </>
        )}

        {formTab === 'ownership_request' && (
          <>
            {/* إثبات الملكية أو الحيازة النظامية */}
            <section className="space-y-4">
              <h3 className="border-b border-border pb-2 text-lg font-bold text-primary">
                إثبات الملكية أو الحيازة النظامية
              </h3>

              <div className="space-y-4 rounded-xl border border-border bg-surface/60 p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      صفة مقدم الطلب <span className="text-red-600">*</span>
                    </label>
                    <CustomSelect
                      className={editableClass('applicantRole')}
                      value={form.applicantRole}
                      disabled={readOnly}
                      onChange={onApplicantRoleChanged}
                      options={APPLICANT_ROLE_OPTIONS.map((option) => ({
                        value: option.value,
                        label: option.label,
                      }))}
                    />
                    {errors.applicantRole && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.applicantRole}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      نوع وثيقة الإثبات المناسبة{' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <CustomSelect
                      className={editableClass('ownershipDocType')}
                      value={form.ownershipDocType}
                      disabled={readOnly}
                      onChange={(nextValue) =>
                        setField('ownershipDocType', nextValue)
                      }
                      options={getDocsForApplicantRole(form.applicantRole).map(
                        (doc) => ({
                          value: doc.value,
                          label: doc.label,
                        }),
                      )}
                    />
                    {errors.ownershipDocType && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.ownershipDocType}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                  <Info className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    {ROLE_HINTS[form.applicantRole] ?? ROLE_HINTS['مالك']}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      رقم الوثيقة / الصك / العقد{' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      className={`${editableClass('ownershipDocNumber')} text-left font-mono font-bold`}
                      value={form.ownershipDocNumber}
                      disabled={readOnly}
                      onChange={(e) =>
                        setField('ownershipDocNumber', e.target.value)
                      }
                      placeholder="مثال: 310123456789"
                    />
                    {errors.ownershipDocNumber && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.ownershipDocNumber}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      تاريخ إصدار الوثيقة <span className="text-red-600">*</span>
                    </label>
                    <DatePickerField
                      className={editableClass('ownershipDocDate')}
                      value={form.ownershipDocDate}
                      disabled={readOnly}
                      placeholder="اختر تاريخ إصدار الوثيقة"
                      ariaLabel="تاريخ إصدار الوثيقة"
                      onChange={(nextDate) =>
                        setField('ownershipDocDate', nextDate)
                      }
                    />
                    {errors.ownershipDocDate && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.ownershipDocDate}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </section>

        <section className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                نوع التربة *
              </label>
              <SearchableSelectField
                options={
                  form.soilType && !SOIL_TYPE_OPTIONS.includes(form.soilType)
                    ? [form.soilType, ...SOIL_TYPE_OPTIONS]
                    : SOIL_TYPE_OPTIONS
                }
                value={form.soilType}
                disabled={readOnly}
                hasError={Boolean(errors.soilType)}
                placeholder="اختر نوع التربة"
                emptyOptionLabel="اختر نوع التربة"
                searchPlaceholder="ابحث عن نوع التربة..."
                ariaLabel="بحث في أنواع التربة"
                onChange={(nextValue) => setField('soilType', nextValue)}
              />
              {errors.soilType && (
                <p className="mt-1 text-xs text-red-600">{errors.soilType}</p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                الحالة الراهنة *
              </label>
              <SearchableSelectField
                options={
                  form.currentUse &&
                  !CURRENT_USE_OPTIONS.includes(form.currentUse)
                    ? [form.currentUse, ...CURRENT_USE_OPTIONS]
                    : CURRENT_USE_OPTIONS
                }
                value={form.currentUse}
                disabled={readOnly}
                hasError={Boolean(errors.currentUse)}
                placeholder="اختر حالة"
                emptyOptionLabel="اختر حالة"
                searchPlaceholder="ابحث عن الحالة الراهنة..."
                ariaLabel="بحث في الحالة الراهنة للأرض"
                onChange={(nextValue) => setField('currentUse', nextValue)}
              />
              {errors.currentUse && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.currentUse}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* تفاصيل الاستصلاح والري */}
        <section className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              تفاصيل خطة الاستصلاح *
            </label>
            <textarea
              rows={3}
              className={editableClass('reclamationPlan')}
              value={form.reclamationPlan}
              disabled={readOnly}
              onChange={(e) => setField('reclamationPlan', e.target.value)}
              placeholder="أدخل تفاصيل خطة الاستصلاح"
            />
            {errors.reclamationPlan && (
              <p className="mt-1 text-xs text-red-600">
                {errors.reclamationPlan}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                مساحة الجزء المراد تسويته *
              </label>
              <div className="flex items-center gap-2">
                <input
                  className={editableClass('levelingArea')}
                  value={form.levelingArea}
                  disabled={readOnly}
                  onChange={(e) => setField('levelingArea', e.target.value)}
                  placeholder="أدخل المساحة"
                />
                <span className="shrink-0 text-sm font-semibold text-slate-600">
                  متر مربع
                </span>
              </div>
              {errors.levelingArea && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.levelingArea}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                مصدر الري *
              </label>
              <CustomSelect
                className={editableClass('irrigationSources')}
                value={form.irrigationSources[0] ?? ''}
                disabled={readOnly}
                onChange={selectIrrigationSource}
                options={[
                  { value: '', label: 'اختر مصدر الري' },
                  ...IRRIGATION_OPTIONS.map((option) => ({
                    value: option,
                    label: option,
                  })),
                ]}
              />
              {errors.irrigationSources && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.irrigationSources}
                </p>
              )}
            </div>
          </div>

          {form.irrigationSources.includes('أخرى') && (
            <div>
              <input
                className={editableClass('irrigationOther')}
                value={form.irrigationOther}
                disabled={readOnly}
                onChange={(e) => setField('irrigationOther', e.target.value)}
                placeholder="حدد مصدر الري الآخر"
              />
              {errors.irrigationOther && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.irrigationOther}
                </p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-semibold">
              أصناف المحاصيل *
            </label>
            <MultiSelectCropsField
              options={CROP_VARIETIES}
              selected={parseSelectedCrops(form.plannedCrops)}
              disabled={readOnly}
              hasError={Boolean(errors.plannedCrops)}
              onChange={(nextSelected) =>
                setField('plannedCrops', formatSelectedCrops(nextSelected))
              }
            />
            {errors.plannedCrops && (
              <p className="mt-1 text-xs text-red-600">
                {errors.plannedCrops}
              </p>
            )}
          </div>
        </section>
          </>
        )}

        {formTab === 'attachments' && (
          <section className="space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-base font-bold text-primary">
                  المرفقات الإلزامية للطلب
                </h4>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">
                  <span>*</span>
                  <span>إجباري</span>
                </span>
                <span className="inline-flex items-center rounded-full bg-primary-light px-2.5 py-0.5 text-xs font-bold text-primary">
                  صيغة PDF فقط
                </span>
              </div>
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {MANDATORY_ATTACHMENT_ITEMS.map((item) => {
                  const uploaded = form.requiredAttachments[item.key] ?? null;
                  const itemError = errors.requiredAttachmentKeys?.[item.key];
                  const itemLabel = getMandatoryAttachmentLabel(
                    item,
                    form.applicantRole,
                    form.ownershipDocType,
                  );
                  return (
                    <div
                      key={item.key}
                      className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                        itemError ? 'bg-red-50/40' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="flex items-start gap-1.5 text-sm font-bold text-slate-800">
                          <span
                            className="text-lg font-extrabold leading-5 text-red-600"
                            aria-hidden="true"
                          >
                            *
                          </span>
                          <span>{itemLabel}</span>
                        </p>
                        {uploaded ? (
                          <p className="text-xs font-semibold text-primary">
                            {uploaded.name} ({formatFileSize(uploaded.size)})
                          </p>
                        ) : readOnly ? (
                          <p className="text-xs text-slate-400">
                            لم يتم إرفاق ملف
                          </p>
                        ) : null}
                        {itemError && (
                          <p className="text-xs text-red-600">{itemError}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {uploaded && (
                          <button
                            type="button"
                            onClick={() =>
                              openAttachmentInNewTab({
                                ...uploaded,
                                description: itemLabel,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-water hover:bg-water-light"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            معاينة
                          </button>
                        )}
                        {!readOnly && uploaded && (
                          <button
                            type="button"
                            onClick={() => removeMandatoryAttachment(item.key)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            حذف
                          </button>
                        )}
                        {!readOnly && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                mandatoryFileRefs.current[item.key]?.click()
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-primary-dark"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              {uploaded ? 'تغيير المرفق' : 'رفع المرفق'}
                            </button>
                            <input
                              ref={(el) => {
                                mandatoryFileRefs.current[item.key] = el;
                              }}
                              type="file"
                              accept={MANDATORY_ACCEPTED}
                              className="hidden"
                              onChange={(e) => {
                                handleMandatoryAttachment(
                                  item.key,
                                  itemLabel,
                                  e.target.files?.[0],
                                );
                                e.target.value = '';
                              }}
                            />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {formTab === 'actions' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-primary/20 bg-primary-light/40 px-4 py-3 text-sm font-semibold text-primary">
              {readOnly
                ? 'عرض كافة بيانات الطلب والمرفقات المسجلة للقراءة فقط.'
                : 'يرجى مراجعة كافة بيانات الطلب والمرفقات أدناه قبل إرسال الطلب.'}
            </div>

            <section className="space-y-3">
              <h3 className="border-b border-border pb-2 text-base font-bold text-primary">
                إثبات الملكية أو الحيازة النظامية
              </h3>
              <dl className="grid gap-3 sm:grid-cols-2">
                <InfoItem
                  label="صفة مقدم الطلب"
                  value={
                    form.applicantRole
                      ? getApplicantRoleLabel(form.applicantRole)
                      : '—'
                  }
                />
                <InfoItem
                  label="نوع وثيقة الإثبات المناسبة"
                  value={
                    form.ownershipDocType
                      ? getOwnershipDocTypeLabel(
                          form.applicantRole,
                          form.ownershipDocType,
                        )
                      : '—'
                  }
                />
                <InfoItem
                  label="رقم الوثيقة / الصك / العقد"
                  value={form.ownershipDocNumber || '—'}
                />
                <InfoItem
                  label="تاريخ إصدار الوثيقة"
                  value={form.ownershipDocDate || '—'}
                />
              </dl>
            </section>

            <section className="space-y-3">
              <h3 className="border-b border-border pb-2 text-base font-bold text-primary">
                بيانات المتقدم
              </h3>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <InfoItem label="الاسم الكامل" value={form.fullName || '—'} />
                <InfoItem label="رقم الهوية" value={form.nationalId || '—'} />
                <InfoItem label="رقم الجوال" value={form.mobile || '—'} />
                <InfoItem label="البريد الإلكتروني" value={form.email || '—'} />
                <div className="sm:col-span-2">
                  <InfoItem label="العنوان" value={form.address || '—'} />
                </div>
              </dl>
            </section>

            <section className="space-y-3">
              <h3 className="border-b border-border pb-2 text-base font-bold text-primary">
                بيانات الأرض المطلوب تسويتها
              </h3>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <InfoItem label="موقع الأرض" value={form.landLocation || '—'} />
                <InfoItem label="رقم الصك" value={form.deedNumber || '—'} />
                <InfoItem
                  label="السجل الزراعي"
                  value={
                    selectedRecord
                      ? `${selectedRecord.recordNumber} — ${selectedRecord.farmName}`
                      : form.agriculturalRecordNumber || '—'
                  }
                />
                {selectedRecord && (
                  <>
                    <InfoItem label="المنطقة" value={selectedRecord.region} />
                    <InfoItem
                      label="المحافظة / المركز"
                      value={selectedRecord.governorate}
                    />
                    <InfoItem label="المالك" value={selectedRecord.ownerName} />
                  </>
                )}
                <InfoItem
                  label="المساحة"
                  value={
                    form.area ? formatArea(Number(form.area), 'sqm') : '—'
                  }
                />
                <InfoItem
                  label="الإحداثيات"
                  value={form.coordinates || '—'}
                />
                <InfoItem label="نوع التربة" value={form.soilType || '—'} />
                <div className="sm:col-span-2 lg:col-span-3">
                  <InfoItem
                    label="الحالة الراهنة"
                    value={form.currentUse || '—'}
                  />
                </div>
              </dl>
            </section>

            <section className="space-y-3">
              <h3 className="border-b border-border pb-2 text-base font-bold text-primary">
                تفاصيل الاستصلاح والري
              </h3>
              <dl className="grid gap-3 sm:grid-cols-2">
                <InfoItem
                  label="مساحة الجزء المراد تسويته"
                  value={
                    form.levelingArea
                      ? `${form.levelingArea} متر مربع`
                      : '—'
                  }
                />
                <InfoItem
                  label="المحاصيل المخططة"
                  value={form.plannedCrops || '—'}
                />
                <InfoItem
                  label="مصدر الري"
                  value={
                    form.irrigationSources.length > 0
                      ? form.irrigationSources
                          .map((source) =>
                            source === 'أخرى' && form.irrigationOther.trim()
                              ? `أخرى (${form.irrigationOther.trim()})`
                              : source,
                          )
                          .join('، ')
                      : '—'
                  }
                />
                <div className="sm:col-span-2">
                  <InfoItem
                    label="تفاصيل خطة الاستصلاح"
                    value={form.reclamationPlan || '—'}
                  />
                </div>
              </dl>
            </section>

            <section className="space-y-3">
              <h3 className="border-b border-border pb-2 text-base font-bold text-primary">
                المرفقات الإلزامية للطلب
              </h3>
              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {MANDATORY_ATTACHMENT_ITEMS.map((item) => {
                  const uploaded = form.requiredAttachments[item.key] ?? null;
                  const itemLabel = getMandatoryAttachmentLabel(
                    item,
                    form.applicantRole,
                    form.ownershipDocType,
                  );
                  return (
                    <div
                      key={item.key}
                      className="flex flex-col gap-2 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-bold text-slate-800">
                          {itemLabel}
                        </p>
                        {uploaded ? (
                          <p className="text-xs font-semibold text-primary">
                            {uploaded.name} ({formatFileSize(uploaded.size)})
                          </p>
                        ) : (
                          <p className="text-xs font-semibold text-red-600">
                            لم يتم إرفاق الملف
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                            uploaded
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {uploaded ? 'مرفق' : 'غير مرفق'}
                        </span>
                        {uploaded && (
                          <button
                            type="button"
                            onClick={() =>
                              openAttachmentInNewTab({
                                ...uploaded,
                                description: itemLabel,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-water hover:bg-water-light"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            معاينة
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {form.surveyReport && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      {form.attachmentDescription ||
                        form.surveyReport.description ||
                        'مرفق الطلب'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {form.surveyReport.name} (
                      {formatFileSize(form.surveyReport.size)})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openAttachmentInNewTab({
                        ...form.surveyReport!,
                        description:
                          form.attachmentDescription ||
                          form.surveyReport!.description ||
                          'مرفق الطلب',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-water hover:bg-water-light"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    معاينة
                  </button>
                </div>
              )}
            </section>

            {/* التعهدات والالتزامات على مقدم الطلب */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                <h3 className="text-base font-bold text-primary">
                  التعهدات والالتزامات على مقدم الطلب
                </h3>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    form.commitmentsAccepted
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {form.commitmentsAccepted
                    ? 'تم الإقرار والالتزام بجميع التعهدات'
                    : 'لم تتم الموافقة على التعهدات بعد'}
                </span>
              </div>

              <div>
                <label
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-bold ${
                    errors.commitmentsAccepted
                      ? 'border-red-300 bg-red-50/40 text-slate-800'
                      : 'border-border bg-primary-light/30 text-slate-800'
                  } ${readOnly ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <input
                    type="checkbox"
                    checked={form.commitmentsAccepted}
                    disabled={readOnly}
                    onChange={(e) =>
                      setField('commitmentsAccepted', e.target.checked)
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>
                    أقر بالالتزام بجميع التعهدات والالتزامات المذكورة أعلاه *
                  </span>
                </label>
                {errors.commitmentsAccepted && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.commitmentsAccepted}
                  </p>
                )}
              </div>
            </section>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {currentTabIndex > 0 && (
              <button
                type="button"
                onClick={() =>
                  switchFormTab(FORM_TAB_ORDER[currentTabIndex - 1])
                }
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <ArrowRight className="h-4 w-4" />
                <span>السابق</span>
              </button>
            )}
            {currentTabIndex < FORM_TAB_ORDER.length - 1 && (
              <button
                type="button"
                disabled={
                  !readOnly &&
                  ((formTab === 'details' && !selectedRecord) ||
                    (formTab === 'ownership_request' &&
                      isOwnershipRequestNextBlocked))
                }
                onClick={() =>
                  switchFormTab(FORM_TAB_ORDER[currentTabIndex + 1])
                }
                className="inline-flex items-center gap-2 rounded-lg border border-primary bg-primary-light px-4 py-2.5 text-sm font-bold text-primary transition hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100 disabled:hover:text-slate-400"
              >
                <span>التالي</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
          </div>

          {!readOnly && (
            <div className="flex flex-wrap justify-end gap-2">
              <Link
                to="/app"
                className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                إلغاء
              </Link>
              {!editing && (
                <button
                  type="button"
                  onClick={onSaveDraft}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-800 hover:bg-amber-100"
                >
                  <FilePenLine className="h-4 w-4" />
                  حفظ كمسودة
                </button>
              )}
              {formTab === 'actions' && (
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-primary-dark"
                >
                  <Save className="h-4 w-4" />
                  {isDraft
                    ? 'إرسال الطلب'
                    : editing
                      ? 'إعادة إرسال الطلب'
                      : 'إرسال الطلب'}
                </button>
              )}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-white px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-slate-800">{value}</dd>
    </div>
  );
}

function farmMapEmbedUrl(latitude: string, longitude: string) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  const span = 0.03;
  const bbox = [lon - span, lat - span, lon + span, lat + span]
    .map((value) => value.toFixed(6))
    .join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lon}`)}`;
}

function FarmMapPanel({
  latitude,
  longitude,
  farmName,
}: {
  latitude: string;
  longitude: string;
  farmName: string;
}) {
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-primary/20 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3.5 py-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
          <MapPin className="h-3.5 w-3.5" />
          موقع المزرعة على الخريطة — {farmName}
        </span>
        <span dir="ltr" className="font-mono text-xs text-slate-500">
          {latitude} , {longitude}
        </span>
      </div>
      <iframe
        title={`خريطة ${farmName}`}
        src={farmMapEmbedUrl(latitude, longitude)}
        className="h-72 w-full border-0"
      />
    </div>
  );
}
