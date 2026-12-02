import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Building2,
  CalendarCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  RotateCcw,
  SlidersHorizontal,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ActionModal } from '../components/ActionModal';
import { CustomSelect } from '../components/CustomSelect';
import { DatePickerField } from '../components/DatePickerField';
import { HistoryTable } from '../components/HistoryTable';
import { RequestWorkflowTimeline } from '../components/RequestWorkflowTimeline';
import { StatusBadge } from '../components/StatusBadge';
import { Stepper } from '../components/Stepper';
import { useApp } from '../context/AppContext';
import { AGRICULTURAL_RECORDS } from '../data/agriculturalRecords';
import {
  getMandatoryAttachmentLabel,
  MANDATORY_ATTACHMENT_ITEMS,
} from '../data/mandatoryAttachments';
import {
  getApplicantRoleLabel,
  getOwnershipDocTypeLabel,
} from '../data/ownershipProof';
import type {
  AgencyOpinion,
  FieldInspectionRecommendation,
  Recommendation,
  SalinityLevel,
  SoilNature,
} from '../types';
import { openAttachmentInNewTab } from '../utils/attachmentPreview';
import {
  APPLICANT_TYPE_LABELS,
  formatArea,
  formatDate,
  formatFileSize,
  getRoleSpecificBadgeProps,
  isBeneficiaryReadOnlyRequest,
  isReferredToAgency,
  RECOMMENDATION_LABELS,
} from '../utils/status';

type ModalKind =
  | 'officer-forward'
  | 'officer-reject'
  | 'officer-return'
  | 'inspector-schedule'
  | 'inspector-submit'
  | 'manager-accept'
  | 'manager-reject'
  | 'manager-return'
  | 'manager-final-accept'
  | 'manager-final-reject'
  | 'manager-return-land'
  | 'manager-return-officer'
  | 'branches-affairs-accept'
  | 'branches-affairs-send-land'
  | 'branches-affairs-return'
  | 'branches-affairs-reject'
  | 'agency-opinion'
  | null;

const ACTION_BTN_BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white whitespace-nowrap';

function equalActionMinWidth(labels: string[]) {
  const widest = labels.reduce(
    (max, label) => (label.length > max.length ? label : max),
    '',
  );
  return `${Math.max(widest.length, 1) + 6}ch`;
}

const FIELD_INSPECTOR_OPTIONS = [
  'م. فيصل الغامدي (مهندس زراعي - قطاع الباحة والقرى)',
  'م. عبد الله الشهري (مهندس ري وتربة - قطاع بلجرشي والمندق)',
  'م. سعيد الزهراني (أخصائي بستنة - قطاع تهامة والمخواة)',
  'م. خالد المطيري (مهندس مساحي - قطاع الرياض والمزاحمية)',
  'م. فهد القحطاني (مهندس زراعي - قطاع عسير والنماص)',
] as const;

const SOIL_NATURE_OPTIONS: SoilNature[] = [
  'طينية',
  'رملية',
  'مختلطة',
  'صخرية',
];

const SALINITY_LEVEL_OPTIONS: SalinityLevel[] = [
  'منخفض',
  'متوسط',
  'عالي',
  'pH',
];

const PURPOSE_CONFIRMATION_OPTIONS = [
  'تأكد الفني أن هناك حاجة للاستصلاح الزراعي',
  'لا توجد مؤشرات لاستخدامات أخرى (بناء، تجاري، سكني)',
  'الموقع مناسب للإنتاج الزراعي بعد الاستصلاح',
] as const;

const FIELD_RECOMMENDATION_OPTIONS: FieldInspectionRecommendation[] = [
  'موافقة',
  'موافقة مشروطة',
  'رفض',
];

function extractInspectorNameOnly(rawName?: string): string {
  if (!rawName) return 'م. فيصل الغامدي';
  const cleaned = rawName.replace(/\s*\([^)]*\)\s*$/, '').trim();
  return cleaned || 'م. فيصل الغامدي';
}

function formatVisitDateDisplay(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

const SEND_TO_BRANCHES_AFFAIRS_LABEL = 'إرسال إلى الإدارة العامة لشؤون الفروع';

const MANAGER_ACTION_MIN_WIDTH = equalActionMinWidth([
  SEND_TO_BRANCHES_AFFAIRS_LABEL,
  'إرجاع لموظف الفرع',
  'رفض الطلب',
]);

const SEND_TO_LAND_LABEL = 'إرسال إلى وكالة الأراضي';

const BRANCHES_AFFAIRS_ACTION_MIN_WIDTH = equalActionMinWidth([
  SEND_TO_LAND_LABEL,
  'إرجاع إلى مدير الفرع',
  'رفض الطلب',
]);

const RETURN_TO_LAND_LABEL = 'إرجاع إلى وكالة الأراضي';
const RETURN_TO_OFFICER_LABEL = 'إرجاع إلى موظف الفرع';

const MANAGER_FINAL_ACTION_MIN_WIDTH = equalActionMinWidth([
  'قبول الطلب (قرار نهائي)',
  'رفض الطلب (قرار نهائي)',
  RETURN_TO_LAND_LABEL,
  RETURN_TO_OFFICER_LABEL,
]);

function ManagerAgencyCard({
  title,
  icon,
  tone,
  opinion,
  waitingLabel,
}: {
  title: string;
  icon: ReactNode;
  tone: 'land' | 'industry';
  opinion?: AgencyOpinion;
  waitingLabel: string;
}) {
  const isLand = tone === 'land';
  const waiting = !opinion;
  const useBlue =
    opinion != null && (!isLand || opinion.recommendation === 'approve');
  const shell = waiting
    ? 'border-yellow-200 bg-yellow-50 shadow-yellow-100'
    : useBlue
      ? 'border-sky-500 bg-sky-50 shadow-sky-100'
      : 'border-emerald-500 bg-emerald-50 shadow-emerald-100';
  const titleColor = waiting
    ? 'text-yellow-900'
    : useBlue
      ? 'text-sky-900'
      : 'text-emerald-900';
  const valueColor = waiting
    ? 'text-yellow-800'
    : useBlue
      ? 'text-sky-700'
      : 'text-emerald-700';
  const iconWrap = waiting
    ? 'bg-yellow-400'
    : useBlue
      ? 'bg-sky-600'
      : 'bg-emerald-600';

  return (
    <article className={`rounded-2xl border-2 p-5 shadow-md ${shell}`}>
      <div className="flex items-center gap-3">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${iconWrap}`}
        >
          {icon}
        </span>
        <h3 className={`text-lg font-extrabold ${titleColor}`}>{title}</h3>
      </div>
      {opinion ? (
        <>
          <p className={`mt-4 text-sm font-extrabold ${valueColor}`}>
            تم الاستلام — {RECOMMENDATION_LABELS[opinion.recommendation]}
          </p>
          <p className="mt-2 text-sm leading-7 text-slate-800">{opinion.text}</p>
          <p className="mt-3 text-xs text-slate-600">
            بواسطة {opinion.submittedBy} — {formatDate(opinion.submittedAt)}
          </p>
        </>
      ) : (
        <p className={`mt-4 text-sm font-extrabold ${valueColor}`}>
          {waitingLabel}
        </p>
      )}
    </article>
  );
}

export function RequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    currentUser,
    requests,
    loginAs,
    officerDecision,
    scheduleFieldInspection,
    submitFieldInspectionReport,
    managerDecision,
    submitAgencyOpinion,
    managerFinalDecision,
    branchesAffairsDecision,
  } = useApp();

  const request = useMemo(
    () => requests.find((r) => r.id === id) ?? null,
    [id, requests],
  );

  const [modal, setModal] = useState<ModalKind>(null);
  const [agencyRec, setAgencyRec] = useState<Recommendation>('approve');
  const [finalAcceptOutside, setFinalAcceptOutside] = useState(false);
  const [finalAcceptInside, setFinalAcceptInside] = useState(false);
  const [finalStartDay, setFinalStartDay] = useState('');
  const [finalStartMonth, setFinalStartMonth] = useState('');
  const [toast, setToast] = useState('');
  const [actionSuccess, setActionSuccess] = useState<{
    title: string;
    message: string;
    details?: string[];
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const [requestTab, setRequestTab] = useState<
    'details' | 'timeline' | 'procedures'
  >('details');
  const [assignedFieldOfficer, setAssignedFieldOfficer] = useState<string>(
    FIELD_INSPECTOR_OPTIONS[0],
  );
  const [officerDirectives, setOfficerDirectives] = useState('');
  const [officerReturnNotes, setOfficerReturnNotes] = useState('');
  const [officerRejectNotes, setOfficerRejectNotes] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [inspectorName, setInspectorName] = useState('م. فيصل الغامدي');
  const [scheduleNotes, setScheduleNotes] = useState('');
  const [showRescheduleBox, setShowRescheduleBox] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleInspector, setRescheduleInspector] = useState(
    'م. فيصل الغامدي',
  );
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [soilNature, setSoilNature] = useState<SoilNature>('طينية');
  const [salinityLevel, setSalinityLevel] = useState<SalinityLevel>('منخفض');
  const [purposeConfirmation, setPurposeConfirmation] = useState<string>(
    PURPOSE_CONFIRMATION_OPTIONS[0],
  );
  const [fieldRecommendation, setFieldRecommendation] =
    useState<FieldInspectionRecommendation>('موافقة');
  const [technicalNotes, setTechnicalNotes] = useState('');
  const [fieldFormError, setFieldFormError] = useState('');

  useEffect(() => {
    setRequestTab('details');
  }, [request?.id]);

  useEffect(() => {
    setAssignedFieldOfficer(
      request?.assignedFieldOfficer || FIELD_INSPECTOR_OPTIONS[0],
    );
    setOfficerDirectives(request?.officerDirectives || '');
    setOfficerReturnNotes('');
    setOfficerRejectNotes('');
    const defaultInspector = extractInspectorNameOnly(
      request?.fieldInspection?.inspectorName || request?.assignedFieldOfficer,
    );
    setVisitDate(request?.fieldInspection?.visitDate || '');
    setInspectorName(defaultInspector);
    setScheduleNotes(request?.fieldInspection?.scheduleNotes || '');
    setShowRescheduleBox(false);
    setRescheduleDate(request?.fieldInspection?.visitDate || '');
    setRescheduleInspector(defaultInspector);
    setRescheduleReason('');
    setSoilNature(request?.fieldInspection?.soilNature || 'طينية');
    setSalinityLevel(request?.fieldInspection?.salinityLevel || 'منخفض');
    setPurposeConfirmation(
      request?.fieldInspection?.purposeConfirmation ||
        PURPOSE_CONFIRMATION_OPTIONS[0],
    );
    setFieldRecommendation(
      request?.fieldInspection?.recommendation || 'موافقة',
    );
    setTechnicalNotes(request?.fieldInspection?.technicalNotes || '');
    setFieldFormError('');
  }, [
    request?.id,
    request?.assignedFieldOfficer,
    request?.officerDirectives,
    request?.fieldInspection,
  ]);

  useEffect(() => {
    if (!actionSuccess || actionSuccess.actionLabel) return;
    // نوافذ نجاح أدوار الموظفين تُغلق بعد ثانيتين ثم تعود للوحة
    const timer = window.setTimeout(() => {
      setActionSuccess(null);
      navigate('/app');
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [actionSuccess, navigate]);

  if (!currentUser) return <Navigate to="/login" replace />;
  if (!request) {
    return (
      <div className="rounded-xl border border-border bg-white p-8 text-center">
        <p className="text-slate-600">الطلب غير موجود</p>
        <Link to="/app" className="mt-3 inline-block text-primary font-bold">
          العودة للوحة التحكم
        </Link>
      </div>
    );
  }

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const showActionSuccess = (
    title: string,
    message: string,
    details?: string[],
    actionLabel?: string,
    onAction?: () => void,
  ) => {
    setActionSuccess({ title, message, details, actionLabel, onAction });
  };

  const canOfficerAct =
    currentUser.role === 'branch_officer' &&
    (request.status === 'pending_branch_officer' ||
      request.status === 'returned_to_officer');

  const canFieldInspect =
    currentUser.role === 'field_inspector' &&
    request.status === 'pending_field_inspection';

  const canManagerAct =
    currentUser.role === 'branch_manager' &&
    request.status === 'pending_branch_manager';

  const canManagerFinal =
    currentUser.role === 'branch_manager' &&
    request.status === 'pending_final_decision' &&
    (!isReferredToAgency(request, 'land') ||
      Boolean(request.landAgencyOpinion));

  const canLandOpinion =
    currentUser.role === 'land_agency' &&
    request.status === 'referred_to_agencies' &&
    !request.landAgencyOpinion;

  const isBranchesAffairsApproval =
    currentUser.role === 'branches_affairs' &&
    (request.status === 'pending_branches_affairs_approval' ||
      (request.status === 'pending_branches_affairs' &&
        Boolean(request.landAgencyOpinion)));

  const isBranchesAffairsPending =
    currentUser.role === 'branches_affairs' &&
    request.status === 'pending_branches_affairs' &&
    !request.landAgencyOpinion;

  const isBranchesAffairsAtLandAgency =
    currentUser.role === 'branches_affairs' &&
    request.status === 'referred_to_agencies';

  const canBranchesAffairsAct =
    isBranchesAffairsPending ||
    isBranchesAffairsAtLandAgency ||
    isBranchesAffairsApproval;

  const canBeneficiaryEdit =
    currentUser.role === 'beneficiary' &&
    request.status === 'returned_to_beneficiary';
  const showBeneficiaryFullEntry =
    currentUser.role === 'beneficiary' &&
    (request.status === 'accepted' ||
      request.status === 'rejected' ||
      request.status === 'draft');
  const farmRecord =
    AGRICULTURAL_RECORDS.find(
      (record) => record.id === request.agriculturalRecordId,
    ) ??
    AGRICULTURAL_RECORDS.find(
      (record) => record.recordNumber === request.agriculturalRecordNumber,
    ) ??
    AGRICULTURAL_RECORDS.find(
      (record) =>
        record.region === request.region &&
        record.governorate === request.governorate &&
        (record.siteName === request.siteName ||
          record.farmName === request.siteName ||
          record.deedNumber === request.deedNumber),
    ) ??
    AGRICULTURAL_RECORDS.find(
      (record) =>
        record.latitude === request.latitude &&
        record.longitude === request.longitude,
    ) ??
    null;
  const isBranchManager = currentUser.role === 'branch_manager';
  const isBranchesAffairs = currentUser.role === 'branches_affairs';
  const isLandAgency = currentUser.role === 'land_agency';
  const showInspectionInTimeline =
    isBranchManager || isBranchesAffairs || isLandAgency;
  const isBranchOfficer = currentUser.role === 'branch_officer';
  const usesRequestTabs =
    isBranchManager ||
    isBranchOfficer ||
    currentUser.role === 'field_inspector' ||
    isLandAgency ||
    isBranchesAffairs;
  const showRequestDetails = !usesRequestTabs || requestTab === 'details';
  const showRequestTimeline = usesRequestTabs && requestTab === 'timeline';
  const showRequestProcedures = usesRequestTabs && requestTab === 'procedures';

  // الطلب المُرجع للمستفيد يُفتح في شاشة التعديل بدون مراحل
  if (canBeneficiaryEdit) {
    return <Navigate to={`/requests/${request.id}/edit`} replace />;
  }

  if (
    currentUser.role === 'beneficiary' &&
    isBeneficiaryReadOnlyRequest(request.status)
  ) {
    return <Navigate to={`/requests/${request.id}/view`} replace />;
  }

  const InfoRow = ({
    label,
    value,
  }: {
    label: string;
    value: ReactNode;
  }) => (
    <div className="rounded-lg border border-border bg-surface/60 px-3 py-2.5">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm font-semibold text-slate-800">
        {value}
      </dd>
    </div>
  );

  const fieldInspectionSummaryBlocks = (
    <>
      {(request.assignedFieldOfficer || request.officerDirectives) && (
        <div className="mt-4 grid gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 sm:grid-cols-2">
          {request.assignedFieldOfficer && (
            <InfoRow
              label="فني الزيارة الميدانية المكلف"
              value={request.assignedFieldOfficer}
            />
          )}
          {request.officerDirectives && (
            <InfoRow
              label="توجيهات وملاحظات موظف الفرع"
              value={request.officerDirectives}
            />
          )}
        </div>
      )}
      {request.fieldInspection && (
        <div className="mt-4 space-y-3 rounded-xl border border-sky-200 bg-sky-50/50 p-4">
          <h4 className="text-sm font-extrabold text-sky-900">
            بيانات الزيارة الميدانية والتقرير الفني
          </h4>
          <dl className="grid gap-3 sm:grid-cols-2">
            {request.fieldInspection.visitDate && (
              <InfoRow
                label="موعد الزيارة الميدانية"
                value={request.fieldInspection.visitDate}
              />
            )}
            {request.fieldInspection.inspectorName && (
              <InfoRow
                label="اسم الفني المعاين المسؤول"
                value={request.fieldInspection.inspectorName}
              />
            )}
            {request.fieldInspection.soilNature && (
              <InfoRow
                label="طبيعة التربة"
                value={request.fieldInspection.soilNature}
              />
            )}
            {request.fieldInspection.salinityLevel && (
              <InfoRow
                label="نسبة الملوحة"
                value={
                  request.fieldInspection.phValue
                    ? `${request.fieldInspection.salinityLevel} (pH: ${request.fieldInspection.phValue})`
                    : request.fieldInspection.salinityLevel
                }
              />
            )}
            {request.fieldInspection.recommendation && (
              <InfoRow
                label="التوصية"
                value={request.fieldInspection.recommendation}
              />
            )}
            {(request.fieldInspection.purposeConfirmation ||
              request.fieldInspection.needsReclamationConfirmed ||
              request.fieldInspection.noOtherUseIndicatorsConfirmed ||
              request.fieldInspection.suitableForAgricultureConfirmed) && (
              <div className="sm:col-span-2">
                <InfoRow
                  label="تأكيد الغرض من التسوية"
                  value={
                    request.fieldInspection.purposeConfirmation ||
                    [
                      request.fieldInspection.needsReclamationConfirmed
                        ? '✓ تأكد الفني أن هناك حاجة للاستصلاح الزراعي'
                        : '',
                      request.fieldInspection.noOtherUseIndicatorsConfirmed
                        ? '✓ لا توجد مؤشرات لاستخدامات أخرى (بناء، تجاري، سكني)'
                        : '',
                      request.fieldInspection.suitableForAgricultureConfirmed
                        ? '✓ الموقع مناسب للإنتاج الزراعي بعد الاستصلاح'
                        : '',
                    ]
                      .filter(Boolean)
                      .join('\n')
                  }
                />
              </div>
            )}
            {request.fieldInspection.technicalNotes && (
              <div className="sm:col-span-2">
                <InfoRow
                  label="الملاحظات الفنية"
                  value={request.fieldInspection.technicalNotes}
                />
              </div>
            )}
          </dl>
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-5">
      {currentUser.role !== 'beneficiary' && request.status !== 'draft' && (
        <Stepper status={request.status} />
      )}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-extrabold text-slate-800">
              {request.requestNumber}
            </h2>
            <StatusBadge
              status={request.status}
              forBeneficiary={currentUser.role === 'beneficiary'}
              {...getRoleSpecificBadgeProps(request, currentUser.role)}
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {currentUser.role === 'beneficiary' &&
              request.status === 'draft' && (
                <Link
                  to={`/requests/${request.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary px-4 py-2 text-sm font-bold text-primary hover:bg-primary-light"
                >
                  استكمال الطلب
                </Link>
              )}
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-primary-dark"
            >
              <ArrowRight className="h-4 w-4" />
              رجوع
            </button>
          </div>
        </div>
        <p className="text-sm text-slate-500">
          آخر تحديث: {formatDate(request.updatedAt)}
        </p>
      </div>

      {actionSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-xl">
            {actionSuccess.actionLabel ? (
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6 fill-[#006847]"
                  aria-hidden="true"
                >
                  <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm4.78 8.28-5.5 5.5a.9.9 0 0 1-1.27 0l-2.5-2.5a.9.9 0 0 1 1.27-1.27l1.87 1.86 4.86-4.86a.9.9 0 0 1 1.27 1.27Z" />
                </svg>
              </div>
            ) : (
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary-light text-primary">
                <CheckCircle2 className="h-8 w-8" />
              </div>
            )}
            <h3 className="text-lg font-extrabold text-slate-900">
              {actionSuccess.title}
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {actionSuccess.message}
            </p>
            {actionSuccess.details && actionSuccess.details.length > 0 && (
              <ul className="mt-4 space-y-2 rounded-xl border border-border bg-surface px-4 py-3 text-right">
                {actionSuccess.details.map((item) => (
                  <li
                    key={item}
                    className="text-sm font-bold text-slate-800"
                  >
                    • {item}
                  </li>
                ))}
              </ul>
            )}
            {actionSuccess.actionLabel && (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    const customAction = actionSuccess.onAction;
                    setActionSuccess(null);
                    if (customAction) {
                      customAction();
                      return;
                    }
                    loginAs('u-inspector');
                    navigate('/app');
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#006847] px-6 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#005239]"
                >
                  <span>{actionSuccess.actionLabel}</span>
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">
          {toast}
        </div>
      )}

      {request.status === 'returned_to_beneficiary' && request.returnReason && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="font-bold">تنبيه: تم إرجاع الطلب إليك</p>
          <p className="mt-1 leading-6">{request.returnReason}</p>
        </div>
      )}

      {request.status === 'returned_to_officer' &&
        currentUser.role === 'branch_officer' &&
        request.returnReason && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <p className="font-bold">تنبيه: تم إرجاع الطلب إليك</p>
            <p className="mt-1 leading-6">{request.returnReason}</p>
          </div>
        )}

      {request.status === 'pending_branch_manager' &&
        currentUser.role === 'branch_manager' &&
        request.returnReason && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <p className="font-bold">
              تنبيه: تم إرجاع الطلب من الإدارة العامة لشؤون الفروع
            </p>
            <p className="mt-1 leading-6">{request.returnReason}</p>
          </div>
        )}

      {request.status === 'rejected' && request.rejectReason && (
        <article className="rounded-2xl border-2 border-red-200 bg-red-50 p-5 shadow-md shadow-red-100">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-400 text-white">
              <ThumbsDown className="h-5 w-5" />
            </span>
            <h3 className="text-lg font-extrabold text-red-900">سبب الرفض</h3>
          </div>
          <p className="mt-4 text-sm font-extrabold leading-7 text-red-800">
            {request.rejectReason}
          </p>
        </article>
      )}

      <div
        className={
          usesRequestTabs
            ? 'space-y-5 rounded-2xl border border-border bg-white p-5 shadow-sm'
            : 'contents'
        }
      >
      {usesRequestTabs && (
        <div className="flex flex-wrap gap-1 border-b border-border">
          <button
            type="button"
            onClick={() => setRequestTab('details')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold whitespace-nowrap transition ${
              requestTab === 'details'
                ? 'border-primary bg-emerald-50/40 text-primary'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>تفاصيل الطلب</span>
          </button>
          <button
            type="button"
            onClick={() => setRequestTab('timeline')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold whitespace-nowrap transition ${
              requestTab === 'timeline'
                ? 'border-primary bg-emerald-50/40 text-primary'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>سجل المعاملات و سير العمل</span>
          </button>
          <button
            type="button"
            onClick={() => setRequestTab('procedures')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold whitespace-nowrap transition ${
              requestTab === 'procedures'
                ? 'border-primary bg-emerald-50/40 text-primary'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>إجراءات الطلب</span>
          </button>
        </div>
      )}

      {isBranchManager &&
        showRequestDetails &&
        (isReferredToAgency(request, 'land') || request.landAgencyOpinion) && (
          <section className="grid gap-4 sm:grid-cols-1">
            <ManagerAgencyCard
              title="إفادة وكالة الأراضي"
              icon={<Building2 className="h-5 w-5" />}
              tone="land"
              opinion={request.landAgencyOpinion}
              waitingLabel="بانتظار إفادة وكالة الأراضي"
            />
          </section>
        )}

      {showRequestDetails &&
        currentUser.role !== 'beneficiary' &&
        currentUser.role !== 'branch_manager' &&
        (request.status === 'referred_to_agencies' ||
          request.status === 'pending_final_decision' ||
          request.status === 'pending_branches_affairs_approval') &&
        isReferredToAgency(request, 'land') && (
          <div className="grid grid-cols-1 gap-3">
            <div
              className={`rounded-xl border p-4 ${
                request.landAgencyOpinion
                  ? 'border-green-200 bg-green-50'
                  : 'border-yellow-200 bg-yellow-50'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <Building2 className="h-4 w-4" />
                إفادة وكالة الأراضي
              </div>
              <p className="mt-2 text-sm">
                {request.landAgencyOpinion
                  ? currentUser.role === 'land_agency' &&
                    request.landAgencyOpinion.recommendation === 'approve'
                    ? 'تم تسليم الافادة - موافقة'
                    : `تم الاستلام — ${RECOMMENDATION_LABELS[request.landAgencyOpinion.recommendation]}`
                  : 'بانتظار إفادة وكالة الأراضي'}
              </p>
            </div>
          </div>
        )}

      {showRequestDetails && (
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-primary">بيانات الطلب</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <InfoRow label="مقدم الطلب" value={request.fullName} />
          <InfoRow label="رقم الهوية" value={request.nationalId} />
          <InfoRow label="الجوال" value={request.mobile} />
          <InfoRow label="البريد" value={request.email} />
          {request.address ? (
            <InfoRow label="العنوان" value={request.address} />
          ) : (
            <>
              <InfoRow
                label="الصفة"
                value={APPLICANT_TYPE_LABELS[request.applicantType]}
              />
              <InfoRow label="المنطقة" value={request.region} />
              <InfoRow label="المحافظة / المركز" value={request.governorate} />
            </>
          )}
          <InfoRow label="موقع الأرض" value={request.siteName} />
          <InfoRow label="رقم الصك" value={request.deedNumber} />
          {(showBeneficiaryFullEntry || request.agriculturalRecordNumber) && (
            <InfoRow
              label="رقم السجل الزراعي"
              value={
                request.agriculturalRecordNumber ||
                farmRecord?.recordNumber ||
                '—'
              }
            />
          )}
          {showBeneficiaryFullEntry && !request.address && (
            <>
              <InfoRow
                label="اسم المزرعة"
                value={farmRecord?.farmName || '—'}
              />
              <InfoRow label="المالك" value={farmRecord?.ownerName || '—'} />
              <InfoRow
                label="نوع المحصول"
                value={farmRecord?.cropType || '—'}
              />
            </>
          )}
          {(showBeneficiaryFullEntry || request.surveyNumber) && !request.address && (
            <InfoRow
              label={
                showBeneficiaryFullEntry
                  ? 'الرقم المرجعي للرفع المساحي'
                  : 'الرقم المساحي'
              }
              value={
                request.surveyNumber
                  ? `${request.surveyNumber}${request.surveyVerified ? ' (تم التحقق)' : ''}`
                  : '—'
              }
            />
          )}
          <InfoRow
            label="المساحة"
            value={formatArea(request.area, request.areaUnit)}
          />
          <InfoRow
            label="الإحداثيات"
            value={
              request.coordinates ||
              [request.latitude, request.longitude].filter(Boolean).join(' ، ')
            }
          />
          {request.soilType && (
            <InfoRow label="نوع التربة" value={request.soilType} />
          )}
          {request.applicantRole && (
            <InfoRow
              label="صفة مقدم الطلب"
              value={getApplicantRoleLabel(request.applicantRole)}
            />
          )}
          {request.ownershipDocType && (
            <InfoRow
              label="نوع وثيقة الإثبات"
              value={getOwnershipDocTypeLabel(
                request.applicantRole ?? 'مالك',
                request.ownershipDocType,
              )}
            />
          )}
          {request.ownershipDocNumber && (
            <InfoRow
              label="رقم الوثيقة / الصك / العقد"
              value={request.ownershipDocNumber}
            />
          )}
          {request.ownershipDocDate && (
            <InfoRow
              label="تاريخ إصدار الوثيقة"
              value={request.ownershipDocDate}
            />
          )}
          {request.levelingArea && (
            <InfoRow
              label="مساحة الجزء المراد تسويته"
              value={request.levelingArea}
            />
          )}
          <InfoRow label="مصدر الري" value={request.waterSource || '—'} />
          {request.declarantName && (
            <InfoRow label="اسم المتقدم (الإقرار)" value={request.declarantName} />
          )}
          {request.applicantSignature && (
            <InfoRow label="التوقيع" value={request.applicantSignature} />
          )}
          {request.declarationDate && (
            <InfoRow label="تاريخ الإقرار" value={request.declarationDate} />
          )}
        </div>
        <div className="mt-4 grid gap-3">
          <InfoRow
            label="الحالة الراهنة"
            value={request.currentUse?.trim() || (showBeneficiaryFullEntry ? '—' : request.currentUse)}
          />
          <InfoRow
            label="تفاصيل خطة الاستصلاح"
            value={
              request.reclamationPlan?.trim() ||
              (showBeneficiaryFullEntry ? '—' : request.reclamationPlan)
            }
          />
          {request.plannedCrops && (
            <InfoRow label="المحاصيل المخططة" value={request.plannedCrops} />
          )}
        </div>

        {(showBeneficiaryFullEntry || request.obstacles?.trim()) && (
          <div className="mt-4">
            <InfoRow
              label="المعوقات"
              value={request.obstacles?.trim() || '—'}
            />
          </div>
        )}

        {showBeneficiaryFullEntry &&
          Boolean(
            request.attachmentDescription?.trim() ||
              request.surveyReport?.description,
          ) && (
            <div className="mt-4">
              <InfoRow
                label="وصف المرفق"
                value={
                  request.attachmentDescription?.trim() ||
                  request.surveyReport?.description ||
                  '—'
                }
              />
            </div>
          )}

        {request.surveyReport && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary-light p-2 text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  {request.attachmentDescription ||
                    request.surveyReport.description ||
                    'مرفق الطلب'}
                </p>
                <p className="text-xs text-slate-500">
                  {request.surveyReport.name} —{' '}
                  {formatFileSize(request.surveyReport.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                openAttachmentInNewTab({
                  ...request.surveyReport!,
                  description:
                    request.attachmentDescription ||
                    request.surveyReport!.description ||
                    'مرفق الطلب',
                })
              }
              className="rounded-lg bg-water px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-800"
            >
              معاينة الملف
            </button>
          </div>
        )}

        {request.requiredAttachments &&
          MANDATORY_ATTACHMENT_ITEMS.some((item) =>
            Boolean(request.requiredAttachments?.[item.key]),
          ) && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-bold text-slate-700">
                المرفقات المطلوبة
              </p>
              {MANDATORY_ATTACHMENT_ITEMS.map((item) => {
                const file = request.requiredAttachments?.[item.key];
                if (!file) return null;
                const itemLabel = getMandatoryAttachmentLabel(
                  item,
                  request.applicantRole,
                  request.ownershipDocType,
                );
                return (
                  <div
                    key={item.key}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-primary-light p-2 text-primary">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800">
                          {itemLabel}
                        </p>
                        <p className="text-xs text-slate-500">
                          {file.name} — {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openAttachmentInNewTab({
                          ...file,
                          description: itemLabel,
                        })
                      }
                      className="rounded-lg bg-water px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-800"
                    >
                      معاينة الملف
                    </button>
                  </div>
                );
              })}
            </div>
          )}

        {(showBeneficiaryFullEntry || request.notes?.trim()) && (
          <div className="mt-4">
            <InfoRow label="ملاحظات" value={request.notes?.trim() || '—'} />
          </div>
        )}
        {currentUser.role !== 'beneficiary' &&
          !showInspectionInTimeline &&
          fieldInspectionSummaryBlocks}
      </section>
      )}

      {isBranchManager && showRequestDetails && (
        <HistoryTable history={request.history} />
      )}

      {usesRequestTabs && showRequestDetails && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setRequestTab('timeline')}
            className="rounded-lg bg-primary px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-dark"
          >
            التالي
          </button>
        </div>
      )}

      {showRequestTimeline && (
        <div className="space-y-5">
          {showInspectionInTimeline && fieldInspectionSummaryBlocks}
          <RequestWorkflowTimeline request={request} />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setRequestTab('details')}
              className="rounded-lg border border-border bg-white px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              السابق
            </button>
            <button
              type="button"
              onClick={() => setRequestTab('procedures')}
              className="rounded-lg bg-primary px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-dark"
            >
              التالي
            </button>
          </div>
        </div>
      )}

      {showRequestDetails &&
        currentUser.role !== 'beneficiary' &&
        currentUser.role !== 'branch_manager' &&
        Boolean(request.landAgencyOpinion) && (
          <section className="grid grid-cols-1 gap-3">
            {request.landAgencyOpinion && (
              <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
                <h4 className="font-bold text-primary">إفادة وكالة الأراضي</h4>
                <p className="mt-2 text-sm">
                  التوصية:{' '}
                  <strong>
                    {
                      RECOMMENDATION_LABELS[
                        request.landAgencyOpinion.recommendation
                      ]
                    }
                  </strong>
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  {request.landAgencyOpinion.text}
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  بواسطة {request.landAgencyOpinion.submittedBy} —{' '}
                  {formatDate(request.landAgencyOpinion.submittedAt)}
                </p>
              </div>
            )}
          </section>
        )}

      {((showRequestProcedures && canOfficerAct) ||
        (showRequestProcedures && canFieldInspect) ||
        (showRequestProcedures && canBranchesAffairsAct) ||
        (showRequestProcedures && canLandOpinion) ||
        (showRequestProcedures && (canManagerAct || canManagerFinal))) && (
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-slate-800">اتخاذ إجراء</h3>

          {canOfficerAct && (
            <div className="space-y-4">
              <div className="space-y-4 rounded-2xl border-2 border-emerald-300 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#006847]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      الإجراء الأول: قبول التدقيق المكتبي وتكليف فني المعاينة
                      الميدانية
                    </span>
                  </h4>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                    المسار النظامي
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="assigned-field-officer"
                      className="mb-1.5 block text-sm font-bold text-slate-700"
                    >
                      تكليف فني الزيارة الميدانية (حسب النطاق الجغرافي
                      للمزرعة):
                    </label>
                    <CustomSelect
                      id="assigned-field-officer"
                      value={assignedFieldOfficer}
                      onChange={setAssignedFieldOfficer}
                      options={FIELD_INSPECTOR_OPTIONS.map((option) => ({
                        value: option,
                        label: option,
                      }))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="officer-directives"
                      className="mb-1.5 block text-sm font-bold text-slate-700"
                    >
                      توجيهات أو ملاحظات لفني الميدان (اختياري):
                    </label>
                    <textarea
                      id="officer-directives"
                      rows={3}
                      value={officerDirectives}
                      onChange={(e) => setOfficerDirectives(e.target.value)}
                      placeholder="مثال: يرجى التركيز على فحص عمق البئر الارتوازي ومعاينة شبكة الري القائمة والتأكد من حدود الصك..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setModal('officer-forward')}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#006847] px-5 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#005239]"
                  >
                    <Check className="h-4 w-4 shrink-0" />
                    <span>
                      تأكيد قبول التدقيق المكتبي وإحالة للمعاينة الميدانية
                    </span>
                    <ArrowLeft className="h-4 w-4 shrink-0" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                  <h5 className="flex items-center gap-1.5 text-sm font-extrabold text-amber-950">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>طلب استكمال نواقص وثائق</span>
                  </h5>
                  <textarea
                    rows={2}
                    value={officerReturnNotes}
                    onChange={(e) => setOfficerReturnNotes(e.target.value)}
                    placeholder="أدخل الوثائق المطلوب استكمالها من المزارع..."
                    className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
                  />
                  <button
                    type="button"
                    onClick={() => setModal('officer-return')}
                    className="w-full rounded-full bg-amber-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-amber-700"
                  >
                    إرسال إشعار النواقص للمستفيد
                  </button>
                </div>

                <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
                  <h5 className="flex items-center gap-1.5 text-sm font-extrabold text-rose-950">
                    <Ban className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>رفض الطلب لعدم انطباق الشروط</span>
                  </h5>
                  <textarea
                    rows={2}
                    value={officerRejectNotes}
                    onChange={(e) => setOfficerRejectNotes(e.target.value)}
                    placeholder="أدخل أسباب الرفض النظامية المعتمدة..."
                    className="w-full rounded-xl border border-rose-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
                  />
                  <button
                    type="button"
                    onClick={() => setModal('officer-reject')}
                    className="w-full rounded-full bg-rose-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-rose-700"
                  >
                    رفض الطلب وحفظ السبب
                  </button>
                </div>
              </div>
            </div>
          )}

          {canManagerAct && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setModal('manager-accept')}
                style={{ minWidth: MANAGER_ACTION_MIN_WIDTH }}
                className={`${ACTION_BTN_BASE} bg-green-700 hover:bg-green-800`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {SEND_TO_BRANCHES_AFFAIRS_LABEL}
              </button>
              <button
                type="button"
                onClick={() => setModal('manager-return')}
                style={{ minWidth: MANAGER_ACTION_MIN_WIDTH }}
                className={`${ACTION_BTN_BASE} bg-amber-600 hover:bg-amber-700`}
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                إرجاع لموظف الفرع
              </button>
              <button
                type="button"
                onClick={() => setModal('manager-reject')}
                style={{ minWidth: MANAGER_ACTION_MIN_WIDTH }}
                className={`${ACTION_BTN_BASE} bg-red-600 hover:bg-red-700`}
              >
                <ThumbsDown className="h-4 w-4 shrink-0" />
                رفض الطلب
              </button>
            </div>
          )}

          {canManagerFinal && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setFinalAcceptOutside(false);
                  setFinalAcceptInside(false);
                  setFinalStartDay('');
                  setFinalStartMonth('');
                  setModal('manager-final-accept');
                }}
                style={{ minWidth: MANAGER_FINAL_ACTION_MIN_WIDTH }}
                className={`${ACTION_BTN_BASE} bg-green-700 hover:bg-green-800`}
              >
                <ThumbsUp className="h-4 w-4 shrink-0" />
                قبول الطلب (قرار نهائي)
              </button>
              <button
                type="button"
                onClick={() => setModal('manager-final-reject')}
                style={{ minWidth: MANAGER_FINAL_ACTION_MIN_WIDTH }}
                className={`${ACTION_BTN_BASE} bg-red-600 hover:bg-red-700`}
              >
                <ThumbsDown className="h-4 w-4 shrink-0" />
                رفض الطلب (قرار نهائي)
              </button>
              {request.landAgencyOpinion && (
                <>
                  <button
                    type="button"
                    onClick={() => setModal('manager-return-land')}
                    style={{ minWidth: MANAGER_FINAL_ACTION_MIN_WIDTH }}
                    className={`${ACTION_BTN_BASE} bg-amber-600 hover:bg-amber-700`}
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    {RETURN_TO_LAND_LABEL}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal('manager-return-officer')}
                    style={{ minWidth: MANAGER_FINAL_ACTION_MIN_WIDTH }}
                    className={`${ACTION_BTN_BASE} bg-amber-600 hover:bg-amber-700`}
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    {RETURN_TO_OFFICER_LABEL}
                  </button>
                </>
              )}
            </div>
          )}

          {canLandOpinion && (
            <button
              type="button"
              onClick={() => setModal('agency-opinion')}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-dark"
            >
              <FileText className="h-4 w-4" />
              تقديم الإفادة
            </button>
          )}

          {canFieldInspect && (
            <div className="space-y-5">
              {!request.fieldInspection?.visitDate ? (
                <div className="space-y-4 rounded-2xl border-2 border-blue-200 bg-blue-50/60 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/70 pb-3">
                    <h4 className="flex items-center gap-2 text-sm font-extrabold text-blue-950">
                      <CalendarCheck className="h-4 w-4 shrink-0 text-blue-700" />
                      <span>
                        المرحلة 1: تحديد موعد الزيارة الميدانية بالتنسيق مع
                        المزارع
                      </span>
                    </h4>
                    <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-bold text-blue-900">
                      بانتظار الجدولة
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-bold text-slate-700">
                        تاريخ المعاينة الميدانية المتفق عليه{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <DatePickerField
                        value={visitDate}
                        onChange={(nextDate) => {
                          setVisitDate(nextDate);
                          setFieldFormError('');
                        }}
                        placeholder="اختر تاريخ المعاينة الميدانية"
                        ariaLabel="تاريخ المعاينة الميدانية المتفق عليه"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-bold text-slate-700">
                        اسم الفني المعاين المسؤول
                      </label>
                      <input
                        type="text"
                        value={inspectorName}
                        readOnly
                        aria-readonly="true"
                        className="w-full cursor-not-allowed rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2.5 text-sm font-bold text-slate-700 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-bold text-slate-700">
                      ملاحظات التنسيق مع المزارع (اختياري):
                    </label>
                    <input
                      type="text"
                      value={scheduleNotes}
                      onChange={(e) => setScheduleNotes(e.target.value)}
                      placeholder="مثال: تم التنسيق مع المزارع هاتفياً على الحضور بالمزرعة الساعة 10 صباحاً..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                  </div>

                  {fieldFormError && (
                    <p className="text-xs font-semibold text-red-600">
                      {fieldFormError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!visitDate) {
                        setFieldFormError('يرجى اختيار تاريخ الزيارة الميدانية');
                        return;
                      }
                      if (!inspectorName.trim()) {
                        setFieldFormError('يرجى التحقق من اسم الفني المعاين');
                        return;
                      }
                      setFieldFormError('');
                      setModal('inspector-schedule');
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-blue-700"
                  >
                    <CalendarCheck className="h-4 w-4 shrink-0" />
                    <span>حفظ موعد الزيارة وإشعار المزارع</span>
                    <ArrowLeft className="h-4 w-4 shrink-0" />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-col justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-blue-950">
                        <CalendarCheck className="h-4 w-4 text-blue-700" />
                        <span>موعد الزيارة الميدانية المجدول:</span>
                        <span className="rounded-lg border border-blue-200 bg-white px-2.5 py-0.5 font-mono text-xs text-blue-900">
                          {request.fieldInspection.visitDate}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-blue-700">
                        الفني المسؤول:{' '}
                        {extractInspectorNameOnly(
                          request.fieldInspection.inspectorName,
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowRescheduleBox((prev) => !prev);
                        setFieldFormError('');
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-bold text-amber-800 shadow-2xs transition hover:bg-amber-50"
                    >
                      <CalendarClock className="h-4 w-4" />
                      <span>إعادة جدولة الموعد</span>
                    </button>
                  </div>

                  {showRescheduleBox && (
                    <div className="space-y-3 rounded-2xl border-2 border-amber-300 bg-amber-50/80 p-4">
                      <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                        <h5 className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                          <CalendarClock className="h-4 w-4 text-amber-700" />
                          <span>إعادة جدولة موعد الزيارة الميدانية</span>
                        </h5>
                        <button
                          type="button"
                          onClick={() => setShowRescheduleBox(false)}
                          className="text-xs font-bold text-slate-500 hover:text-slate-800"
                        >
                          إلغاء
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            التاريخ الجديد للزيارة{' '}
                            <span className="text-red-500">*</span>
                          </label>
                          <DatePickerField
                            value={rescheduleDate}
                            onChange={(nextDate) => {
                              setRescheduleDate(nextDate);
                              setFieldFormError('');
                            }}
                            placeholder="اختر التاريخ الجديد للزيارة"
                            ariaLabel="التاريخ الجديد للزيارة"
                            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            اسم الفني المعاين:
                          </label>
                          <input
                            type="text"
                            value={rescheduleInspector}
                            readOnly
                            aria-readonly="true"
                            className="w-full cursor-not-allowed rounded-xl border border-amber-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          سبب إعادة الجدولة{' '}
                          <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          rows={2}
                          value={rescheduleReason}
                          onChange={(e) => {
                            setRescheduleReason(e.target.value);
                            setFieldFormError('');
                          }}
                          placeholder="اكتب سبب إعادة جدولة الزيارة (مثال: اعتذار المزارع لظرف طارئ، سوء الأحوال الجوية)..."
                          className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-800"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowRescheduleBox(false)}
                          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
                        >
                          تراجع
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const res = scheduleFieldInspection(request.id, {
                              visitDate: rescheduleDate,
                              inspectorName: rescheduleInspector,
                              isReschedule: true,
                              rescheduleReason,
                            });
                            if (!res.ok) {
                              setFieldFormError(
                                res.message || 'يرجى استكمال بيانات الجدولة',
                              );
                              return;
                            }
                            setFieldFormError('');
                            setShowRescheduleBox(false);
                            setRescheduleReason('');
                            showToast('تمت إعادة جدولة موعد الزيارة بنجاح');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
                        >
                          <CalendarCheck className="h-3.5 w-3.5" />
                          <span>تأكيد إعادة الجدولة وحفظ السبب</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-4 rounded-2xl border-2 border-[#006847] bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#006847]">
                        <ClipboardCheck className="h-4 w-4 shrink-0" />
                        <span>
                          المرحلة 2: إدخال بيانات الزيارة الميدانية ورفع التقرير
                          الفني
                        </span>
                      </h4>
                      <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-[#006847]">
                        إحالة للمدير
                      </span>
                    </div>

                    <div className="space-y-5">
                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/40">
                        <div className="border-b border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-extrabold text-slate-800">
                          التقييم الفني الميداني
                        </div>
                        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
                          <div>
                            <label className="mb-1.5 block text-sm font-bold text-slate-700">
                              طبيعة التربة:
                            </label>
                            <CustomSelect
                              value={soilNature}
                              onChange={(nextValue) => {
                                setSoilNature(nextValue as SoilNature);
                                setFieldFormError('');
                              }}
                              options={SOIL_NATURE_OPTIONS.map((option) => ({
                                value: option,
                                label: option,
                              }))}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#006847] focus:ring-2 focus:ring-emerald-200"
                            />
                          </div>

                          <div>
                            <label className="mb-1.5 block text-sm font-bold text-slate-700">
                              مستوى الملوحة:
                            </label>
                            <CustomSelect
                              value={salinityLevel}
                              onChange={(nextValue) => {
                                setSalinityLevel(nextValue as SalinityLevel);
                                setFieldFormError('');
                              }}
                              options={SALINITY_LEVEL_OPTIONS.map((option) => ({
                                value: option,
                                label: option,
                              }))}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#006847] focus:ring-2 focus:ring-emerald-200"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/40">
                        <div className="border-b border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-extrabold text-slate-800">
                          تأكيد الغرض من التسوية
                        </div>
                        <div className="space-y-4 p-4">
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                              <label className="mb-1.5 block text-sm font-bold text-slate-700">
                                تأكيد الغرض من التسوية:
                              </label>
                              <CustomSelect
                                value={purposeConfirmation}
                                onChange={(nextValue) => {
                                  setPurposeConfirmation(nextValue);
                                  setFieldFormError('');
                                }}
                                options={PURPOSE_CONFIRMATION_OPTIONS.map(
                                  (option) => ({
                                    value: option,
                                    label: option,
                                  }),
                                )}
                                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#006847] focus:ring-2 focus:ring-emerald-200"
                              />
                            </div>

                            <div>
                              <label className="mb-1.5 block text-sm font-bold text-slate-700">
                                التوصية:
                              </label>
                              <CustomSelect
                                value={fieldRecommendation}
                                onChange={(nextValue) => {
                                  setFieldRecommendation(
                                    nextValue as FieldInspectionRecommendation,
                                  );
                                  setFieldFormError('');
                                }}
                                options={FIELD_RECOMMENDATION_OPTIONS.map(
                                  (option) => ({
                                    value: option,
                                    label: option,
                                  }),
                                )}
                                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#006847] focus:ring-2 focus:ring-emerald-200"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="mb-1.5 block text-sm font-bold text-slate-700">
                              الملاحظات الفنية:
                            </label>
                            <textarea
                              rows={3}
                              value={technicalNotes}
                              onChange={(e) => {
                                setTechnicalNotes(e.target.value);
                                setFieldFormError('');
                              }}
                              placeholder="أدخل الملاحظات الفنية..."
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {fieldFormError && (
                      <p className="text-xs font-semibold text-red-600">
                        {fieldFormError}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setFieldFormError('');
                        setModal('inspector-submit');
                      }}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#006847] px-5 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#005239]"
                    >
                      <ClipboardCheck className="h-4 w-4 shrink-0" />
                      <span>
                        رفع التقرير الميداني وإحالة المعاملة لمدير الفرع للاعتماد
                      </span>
                      <ArrowLeft className="h-4 w-4 shrink-0" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {canBranchesAffairsAct && (
            <div className="flex flex-wrap gap-2">
              {isBranchesAffairsApproval && (
                <button
                  type="button"
                  onClick={() => setModal('branches-affairs-accept')}
                  style={{ minWidth: BRANCHES_AFFAIRS_ACTION_MIN_WIDTH }}
                  className={`${ACTION_BTN_BASE} bg-green-700 hover:bg-green-800`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  اعتماد وقبول الطلب نهائياً
                </button>
              )}
              {isBranchesAffairsPending && !request.landAgencyOpinion && (
                <button
                  type="button"
                  onClick={() => setModal('branches-affairs-send-land')}
                  style={{ minWidth: BRANCHES_AFFAIRS_ACTION_MIN_WIDTH }}
                  className={`${ACTION_BTN_BASE} bg-water hover:bg-cyan-800`}
                >
                  <Building2 className="h-4 w-4 shrink-0" />
                  {SEND_TO_LAND_LABEL}
                </button>
              )}
              <button
                type="button"
                onClick={() => setModal('branches-affairs-return')}
                style={{ minWidth: BRANCHES_AFFAIRS_ACTION_MIN_WIDTH }}
                className={`${ACTION_BTN_BASE} bg-amber-600 hover:bg-amber-700`}
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                إرجاع إلى مدير الفرع
              </button>
              <button
                type="button"
                onClick={() => setModal('branches-affairs-reject')}
                style={{ minWidth: BRANCHES_AFFAIRS_ACTION_MIN_WIDTH }}
                className={`${ACTION_BTN_BASE} bg-red-600 hover:bg-red-700`}
              >
                <ThumbsDown className="h-4 w-4 shrink-0" />
                رفض الطلب
              </button>
            </div>
          )}
        </section>
      )}

      {showRequestProcedures &&
        !(
          canOfficerAct ||
          canFieldInspect ||
          canBranchesAffairsAct ||
          canLandOpinion ||
          canManagerAct ||
          canManagerFinal
        ) && (
          <p className="rounded-xl border border-border bg-white px-4 py-6 text-sm text-slate-600">
            لا توجد إجراءات متاحة على هذا الطلب.
          </p>
        )}

      {showRequestProcedures && (
        <div className="flex justify-start">
          <button
            type="button"
            onClick={() => setRequestTab('timeline')}
            className="rounded-lg bg-primary px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-dark"
          >
            السابق
          </button>
        </div>
      )}
      </div>

      {modal === 'officer-forward' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6 fill-[#006847]"
                aria-hidden="true"
              >
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 15.25a1.15 1.15 0 1 1 1.15-1.15A1.15 1.15 0 0 1 12 17.25Zm1.45-5.65-.56.43a1.48 1.48 0 0 0-.59 1.12v.2a.75.75 0 0 1-1.5 0v-.2a2.95 2.95 0 0 1 1.18-2.31l.56-.43a1.25 1.25 0 0 0 .51-1 1.35 1.35 0 0 0-2.69-.18.75.75 0 0 1-1.49-.16 2.85 2.85 0 0 1 5.68.34 2.73 2.73 0 0 1-1.1 2.2Z" />
              </svg>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              تأكيد قبول الطلب وإحالته للمعاينة
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              هل أنت متأكد من قبول التدقيق المكتبي وإحالة الطلب إلى فني الزيارة
              الميدانية؟
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const res = officerDecision(
                    request.id,
                    'forward',
                    undefined,
                    {
                      assignedStaff: assignedFieldOfficer,
                      directives: officerDirectives,
                    },
                  );
                  if (!res.ok) {
                    alert(res.message);
                    return;
                  }
                  setModal(null);
                  showActionSuccess(
                    'تم إنجاز التدقيق المكتبي بنجاح',
                    'تم اعتماد التدقيق المكتبي وإحالة الطلب إلى فني الزيارة الميدانية.',
                    undefined,
                    'الانتقال إلى صندوق فني المعاينة الميدانية',
                  );
                }}
                className="rounded-xl bg-[#006847] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#005239]"
              >
                نعم، تأكيد الإرسال
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl bg-slate-100 px-6 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'officer-reject' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-red-100 bg-red-50">
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6 fill-rose-600"
                aria-hidden="true"
              >
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0ZM12 9a1 1 0 0 1 1 1v4a1 1 0 1 1-2 0v-4a1 1 0 0 1 1-1Zm0 8.5a1.15 1.15 0 1 1 0-2.3 1.15 1.15 0 0 1 0 2.3Z" />
              </svg>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              تأكيد رفض الطلب
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              هل أنت متأكد من رفض هذا الطلب نظامياً؟ لا يمكن التراجع عن هذا
              الإجراء بعد الإرسال.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const reasonText =
                    officerRejectNotes.trim() || 'رفض الطلب لعدم انطباق الشروط';
                  const res = officerDecision(request.id, 'reject', reasonText);
                  if (!res.ok) {
                    alert(res.message);
                    return;
                  }
                  setModal(null);
                  showActionSuccess(
                    'تمت العملية بنجاح',
                    'تم رفض الطلب بنجاح',
                    officerRejectNotes.trim()
                      ? [`سبب الرفض: ${officerRejectNotes.trim()}`]
                      : undefined,
                  );
                }}
                className="rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700"
              >
                نعم، تأكيد الإرسال
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl bg-slate-100 px-6 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'officer-return' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6 fill-[#006847]"
                aria-hidden="true"
              >
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 15.25a1.15 1.15 0 1 1 1.15-1.15A1.15 1.15 0 0 1 12 17.25Zm1.45-5.65-.56.43a1.48 1.48 0 0 0-.59 1.12v.2a.75.75 0 0 1-1.5 0v-.2a2.95 2.95 0 0 1 1.18-2.31l.56-.43a1.25 1.25 0 0 0 .51-1 1.35 1.35 0 0 0-2.69-.18.75.75 0 0 1-1.49-.16 2.85 2.85 0 0 1 5.68.34 2.73 2.73 0 0 1-1.1 2.2Z" />
              </svg>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              تأكيد طلب استكمال النواقص
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              هل أنت متأكد من إرسال إشعار استكمال النواقص إلى المستفيد؟
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const reasonText =
                    officerReturnNotes.trim() ||
                    'استكمال النواقص والمستندات المطلوبة';
                  const res = officerDecision(request.id, 'return', reasonText);
                  if (!res.ok) {
                    alert(res.message);
                    return;
                  }
                  setModal(null);
                  showActionSuccess(
                    'تمت العملية بنجاح',
                    'تم إرسال إشعار استكمال النواقص وإرجاع الطلب إلى المستفيد بنجاح',
                    officerReturnNotes.trim()
                      ? [`الملاحظات: ${officerReturnNotes.trim()}`]
                      : undefined,
                  );
                }}
                className="rounded-xl bg-[#006847] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#005239]"
              >
                نعم، تأكيد الإرسال
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl bg-slate-100 px-6 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'inspector-schedule' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6 fill-[#006847]"
                aria-hidden="true"
              >
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 15.25a1.15 1.15 0 1 1 1.15-1.15A1.15 1.15 0 0 1 12 17.25Zm1.45-5.65-.56.43a1.48 1.48 0 0 0-.59 1.12v.2a.75.75 0 0 1-1.5 0v-.2a2.95 2.95 0 0 1 1.18-2.31l.56-.43a1.25 1.25 0 0 0 .51-1 1.35 1.35 0 0 0-2.69-.18.75.75 0 0 1-1.49-.16 2.85 2.85 0 0 1 5.68.34 2.73 2.73 0 0 1-1.1 2.2Z" />
              </svg>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              تأكيد جدولة موعد الزيارة
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              هل أنت متأكد من اعتماد موعد الزيارة الميدانية بتاريخ (
              <span dir="ltr">{formatVisitDateDisplay(visitDate)}</span>) وإشعار
              المزارع؟
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const res = scheduleFieldInspection(request.id, {
                    visitDate,
                    inspectorName,
                    scheduleNotes,
                  });
                  if (!res.ok) {
                    setModal(null);
                    setFieldFormError(
                      res.message || 'يرجى استكمال الحقول المطلوبة',
                    );
                    return;
                  }
                  setModal(null);
                  setFieldFormError('');
                  showActionSuccess(
                    'تمت الجدولة بنجاح',
                    `تمت جدولة موعد الزيارة الميدانية بتاريخ ${formatVisitDateDisplay(visitDate)} بنجاح.`,
                    undefined,
                    'المتابعة إلى إدخال بيانات الزيارة',
                    () => setRequestTab('procedures'),
                  );
                }}
                className="rounded-xl bg-[#006847] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#005239]"
              >
                نعم، تأكيد الإرسال
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl bg-slate-100 px-6 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'inspector-submit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6 fill-[#006847]"
                aria-hidden="true"
              >
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 15.25a1.15 1.15 0 1 1 1.15-1.15A1.15 1.15 0 0 1 12 17.25Zm1.45-5.65-.56.43a1.48 1.48 0 0 0-.59 1.12v.2a.75.75 0 0 1-1.5 0v-.2a2.95 2.95 0 0 1 1.18-2.31l.56-.43a1.25 1.25 0 0 0 .51-1 1.35 1.35 0 0 0-2.69-.18.75.75 0 0 1-1.49-.16 2.85 2.85 0 0 1 5.68.34 2.73 2.73 0 0 1-1.1 2.2Z" />
              </svg>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              تأكيد رفع التقرير الميداني
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              هل أنت متأكد من اعتماد نتائج المعاينة الفنية ورفع التقرير إلى مدير
              الفرع للاعتماد النهائي؟
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const res = submitFieldInspectionReport(request.id, {
                    soilNature,
                    salinityLevel,
                    purposeConfirmation,
                    recommendation: fieldRecommendation,
                    technicalNotes,
                  });
                  if (!res.ok) {
                    setModal(null);
                    setFieldFormError(
                      res.message || 'يرجى استكمال بيانات التقرير الفني',
                    );
                    return;
                  }
                  setModal(null);
                  setFieldFormError('');
                  showActionSuccess(
                    'تم رفع التقرير الميداني بنجاح',
                    'تم رفع التقرير الميداني وإحالة الطلب إلى مدير الفرع للاعتماد.',
                    undefined,
                    'الانتقال إلى صندوق اعتماد مدير الفرع',
                    () => {
                      loginAs('u-manager');
                      navigate('/app');
                    },
                  );
                }}
                className="rounded-xl bg-[#006847] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#005239]"
              >
                نعم، تأكيد الإرسال
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl bg-slate-100 px-6 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}

      <ActionModal
        open={modal === 'manager-accept'}
        title="تأكيد الإرسال إلى الإدارة العامة لشؤون الفروع"
        description="هل أنت متأكد من إرسال الطلب إلى الإدارة العامة لشؤون الفروع؟"
        confirmLabel="نعم، تأكيد الإرسال"
        cancelLabel="تراجع"
        onClose={() => setModal(null)}
        onConfirm={() => {
          const res = managerDecision(request.id, 'accept');
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم الإرسال بنجاح',
            'تم إرسال الطلب إلى الإدارة العامة لشؤون الفروع للمراجعة والاعتماد.',
            undefined,
            'الانتقال إلى صندوق الإدارة العامة لشؤون الفروع',
            () => {
              loginAs('u-branches-affairs');
              navigate('/app');
            },
          );
        }}
      />

      <ActionModal
        open={modal === 'branches-affairs-accept'}
        title="تأكيد اعتماد وقبول الطلب نهائياً"
        description="هل أنت متأكد من اعتماد وقبول الطلب نهائياً؟"
        confirmLabel="نعم، تأكيد الاعتماد"
        cancelLabel="تراجع"
        onClose={() => setModal(null)}
        onConfirm={() => {
          const res = branchesAffairsDecision(request.id, 'accept');
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم اعتماد الطلب نهائياً',
            'تم قبول الطلب واعتماده من الإدارة العامة لشؤون الفروع بنجاح.',
          );
        }}
      />

      <ActionModal
        open={modal === 'branches-affairs-send-land'}
        title="تأكيد الإرسال إلى وكالة الأراضي"
        description="هل أنت متأكد من إرسال الطلب إلى وكالة الأراضي لتقديم الإفادة؟"
        confirmLabel="نعم، تأكيد الإرسال"
        cancelLabel="تراجع"
        onClose={() => setModal(null)}
        onConfirm={() => {
          const res = branchesAffairsDecision(request.id, 'send-land');
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم الإرسال بنجاح',
            'تم إرسال الطلب إلى وكالة الأراضي لتقديم الإفادة.',
            undefined,
            'الانتقال إلى صندوق وكالة الأراضي',
            () => {
              loginAs('u-land');
              navigate('/app');
            },
          );
        }}
      />

      <ActionModal
        open={modal === 'branches-affairs-return'}
        title="إرجاع الطلب إلى مدير الفرع"
        confirmLabel="تأكيد الإرجاع"
        confirmTone="warning"
        requireReason
        reasonLabel="شرح سبب الإرجاع"
        onClose={() => setModal(null)}
        onConfirm={(reason) => {
          const res = branchesAffairsDecision(request.id, 'return', reason);
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showToast('تم إرجاع الطلب إلى مدير الفرع');
        }}
      />

      <ActionModal
        open={modal === 'branches-affairs-reject'}
        title="رفض الطلب"
        confirmLabel="تأكيد الرفض"
        confirmTone="danger"
        requireReason
        reasonLabel="شرح سبب الرفض"
        onClose={() => setModal(null)}
        onConfirm={(reason) => {
          const res = branchesAffairsDecision(request.id, 'reject', reason);
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم رفض الطلب',
            'تم رفض الطلب من الإدارة العامة لشؤون الفروع بنجاح.',
          );
        }}
      />

      <ActionModal
        open={modal === 'manager-reject'}
        title="رفض الطلب"
        confirmLabel="تأكيد الرفض"
        confirmTone="danger"
        requireReason
        reasonLabel="شرح سبب الرفض"
        onClose={() => setModal(null)}
        onConfirm={(reason) => {
          const res = managerDecision(request.id, 'reject', reason);
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم رفض الطلب',
            'تم رفض الطلب بنجاح وإنهاء العملية',
          );
        }}
      />

      <ActionModal
        open={modal === 'manager-return'}
        title="إرجاع الطلب لموظف الفرع"
        confirmLabel="تأكيد الإرجاع"
        confirmTone="warning"
        requireReason
        reasonLabel="شرح سبب الإرجاع"
        onClose={() => setModal(null)}
        onConfirm={(reason) => {
          const res = managerDecision(request.id, 'return', reason);
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showToast('تم إرجاع الطلب لموظف الفرع');
        }}
      />

      <ActionModal
        open={modal === 'manager-return-land'}
        title="إرجاع إلى وكالة الأراضي"
        description="سيتم حذف إفادة وكالة الأراضي وإعادة الطلب إليها لتقديم إفادة جديدة"
        confirmLabel="تأكيد الإرجاع"
        confirmTone="warning"
        requireReason
        reasonLabel="شرح سبب الإرجاع"
        onClose={() => setModal(null)}
        onConfirm={(reason) => {
          const res = managerFinalDecision(request.id, 'return-land', reason);
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم الإرجاع بنجاح',
            'تم إرجاع الطلب إلى وكالة الأراضي',
          );
        }}
      />

      <ActionModal
        open={modal === 'manager-return-officer'}
        title="إرجاع إلى موظف الفرع"
        description="سيتم إرجاع الطلب إلى موظف الفرع مع الإبقاء على إفادتي الجهتين"
        confirmLabel="تأكيد الإرجاع"
        confirmTone="warning"
        requireReason
        reasonLabel="شرح سبب الإرجاع"
        onClose={() => setModal(null)}
        onConfirm={(reason) => {
          const res = managerFinalDecision(
            request.id,
            'return-officer',
            reason,
          );
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم الإرجاع بنجاح',
            'تم إرجاع الطلب إلى موظف الفرع',
          );
        }}
      />

      <ActionModal
        open={modal === 'manager-final-accept'}
        title="التوصية النهائية"
        maxWidthClass="max-w-2xl"
        confirmLabel="تنفيذ"
        cancelLabel="إلغاء"
        confirmDisabled={!finalAcceptOutside || !finalAcceptInside}
        onClose={() => setModal(null)}
        onConfirm={() => {
          const res = managerFinalDecision(request.id, 'accept');
          if (res.ok) {
            setModal(null);
            showActionSuccess(
              'تم قبول الطلب',
              'تم قبول الطلب نهائياً بعد الاطلاع على الإفادتين',
            );
          }
        }}
      >
        <div className="space-y-3 rounded-xl border border-border bg-surface/60 p-4 text-right">
          <p className="text-sm font-bold text-slate-800">التوصية النهائية:</p>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-white px-3.5 py-3 text-sm font-semibold leading-6 text-slate-800">
            <input
              type="checkbox"
              checked={finalAcceptOutside}
              onChange={(e) => setFinalAcceptOutside(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-primary"
            />
            <span>
              نؤيد أن الأرض الزراعية للمواطن بحاجة إلى اجراء عمليات تسوية لنقل
              (التربة، أو الصخور ...إلخ) إلى &quot;خارج نطاق المزرعة&quot;.
            </span>
          </label>
          <div className="rounded-lg border border-border bg-white px-3.5 py-3 text-sm font-semibold leading-6 text-slate-800">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={finalAcceptInside}
                onChange={(e) => setFinalAcceptInside(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-primary"
              />
              <span>
                نؤيد أن الأرض الزراعية للمواطن بحاجة إلى اجراء عمليات تسوية
                &quot;داخل نطاق المزرعة&quot;.
              </span>
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 pr-7 text-sm font-semibold text-slate-700">
              <span>لمدة شهر اعتباراً من تاريخ</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={finalStartDay}
                onChange={(e) => setFinalStartDay(e.target.value)}
                aria-label="اليوم"
                className="w-11 rounded border border-border bg-surface px-1.5 py-0.5 text-center text-sm outline-none focus:border-primary"
              />
              <span>/</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={finalStartMonth}
                onChange={(e) => setFinalStartMonth(e.target.value)}
                aria-label="الشهر"
                className="w-11 rounded border border-border bg-surface px-1.5 py-0.5 text-center text-sm outline-none focus:border-primary"
              />
              <span>/ 1447هـ</span>
            </div>
          </div>
        </div>
      </ActionModal>

      <ActionModal
        open={modal === 'manager-final-reject'}
        title="رفض الطلب بعد الإفادتين"
        confirmLabel="تأكيد الرفض النهائي"
        confirmTone="danger"
        requireReason
        reasonLabel="شرح سبب الرفض"
        onClose={() => setModal(null)}
        onConfirm={(reason) => {
          const res = managerFinalDecision(request.id, 'reject', reason);
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم رفض الطلب',
            'تم رفض الطلب نهائياً بعد الاطلاع على الإفادتين',
          );
        }}
      />

      <ActionModal
        open={modal === 'agency-opinion'}
        title="تقديم إفادة وكالة الأراضي"
        description="اختر التوصية واكتب نص الإفادة التفصيلي"
        confirmLabel="إرسال الإفادة"
        requireReason
        reasonLabel="نص الإفادة التفصيلي"
        onClose={() => setModal(null)}
        onConfirm={(text) => {
          const res = submitAgencyOpinion(
            request.id,
            'land',
            agencyRec,
            text,
          );
          if (!res.ok) {
            alert(res.message);
            return;
          }
          setModal(null);
          showActionSuccess(
            'تم إرسال الإفادة بنجاح',
            'تم رفع إفادة وكالة الأراضي وإعادة المعاملة إلى الإدارة العامة لشؤون الفروع لاتخاذ القرار.',
            undefined,
            'الانتقال إلى صندوق الإدارة العامة لشؤون الفروع',
            () => {
              loginAs('u-branches-affairs');
              navigate('/app');
            },
          );
        }}
      >
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            التوصية <span className="text-red-500">*</span>
          </label>
          <CustomSelect
            value={agencyRec}
            onChange={(nextValue) =>
              setAgencyRec(nextValue as Recommendation)
            }
            options={[
              { value: 'approve', label: 'موافقة' },
              { value: 'reject', label: 'عدم موافقة' },
              { value: 'conditional', label: 'موافقة مشروطة' },
            ]}
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </ActionModal>
    </div>
  );
}
