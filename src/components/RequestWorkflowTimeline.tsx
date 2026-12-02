import {
  AlertCircle,
  CheckCircle2,
  Clock,
  GitCommitHorizontal,
  ListChecks,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { HistoryEntry, ReclamationRequest } from '../types';
import {
  formatDate,
  isReferredToAgency,
  RECOMMENDATION_LABELS,
} from '../utils/status';

type MilestoneTone = 'done' | 'current' | 'returned' | 'rejected' | 'upcoming';

interface WorkflowMilestone {
  id: string;
  title: string;
  badge: string;
  description: string;
  meta?: string;
  tone: MilestoneTone;
}

const DOT_STYLES: Record<MilestoneTone, string> = {
  done: 'bg-[#006847]',
  current: 'bg-amber-500 animate-pulse',
  returned: 'bg-amber-500 animate-pulse',
  rejected: 'bg-red-600',
  upcoming: 'bg-slate-300',
};

const BADGE_STYLES: Record<MilestoneTone, string> = {
  done: 'bg-emerald-100 text-[#006847]',
  current: 'bg-amber-100 text-amber-900',
  returned: 'bg-amber-100 text-amber-900',
  rejected: 'bg-red-100 text-red-800',
  upcoming: 'bg-slate-100 text-slate-600',
};

function findLatestHistory(
  history: HistoryEntry[],
  predicate: (entry: HistoryEntry) => boolean,
): HistoryEntry | undefined {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (predicate(history[i])) return history[i];
  }
  return undefined;
}

function buildWorkflowMilestones(
  request: ReclamationRequest,
): WorkflowMilestone[] {
  const history = request.history ?? [];
  const status = request.status;

  const lastResubmit = findLatestHistory(
    history,
    (h) => h.stage === 'إعادة التقديم' || h.action.includes('إعادة إرساله'),
  );
  const lastOfficerForward = findLatestHistory(
    history,
    (h) =>
      h.stage === 'مراجعة موظف الفرع' &&
      (h.action.includes('تحويل') || h.action.includes('فني الزيارة الميدانية')),
  );
  const lastInspectorSchedule = findLatestHistory(
    history,
    (h) => h.stage === 'المعاينة الميدانية' && h.action.includes('جدولة') || (h.stage === 'المعاينة الميدانية' && h.action.includes('تحديد موعد')),
  );
  const lastInspectorReport = findLatestHistory(
    history,
    (h) => h.stage === 'المعاينة الميدانية' && h.action.includes('التقرير'),
  );
  const lastOfficerReturn = findLatestHistory(
    history,
    (h) => h.stage === 'مراجعة موظف الفرع' && h.action.includes('إرجاع'),
  );
  const lastManagerReturnToOfficer = findLatestHistory(
    history,
    (h) => h.stage === 'مراجعة مدير الفرع' && h.action.includes('موظف الفرع'),
  );
  const lastOfficerReject = findLatestHistory(
    history,
    (h) => h.stage === 'مراجعة موظف الفرع' && h.action.includes('رفض'),
  );
  const lastManagerAction = findLatestHistory(
    history,
    (h) => h.stage === 'مراجعة مدير الفرع',
  );

  const referredLand = isReferredToAgency(request, 'land');
  const hasAnyReferral = referredLand || Boolean(request.landAgencyOpinion);

  // 1. تقديم الطلب من مقدم الطلب
  let step1: WorkflowMilestone;
  if (status === 'draft') {
    step1 = {
      id: 'applicant',
      title: '1. تقديم الطلب من مقدم الطلب (المستفيد)',
      badge: 'مسودة قيد الإعداد',
      description:
        'الطلب محفوظ كمسودة لدى مقدم الطلب ولم يتم إرساله لموظف الفرع بعد.',
      meta: `${request.fullName} — ${formatDate(request.createdAt)}`,
      tone: 'current',
    };
  } else if (status === 'returned_to_beneficiary') {
    step1 = {
      id: 'applicant',
      title: '1. تقديم الطلب ومراجعته من مقدم الطلب (المستفيد)',
      badge: 'مُرجع لمقدم الطلب',
      description: request.returnReason
        ? `تم إرجاع الطلب من موظف الفرع لاستكمال الملاحظات: "${request.returnReason}". الخطوة التالية: تعديل الطلب وإعادة إرساله.`
        : 'تم إرجاع الطلب إلى مقدم الطلب لاستكمال الملاحظات المطلوبة وإعادة إرساله.',
      meta: lastOfficerReturn
        ? `أُرجع بواسطة ${lastOfficerReturn.actorName} — ${formatDate(lastOfficerReturn.date)}`
        : formatDate(request.updatedAt),
      tone: 'returned',
    };
  } else if (lastResubmit) {
    step1 = {
      id: 'applicant',
      title: '1. تقديم الطلب وإعادة الإرسال (المستفيد)',
      badge: 'تم التقديم وإعادة الإرسال',
      description:
        'تم تسجيل الطلب وإعادة إرساله بعد استكمال الملاحظات المطلوبة وإحالته لموظف الفرع.',
      meta: `${request.fullName} — آخر إرسال: ${formatDate(lastResubmit.date)}`,
      tone: 'done',
    };
  } else {
    step1 = {
      id: 'applicant',
      title: '1. التقديم والتسجيل الإلكتروني (مقدم الطلب)',
      badge: 'مكتمل',
      description:
        'تم تسجيل الطلب وإرفاق المستندات عبر البوابة وإرساله إلى موظف الفرع.',
      meta: `${request.fullName} — ${formatDate(request.createdAt)}`,
      tone: 'done',
    };
  }

  // 2. مراجعة موظف الفرع (التدقيق المكتبي)
  let step2: WorkflowMilestone;
  if (status === 'pending_branch_officer') {
    step2 = {
      id: 'officer',
      title: '2. التدقيق المكتبي ومراجعة الوثائق (موظف الفرع)',
      badge: 'قيد المراجعة الحالية',
      description:
        'الطلب لدى موظف الفرع للتحقق من البيانات والمرفقات. الإجراءات المتاحة: قبول وتحويل لمدير الفرع، أو إرجاع لمقدم الطلب، أو رفض الطلب.',
      meta: lastResubmit
        ? `أُعيد إرساله من المستفيد — ${formatDate(lastResubmit.date)}`
        : `بانتظار قرار موظف الفرع منذ ${formatDate(request.updatedAt)}`,
      tone: 'current',
    };
  } else if (status === 'returned_to_officer') {
    step2 = {
      id: 'officer',
      title: '2. التدقيق المكتبي ومراجعة الوثائق (موظف الفرع)',
      badge: 'مُرجع لموظف الفرع',
      description: request.returnReason
        ? `أُعيد الطلب من مدير الفرع إلى موظف الفرع بسبب: "${request.returnReason}". الخطوة التالية: المعالجة وإعادة التحويل لمدير الفرع أو الإرجاع لمقدم الطلب.`
        : 'أُعيد الطلب من مدير الفرع إلى موظف الفرع لاستكمال التدقيق.',
      meta: lastManagerReturnToOfficer
        ? `بواسطة ${lastManagerReturnToOfficer.actorName} — ${formatDate(lastManagerReturnToOfficer.date)}`
        : formatDate(request.updatedAt),
      tone: 'returned',
    };
  } else if (status === 'returned_to_beneficiary') {
    step2 = {
      id: 'officer',
      title: '2. التدقيق المكتبي ومراجعة الوثائق (موظف الفرع)',
      badge: 'تم الإرجاع للمستفيد',
      description:
        'قام موظف الفرع بإرجاع الطلب لمقدم الطلب لاستيفاء النواقص والملاحظات قبل استكمال الإحالة.',
      meta: lastOfficerReturn
        ? `${lastOfficerReturn.actorName} — ${formatDate(lastOfficerReturn.date)}`
        : undefined,
      tone: 'returned',
    };
  } else if (status === 'rejected' && lastOfficerReject && !lastManagerAction) {
    step2 = {
      id: 'officer',
      title: '2. التدقيق المكتبي ومراجعة الوثائق (موظف الفرع)',
      badge: 'تم رفض الطلب',
      description: request.rejectReason
        ? `تم رفض الطلب في مرحلة موظف الفرع: "${request.rejectReason}".`
        : 'تم رفض الطلب وإنهاء المعاملة في مرحلة موظف الفرع.',
      meta: `${lastOfficerReject.actorName} — ${formatDate(lastOfficerReject.date)}`,
      tone: 'rejected',
    };
  } else if (
    status === 'pending_field_inspection' ||
    status === 'pending_branch_manager' ||
    status === 'referred_to_agencies' ||
    status === 'pending_final_decision' ||
    status === 'accepted' ||
    (status === 'rejected' && Boolean(lastOfficerForward))
  ) {
    step2 = {
      id: 'officer',
      title: '2. التدقيق المكتبي ومراجعة الوثائق (موظف الفرع)',
      badge: 'تم التدقيق والإحالة',
      description:
        'تم فحص البيانات والمستندات بنجاح وقبول إحالة الطلب إلى فني الزيارة الميدانية.',
      meta: lastOfficerForward
        ? `${lastOfficerForward.actorName} — ${formatDate(lastOfficerForward.date)}`
        : undefined,
      tone: 'done',
    };
  } else {
    step2 = {
      id: 'officer',
      title: '2. التدقيق المكتبي ومراجعة الوثائق (موظف الفرع)',
      badge: 'بانتظار الإرسال',
      description:
        'تبدأ هذه المرحلة فور إرسال الطلب من مقدم الطلب إلى موظف الفرع.',
      tone: 'upcoming',
    };
  }

  // 3. المعاينة والفحص الميداني (فني الزيارة الميدانية)
  let stepField: WorkflowMilestone;
  if (status === 'pending_field_inspection') {
    const visitScheduled = Boolean(request.fieldInspection?.visitDate);
    stepField = {
      id: 'inspector',
      title: '3. المعاينة والفحص الميداني (فني الزيارة الميدانية)',
      badge: visitScheduled
        ? `مجدولة بتاريخ ${request.fieldInspection?.visitDate}`
        : 'بانتظار تحديد الموعد والزيارة',
      description: visitScheduled
        ? `تم تحديد موعد الزيارة الميدانية (${request.fieldInspection?.inspectorName || request.assignedFieldOfficer || 'فني الميدان'})؛ بانتظار تنفيذ الزيارة ورفع التقرير الفني لمدير الفرع.`
        : 'تمت إحالة الطلب من موظف الفرع؛ الخطوة التالية: تحديد موعد الزيارة الميدانية ثم رفع التقرير الفني.',
      meta: lastInspectorSchedule
        ? `${lastInspectorSchedule.actorName} — ${formatDate(lastInspectorSchedule.date)}`
        : lastOfficerForward
          ? `محال من ${lastOfficerForward.actorName} — ${formatDate(lastOfficerForward.date)}`
          : undefined,
      tone: 'current',
    };
  } else if (
    Boolean(lastInspectorReport) ||
    Boolean(request.fieldInspection?.submittedAt)
  ) {
    stepField = {
      id: 'inspector',
      title: '3. المعاينة والفحص الميداني (فني الزيارة الميدانية)',
      badge: 'تمت المعاينة ورفع التقرير',
      description:
        request.fieldInspection?.technicalNotes ||
        (request.fieldInspection?.recommendation
          ? `التوصية: ${request.fieldInspection.recommendation}`
          : 'تم تنفيذ الزيارة الميدانية وإعداد التقرير الفني وإحالته إلى مدير الفرع.'),
      meta: lastInspectorReport
        ? `${lastInspectorReport.actorName} — ${formatDate(lastInspectorReport.date)}`
        : undefined,
      tone: 'done',
    };
  } else if (
    status === 'pending_branch_manager' ||
    status === 'referred_to_agencies' ||
    status === 'pending_final_decision' ||
    status === 'pending_branches_affairs' ||
    status === 'pending_branches_affairs_approval' ||
    status === 'accepted'
  ) {
    stepField = {
      id: 'inspector',
      title: '3. المعاينة والفحص الميداني (فني الزيارة الميدانية)',
      badge: 'مكتمل',
      description: 'تم استكمال مرحلة الفحص الميداني وإحالة المعاملة لمدير الفرع.',
      tone: 'done',
    };
  } else {
    stepField = {
      id: 'inspector',
      title: '3. المعاينة والفحص الميداني (فني الزيارة الميدانية)',
      badge: 'بانتظار التدقيق المكتبي',
      description:
        'تبدأ بعد قبول موظف الفرع للتدقيق المكتبي وتكليف فني الزيارة الميدانية.',
      tone: 'upcoming',
    };
  }

  // 4. مراجعة مدير الفرع
  let step3: WorkflowMilestone;
  if (status === 'pending_branch_manager') {
    step3 = {
      id: 'manager',
      title: '4. مراجعة مدير الفرع والتوجيه',
      badge: 'قيد المراجعة الحالية',
      description:
        'الطلب لدى مدير الفرع. الإجراءات المتاحة: الإرسال إلى الإدارة العامة لشؤون الفروع، أو الإرجاع لموظف الفرع، أو رفض الطلب.',
      meta: lastInspectorReport
        ? `محال من ${lastInspectorReport.actorName} — ${formatDate(lastInspectorReport.date)}`
        : lastOfficerForward
          ? `محال من ${lastOfficerForward.actorName} — ${formatDate(lastOfficerForward.date)}`
          : undefined,
      tone: 'current',
    };
  } else if (status === 'returned_to_officer') {
    step3 = {
      id: 'manager',
      title: '4. مراجعة مدير الفرع والتوجيه',
      badge: 'أُعيد للخطوة السابقة',
      description:
        'قام مدير الفرع بإرجاع الطلب إلى موظف الفرع، وبانتظار إعادة رفعه بعد استكمال الملاحظات.',
      meta: lastManagerReturnToOfficer
        ? `${lastManagerReturnToOfficer.actorName} — ${formatDate(lastManagerReturnToOfficer.date)}`
        : undefined,
      tone: 'returned',
    };
  } else if (
    status === 'referred_to_agencies' ||
    status === 'pending_final_decision' ||
    status === 'pending_branches_affairs' ||
    status === 'pending_branches_affairs_approval' ||
    status === 'accepted'
  ) {
    step3 = {
      id: 'manager',
      title: '4. مراجعة مدير الفرع والتوجيه',
      badge:
        status === 'pending_branches_affairs' ||
        status === 'pending_branches_affairs_approval' ||
        (status === 'accepted' && !hasAnyReferral)
          ? 'تم الإرسال لشؤون الفروع'
          : 'تمت المراجعة والإحالة',
      description:
        status === 'pending_branches_affairs' ||
        status === 'pending_branches_affairs_approval' ||
        (status === 'accepted' && !hasAnyReferral)
          ? 'قام مدير الفرع بمراجعة الطلب وإرساله إلى الإدارة العامة لشؤون الفروع.'
          : 'قام مدير الفرع بمراجعة الطلب وإحالته للجهات المختصة لأخذ الإفادات.',
      meta: lastManagerAction
        ? `${lastManagerAction.actorName} — ${formatDate(lastManagerAction.date)}`
        : undefined,
      tone: 'done',
    };
  } else if (status === 'rejected' && lastManagerAction) {
    step3 = {
      id: 'manager',
      title: '4. مراجعة مدير الفرع والتوجيه',
      badge: 'تم رفض الطلب',
      description: request.rejectReason
        ? `تم رفض الطلب من مدير الفرع: "${request.rejectReason}".`
        : 'تم رفض الطلب من مدير الفرع وإنهاء العملية.',
      meta: `${lastManagerAction.actorName} — ${formatDate(lastManagerAction.date)}`,
      tone: 'rejected',
    };
  } else {
    step3 = {
      id: 'manager',
      title: '4. مراجعة مدير الفرع والتوجيه',
      badge: 'مرحلة قادمة',
      description:
        'تبدأ بعد استكمال المعاينة الميدانية ورفع التقرير الفني إلى مدير الفرع.',
      tone: 'upcoming',
    };
  }

  // 5. الإدارة العامة لشؤون الفروع
  const lastBranchesAffairsAction = [...history]
    .reverse()
    .find((h) => h.actorRole === 'الإدارة العامة لشؤون الفروع');
  let stepBranchesAffairs: WorkflowMilestone;
  if (
    status === 'pending_branches_affairs' ||
    status === 'pending_branches_affairs_approval'
  ) {
    stepBranchesAffairs = {
      id: 'branches_affairs',
      title: '5. الإدارة العامة لشؤون الفروع',
      badge:
        status === 'pending_branches_affairs_approval'
          ? 'الإدارة العامة لشؤون الفروع - لإتخاذ القرار'
          : 'الإدارة العامة لشؤون الفروع - للمراجعة',
      description:
        status === 'pending_branches_affairs_approval' ||
        Boolean(request.landAgencyOpinion)
          ? 'تم استلام إفادة وكالة الأراضي؛ بانتظار الاعتماد النهائي أو الرفض أو الإرجاع لمدير الفرع.'
          : 'الطلب لدى الإدارة العامة لشؤون الفروع للمراجعة والاعتماد النهائي، أو الإرسال إلى وكالة الأراضي، أو الإرجاع لمدير الفرع.',
      meta: request.landAgencyOpinion
        ? `إفادة وكالة الأراضي: ${request.landAgencyOpinion.submittedBy} — ${formatDate(request.landAgencyOpinion.submittedAt)}`
        : lastManagerAction
          ? `مرسل من ${lastManagerAction.actorName} — ${formatDate(lastManagerAction.date)}`
          : undefined,
      tone: 'current',
    };
  } else if (
    status === 'referred_to_agencies' &&
    lastBranchesAffairsAction
  ) {
    stepBranchesAffairs = {
      id: 'branches_affairs',
      title: '5. الإدارة العامة لشؤون الفروع',
      badge: 'تم الإرسال لوكالة الأراضي',
      description:
        'قامت الإدارة العامة لشؤون الفروع بمراجعة الطلب وإرساله إلى وكالة الأراضي لتقديم الإفادة.',
      meta: `${lastBranchesAffairsAction.actorName} — ${formatDate(lastBranchesAffairsAction.date)}`,
      tone: 'done',
    };
  } else if (
    (status === 'accepted' || status === 'rejected') &&
    lastBranchesAffairsAction
  ) {
    stepBranchesAffairs = {
      id: 'branches_affairs',
      title: '5. الإدارة العامة لشؤون الفروع',
      badge:
        status === 'accepted' ? 'تمت الموافقة والاعتماد' : 'تم الرفض',
      description:
        status === 'accepted'
          ? 'تم اعتماد الطلب من الإدارة العامة لشؤون الفروع.'
          : request.rejectReason
            ? `تم رفض الطلب: "${request.rejectReason}".`
            : 'تم رفض الطلب من الإدارة العامة لشؤون الفروع.',
      meta: `${lastBranchesAffairsAction.actorName} — ${formatDate(lastBranchesAffairsAction.date)}`,
      tone: status === 'accepted' ? 'done' : 'rejected',
    };
  } else {
    stepBranchesAffairs = {
      id: 'branches_affairs',
      title: '5. الإدارة العامة لشؤون الفروع',
      badge: 'مرحلة قادمة',
      description:
        'تُفعّل عند إرسال الطلب من مدير الفرع إلى الإدارة العامة لشؤون الفروع.',
      tone: 'upcoming',
    };
  }

  // 6. إفادة وكالة الأراضي
  let step4: WorkflowMilestone;
  const agencyDetails: string[] = [];
  if (referredLand || request.landAgencyOpinion) {
    agencyDetails.push(
      request.landAgencyOpinion
        ? `وكالة الأراضي: ${RECOMMENDATION_LABELS[request.landAgencyOpinion.recommendation]}`
        : 'وكالة الأراضي: بانتظار الإفادة',
    );
  }

  if (status === 'referred_to_agencies') {
    step4 = {
      id: 'agencies',
      title: '6. إفادة وكالة الأراضي',
      badge: 'بانتظار استكمال الإفادة',
      description:
        agencyDetails.length > 0
          ? agencyDetails.join(' — ')
          : 'الطلب محال إلى وكالة الأراضي لتقديم الإفادة الفنية.',
      tone: 'current',
    };
  } else if (
    (hasAnyReferral || Boolean(request.landAgencyOpinion)) &&
    (status === 'pending_branches_affairs' ||
      status === 'pending_branches_affairs_approval' ||
      status === 'pending_final_decision' ||
      status === 'accepted' ||
      status === 'rejected')
  ) {
    step4 = {
      id: 'agencies',
      title: '6. إفادة وكالة الأراضي',
      badge: 'تم استلام الإفادة',
      description:
        agencyDetails.length > 0
          ? agencyDetails.join(' — ')
          : 'تمت إفادة وكالة الأراضي بنجاح.',
      tone: 'done',
    };
  } else if (
    (status === 'pending_branches_affairs' || status === 'accepted') &&
    !hasAnyReferral
  ) {
    step4 = {
      id: 'agencies',
      title: '6. إفادة وكالة الأراضي',
      badge: 'غير مطلوبة (قرار مباشر من شؤون الفروع)',
      description:
        'الطلب قيد المعالجة أو الاعتماد لدى الإدارة العامة لشؤون الفروع دون إحالة لوكالة الأراضي.',
      tone: 'done',
    };
  } else {
    step4 = {
      id: 'agencies',
      title: '6. إفادة وكالة الأراضي',
      badge: 'مرحلة قادمة (اختيارية)',
      description:
        'تُفعّل عند إرسال الطلب من الإدارة العامة لشؤون الفروع إلى وكالة الأراضي.',
      tone: 'upcoming',
    };
  }

  // 7. القرار النهائي
  let step5: WorkflowMilestone;
  if (status === 'accepted') {
    step5 = {
      id: 'final',
      title: '7. القرار النهائي والاعتماد',
      badge: 'تم القبول النهائي',
      description:
        'تم اعتماد الطلب وقبوله بشكل نهائي وإشعار مقدم الطلب بالقرار.',
      meta: formatDate(request.updatedAt),
      tone: 'done',
    };
  } else if (status === 'rejected') {
    step5 = {
      id: 'final',
      title: '7. القرار النهائي والاعتماد',
      badge: 'تم رفض الطلب',
      description: request.rejectReason
        ? `أُغلقت المعاملة بالرفض: "${request.rejectReason}".`
        : 'أُغلقت المعاملة برفض الطلب.',
      meta: formatDate(request.updatedAt),
      tone: 'rejected',
    };
  } else if (
    status === 'pending_final_decision' ||
    status === 'pending_branches_affairs_approval'
  ) {
    step5 = {
      id: 'final',
      title: '7. القرار النهائي والاعتماد',
      badge:
        status === 'pending_branches_affairs_approval'
          ? 'الإدارة العامة لشؤون الفروع - لإتخاذ القرار'
          : 'بانتظار القرار النهائي',
      description:
        status === 'pending_branches_affairs_approval'
          ? 'تم استلام إفادة وكالة الأراضي؛ الطلب الآن لدى الإدارة العامة لشؤون الفروع للاعتماد النهائي.'
          : 'اكتملت الإفادات المطلوبة؛ بانتظار إصدار القرار النهائي (قبول أو رفض أو إرجاع لاستكمال الملاحظات).',
      tone: 'current',
    };
  } else {
    step5 = {
      id: 'final',
      title: '7. القرار النهائي والاعتماد',
      badge: 'مرحلة قادمة',
      description:
        'يصدر القرار النهائي بعد استكمال مراجعة الموظف والفحص الميداني ومدير الفرع.',
      tone: 'upcoming',
    };
  }

  return [
    step1,
    step2,
    stepField,
    step3,
    stepBranchesAffairs,
    step4,
    step5,
  ];
}

function getEntryDirectionAndStyle(entry: HistoryEntry): {
  direction: string;
  badgeClass: string;
  icon: 'send' | 'return' | 'reject' | 'done';
} {
  const action = entry.action;
  if (action.includes('رفض')) {
    return {
      direction: `${entry.actorRole} ← إنهاء الطلب`,
      badgeClass: 'bg-red-100 text-red-800',
      icon: 'reject',
    };
  }
  if (action.includes('إرجاع')) {
    const target = action.includes('المستفيد')
      ? 'مقدم الطلب'
      : action.includes('موظف الفرع')
        ? 'موظف الفرع'
        : action.includes('مدير الفرع')
          ? 'مدير الفرع'
          : action.includes('وكالة الأراضي')
            ? 'وكالة الأراضي'
            : 'المرحلة السابقة';
    return {
      direction: `${entry.actorRole} ← ${target}`,
      badgeClass: 'bg-amber-100 text-amber-900',
      icon: 'return',
    };
  }
  if (action.includes('إرسال إلى وكالة الأراضي')) {
    return {
      direction: `${entry.actorRole} ← وكالة الأراضي`,
      badgeClass: 'bg-sky-100 text-sky-800',
      icon: 'send',
    };
  }
  if (action.includes('الإدارة العامة لشؤون الفروع')) {
    return {
      direction: 'مدير الفرع ← الإدارة العامة لشؤون الفروع',
      badgeClass: 'bg-sky-100 text-sky-800',
      icon: 'send',
    };
  }
  if (action.includes('قبول التدقيق وإحالة لفني الزيارة الميدانية')) {
    return {
      direction: 'موظف الفرع ← فني الزيارة الميدانية',
      badgeClass: 'bg-sky-100 text-sky-800',
      icon: 'send',
    };
  }
  if (action.includes('موعد الزيارة الميدانية')) {
    return {
      direction: 'فني الزيارة الميدانية (جدولة الموعد)',
      badgeClass: 'bg-sky-100 text-sky-800',
      icon: 'send',
    };
  }
  if (action.includes('التقرير الميداني') || action.includes('التقرير الفني')) {
    return {
      direction: 'فني الزيارة الميدانية ← مدير الفرع',
      badgeClass: 'bg-emerald-100 text-[#006847]',
      icon: 'done',
    };
  }
  if (action.includes('قبول') && !action.includes('تحويل')) {
    return {
      direction: `${entry.actorRole} ← اعتماد الطلب`,
      badgeClass: 'bg-emerald-100 text-[#006847]',
      icon: 'done',
    };
  }
  if (action.includes('تقديم') || action.includes('إرسال')) {
    return {
      direction: 'مقدم الطلب ← موظف الفرع',
      badgeClass: 'bg-emerald-100 text-[#006847]',
      icon: 'send',
    };
  }
  if (action.includes('تحويل')) {
    return {
      direction: 'موظف الفرع ← مدير الفرع',
      badgeClass: 'bg-sky-100 text-sky-800',
      icon: 'send',
    };
  }
  if (action.includes('إحالة')) {
    return {
      direction: `${entry.actorRole} ← وكالة الأراضي`,
      badgeClass: 'bg-sky-100 text-sky-800',
      icon: 'send',
    };
  }
  if (action.includes('إفادة')) {
    return {
      direction: `${entry.actorRole} ← الإدارة العامة لشؤون الفروع`,
      badgeClass: 'bg-emerald-100 text-[#006847]',
      icon: 'done',
    };
  }
  return {
    direction: entry.actorRole,
    badgeClass: 'bg-slate-100 text-slate-700',
    icon: 'send',
  };
}

export function RequestWorkflowTimeline({
  request,
}: {
  request: ReclamationRequest;
}) {
  const milestones = buildWorkflowMilestones(request);
  const chronologicalLogs = [...(request.history ?? [])].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  return (
    <div className="space-y-5">
      {/* سلسلة الاعتماد ومحطات سير العمل */}
      <section className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#006847]">
            <GitCommitHorizontal className="h-4 w-4" />
            <span>سلسلة الاعتماد ومحطات سير العمل</span>
          </h3>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#006847]" />
              مكتمل
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              الخطوة الحالية / مُرجع
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              خطوة قادمة
            </span>
          </div>
        </div>

        <div className="relative space-y-6 border-r-2 border-emerald-300 pr-6">
          {milestones.map((step) => (
            <div key={step.id} className="relative">
              <span
                className={`absolute -right-[33px] top-0.5 h-4 w-4 rounded-full border-2 border-white shadow-xs ${DOT_STYLES[step.tone]}`}
              />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-xs font-extrabold text-slate-900 sm:text-sm">
                    {step.title}
                  </strong>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${BADGE_STYLES[step.tone]}`}
                  >
                    {step.badge}
                  </span>
                </div>
                <p className="text-xs leading-6 text-slate-600">
                  {step.description}
                </p>
                {step.meta && (
                  <p className="text-[11px] font-medium text-slate-400">
                    {step.meta}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* سجل المعاملات والإجراءات التفصيلية */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
            <ListChecks className="h-4 w-4 text-[#006847]" />
            <span>سجل المعاملات والإجراءات التفصيلية</span>
          </h3>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-600 shadow-2xs ring-1 ring-slate-200">
            إجمالي الحركات: {chronologicalLogs.length}
          </span>
        </div>

        {chronologicalLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-6 text-center text-xs text-slate-500">
            لا توجد حركات أو ملاحظات مسجلة على هذا الطلب حتى الآن.
          </div>
        ) : (
          <div className="max-h-96 space-y-2.5 overflow-y-auto pl-1">
            {chronologicalLogs.map((entry, idx) => {
              const info = getEntryDirectionAndStyle(entry);
              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[11px] font-bold text-slate-600">
                        {idx + 1}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${info.badgeClass}`}
                      >
                        {info.icon === 'return' ? (
                          <RotateCcw className="h-3 w-3" />
                        ) : info.icon === 'reject' ? (
                          <XCircle className="h-3 w-3" />
                        ) : info.icon === 'done' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {entry.action}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {info.direction}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400">
                      {formatDate(entry.date)}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-slate-600">
                    <span className="font-bold text-slate-700">
                      منفذ الإجراء:
                    </span>{' '}
                    {entry.actorName} ({entry.actorRole}) —{' '}
                    <span className="text-slate-500">المرحلة: {entry.stage}</span>
                  </p>

                  {entry.notes && entry.notes.trim() && (
                    <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span className="leading-5">{entry.notes}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
