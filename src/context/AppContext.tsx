import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AGRICULTURAL_RECORDS } from '../data/agriculturalRecords';
import { isReferredToAgency, STAFF_IN_REVIEW_STATUSES } from '../utils/status';
import {
  createInitialState,
  createManagerStageRequests,
  createStaffInboxRequests,
  SAMPLE_REQUESTS,
  STORAGE_KEY,
  USERS,
} from '../data/mockData';
import type {
  AgencyOpinion,
  AppState,
  FieldInspectionRecommendation,
  HistoryEntry,
  ReclamationRequest,
  Recommendation,
  RequestFormData,
  RequestStatus,
  Role,
  SalinityLevel,
  SoilNature,
  User,
} from '../types';

interface AppContextValue {
  users: User[];
  requests: ReclamationRequest[];
  currentUser: User | null;
  pendingLoginUserId: string | null;
  selectPendingLoginUser: (userId: string) => void;
  login: (nationalId: string, password: string) => { ok: boolean; message?: string };
  loginAs: (userId: string) => void;
  logout: () => void;
  createRequest: (data: RequestFormData) => string;
  saveDraft: (data: RequestFormData) => string;
  updateReturnedRequest: (requestId: string, data: RequestFormData) => void;
  officerDecision: (
    requestId: string,
    decision: 'forward' | 'reject' | 'return',
    reason?: string,
    forwardMeta?: { assignedStaff?: string; directives?: string },
  ) => { ok: boolean; message?: string };
  scheduleFieldInspection: (
    requestId: string,
    payload: {
      visitDate: string;
      inspectorName: string;
      scheduleNotes?: string;
      isReschedule?: boolean;
      rescheduleReason?: string;
    },
  ) => { ok: boolean; message?: string };
  submitFieldInspectionReport: (
    requestId: string,
    payload: {
      soilNature: SoilNature;
      salinityLevel: SalinityLevel;
      phValue?: string;
      purposeConfirmation: string;
      recommendation: FieldInspectionRecommendation;
      technicalNotes: string;
    },
  ) => { ok: boolean; message?: string };
  managerDecision: (
    requestId: string,
    decision:
      | 'accept'
      | 'reject'
      | 'return'
      | 'refer-land'
      | 'refer-industry',
    reason?: string,
  ) => { ok: boolean; message?: string };
  submitAgencyOpinion: (
    requestId: string,
    agency: 'land' | 'industry',
    recommendation: Recommendation,
    text: string,
  ) => { ok: boolean; message?: string };
  managerFinalDecision: (
    requestId: string,
    decision:
      | 'accept'
      | 'reject'
      | 'return-land'
      | 'return-industry'
      | 'return-officer',
    reason?: string,
  ) => { ok: boolean; message?: string };
  branchesAffairsDecision: (
    requestId: string,
    decision: 'accept' | 'reject' | 'return' | 'send-land',
    reason?: string,
  ) => { ok: boolean; message?: string };
  getRequestsForRole: (role: Role, userId: string) => ReclamationRequest[];
  getKpis: (role: Role, userId: string) => {
    total: number;
    inReview: number;
    accepted: number;
    rejected: number;
    returned: number;
  };
}

const AppContext = createContext<AppContextValue | null>(null);

const SESSION_USER_KEY = `${STORAGE_KEY}-session-user`;

function readSessionUserId(): string | null {
  try {
    return sessionStorage.getItem(SESSION_USER_KEY);
  } catch {
    return null;
  }
}

function writeSessionUserId(userId: string | null) {
  try {
    if (userId) sessionStorage.setItem(SESSION_USER_KEY, userId);
    else sessionStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // تجاهل قيود التخزين في بعض أوضاع المتصفح
  }
}

function consumeRequestedUserId(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('login');
    if (!requested || !USERS.some((user) => user.id === requested)) return null;
    params.delete('login');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
    writeSessionUserId(requested);
    return requested;
  } catch {
    return null;
  }
}

function loadState(): AppState {
  const requestedUserId = consumeRequestedUserId();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialState();
      return { ...fresh, currentUserId: requestedUserId ?? readSessionUserId() };
    }
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed.users?.length || !Array.isArray(parsed.requests)) {
      const fresh = createInitialState();
      return requestedUserId ? { ...fresh, currentUserId: requestedUserId } : fresh;
    }

    // الجلسة تُحفظ في sessionStorage فقط:
    // - Refresh في نفس التبويب: تبقى داخل النظام
    // - فتح البرنامج من جديد: العودة لصفحة الدخول
    const sessionUserId = requestedUserId ?? readSessionUserId();
    const currentUserId =
      sessionUserId && USERS.some((u) => u.id === sessionUserId)
        ? sessionUserId
        : null;
    const savedIds = new Set(parsed.requests.map((request) => request.id));
    const managerSeeds = createManagerStageRequests();
    const staffSeeds = createStaffInboxRequests();
    const inspectionSeedMap = new Map(
      [...SAMPLE_REQUESTS, ...managerSeeds, ...staffSeeds]
        .filter((request) => Boolean(request.fieldInspection))
        .map((request) => [request.id, request]),
    );
    const scheduledInspectorSeedMap = new Map(
      staffSeeds
        .filter(
          (request) =>
            request.id.startsWith('req-insp-') &&
            Boolean(request.fieldInspection?.visitDate),
        )
        .map((request) => [request.id, request]),
    );
    const mergedRequests = parsed.requests
      .filter((request) => !request.id.startsWith('req-ind-'))
      .map((request): ReclamationRequest => {
        let next = request;

        if (
          next.id.startsWith('req-insp-') &&
          next.status === 'pending_field_inspection' &&
          !next.fieldInspection?.visitDate &&
          next.history.length <= 2
        ) {
          const seeded = scheduledInspectorSeedMap.get(next.id);
          if (seeded) {
            next = {
              ...next,
              fieldInspection: seeded.fieldInspection,
              updatedAt: seeded.updatedAt,
              history: seeded.history,
            };
          }
        }

        if (!next.fieldInspection) {
          const seeded = inspectionSeedMap.get(next.id);
          if (seeded) {
            next = {
              ...next,
              assignedFieldOfficer:
                next.assignedFieldOfficer ?? seeded.assignedFieldOfficer,
              fieldInspection: seeded.fieldInspection,
              history:
                next.history.length <= 2 && next.status === seeded.status
                  ? seeded.history
                  : next.history,
            };
          } else {
            const reachedManagerOrLater =
              next.status === 'pending_branch_manager' ||
              next.status === 'referred_to_agencies' ||
              next.status === 'pending_final_decision' ||
              next.status === 'pending_branches_affairs' ||
              next.status === 'pending_branches_affairs_approval' ||
              ((next.status === 'accepted' || next.status === 'rejected') &&
                next.history.some(
                  (entry) =>
                    entry.actorRole === 'مدير الفرع' ||
                    entry.actorRole === 'الإدارة العامة لشؤون الفروع',
                ));

            if (reachedManagerOrLater) {
              const fallbackIso = next.updatedAt || next.createdAt;
              const fallbackVisitDate = /^\d{4}-\d{2}-\d{2}/.test(fallbackIso)
                ? fallbackIso.slice(0, 10)
                : '2026-03-15';
              next = {
                ...next,
                assignedFieldOfficer:
                  next.assignedFieldOfficer ??
                  'م. فيصل الغامدي (مهندس زراعي - قطاع الباحة والقرى)',
                fieldInspection: {
                  visitDate: fallbackVisitDate,
                  inspectorName: 'م. فيصل الغامدي',
                  soilNature: 'طينية',
                  salinityLevel: 'منخفض',
                  purposeConfirmation:
                    'تأكد الفني أن هناك حاجة للاستصلاح الزراعي',
                  recommendation: 'موافقة',
                  technicalNotes:
                    'الموقع مناسب ومطابق للاشتراطات الفنية للاستصلاح الزراعي.',
                  submittedAt: fallbackIso,
                },
              };
            }
          }
        }

        if (
          (next.status === 'pending_branches_affairs' ||
            next.status === 'pending_final_decision') &&
          Boolean(next.landAgencyOpinion)
        ) {
          next = {
            ...next,
            status: 'pending_branches_affairs_approval',
          };
        }

        return next;
      });
    const seededRequests = [...managerSeeds, ...staffSeeds].filter(
      (request) => !savedIds.has(request.id),
    );

    return {
      ...parsed,
      users: USERS,
      requests: [...mergedRequests, ...seededRequests],
      currentUserId,
    };
  } catch {
    const fresh = createInitialState();
    return requestedUserId ? { ...fresh, currentUserId: requestedUserId } : fresh;
  }
}

function saveState(state: AppState) {
  writeSessionUserId(state.currentUserId);
  // لا نحفظ الجلسة في localStorage حتى لا تُستعاد بعد إغلاق البرنامج
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...state, currentUserId: null }),
  );
}

function nowIso() {
  return new Date().toISOString();
}

function makeHistory(
  stage: string,
  actor: User,
  action: string,
  notes?: string,
): HistoryEntry {
  return {
    id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    stage,
    actorName: actor.name,
    actorRole: actor.roleLabel,
    date: nowIso(),
    action,
    notes,
  };
}

function updateRequest(
  state: AppState,
  requestId: string,
  updater: (req: ReclamationRequest, actor: User) => ReclamationRequest,
): AppState {
  const actor = state.users.find((u) => u.id === state.currentUserId);
  if (!actor) return state;

  const requests = state.requests.map((req) => {
    if (req.id !== requestId) return req;
    return updater(req, actor);
  });

  return { ...state, requests };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [pendingLoginUserId, setPendingLoginUserId] = useState<string | null>(
    'u-beneficiary',
  );

  const persist = useCallback((next: AppState) => {
    setState(next);
    saveState(next);
  }, []);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.currentUserId, state.users],
  );

  const selectPendingLoginUser = useCallback((userId: string) => {
    setPendingLoginUserId(userId);
  }, []);

  const login = useCallback((nationalId: string, password: string) => {
    let ok = false;
    let message: string | undefined;

    setState((prev) => {
      const user = prev.users.find(
        (u) => u.nationalId === nationalId.trim() && u.password === password,
      );
      if (!user) {
        message = 'رقم الهوية أو كلمة المرور غير صحيحة';
        return prev;
      }
      ok = true;
      const next = { ...prev, currentUserId: user.id };
      saveState(next);
      return next;
    });

    if (ok) setPendingLoginUserId(null);
    return ok ? { ok: true } : { ok: false, message };
  }, []);

  const loginAs = useCallback((userId: string) => {
    setState((prev) => {
      const user = prev.users.find((u) => u.id === userId);
      if (!user) return prev;
      const next = { ...prev, currentUserId: user.id };
      saveState(next);
      return next;
    });
    setPendingLoginUserId(null);
  }, []);

  const logout = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, currentUserId: null };
      saveState(next);
      return next;
    });
    setPendingLoginUserId('u-beneficiary');
  }, []);

  const mapFormToRequestFields = (data: RequestFormData) => {
    const [latitude = '', longitude = ''] = data.coordinates
      .split(/[،,]/)
      .map((part) => part.trim());
    const waterSource = data.irrigationSources
      .map((source) =>
        source === 'أخرى' && data.irrigationOther.trim()
          ? data.irrigationOther.trim()
          : source,
      )
      .join('، ');

    return {
      fullName: data.fullName.trim(),
      nationalId: data.nationalId.trim(),
      mobile: data.mobile.trim(),
      email: data.email.trim(),
      address: data.address.trim(),
      applicantType:
        data.applicantRole === 'مستأجر / حائز'
          ? ('tenant' as const)
          : data.applicantRole === 'وريث مفوض' ||
              data.applicantRole === 'مستثمر'
            ? ('agent' as const)
            : ('owner' as const),
      region: data.address.trim(),
      governorate: '',
      siteName: data.landLocation.trim(),
      deedNumber: data.deedNumber.trim(),
      applicantRole: data.applicantRole,
      ownershipDocType: data.ownershipDocType,
      ownershipDocNumber: data.ownershipDocNumber.trim(),
      ownershipDocDate: data.ownershipDocDate,
      agriculturalRecordId: data.agriculturalRecordId,
      agriculturalRecordNumber:
        AGRICULTURAL_RECORDS.find((r) => r.id === data.agriculturalRecordId)
          ?.recordNumber ?? data.agriculturalRecordNumber.trim(),
      area: Number(data.area) || 0,
      areaUnit: 'sqm' as const,
      latitude,
      longitude,
      coordinates: data.coordinates.trim(),
      soilType: data.soilType,
      currentUse: data.currentUse,
      waterSource,
      purposeAccepted: data.purposeAccepted,
      reclamationPlan: data.reclamationPlan.trim(),
      levelingArea: data.levelingArea,
      plannedCrops: data.plannedCrops.trim(),
      irrigationSources: data.irrigationSources,
      irrigationOther: data.irrigationOther.trim(),
      attachmentDescription: data.attachmentDescription.trim(),
      surveyReport: data.surveyReport
        ? {
            ...data.surveyReport,
            description:
              data.attachmentDescription.trim() ||
              data.surveyReport.description,
          }
        : null,
      requiredAttachments: data.requiredAttachments,
      commitmentsAccepted: data.commitmentsAccepted,
    };
  };

  const createRequest = useCallback(
    (data: RequestFormData) => {
      if (!currentUser) throw new Error('يجب تسجيل الدخول أولاً');
      const seq = state.nextRequestSeq;
      const requestNumber = `REQ-2026-${String(seq).padStart(4, '0')}`;
      const request: ReclamationRequest = {
        id: `req-${Date.now()}`,
        requestNumber,
        status: 'pending_branch_officer',
        createdAt: nowIso(),
        updatedAt: nowIso(),
        beneficiaryId: currentUser.id,
        ...mapFormToRequestFields(data),
        history: [
          makeHistory(
            'تقديم الطلب',
            currentUser,
            'تقديم طلب استصلاح زراعي جديد',
          ),
        ],
      };

      persist({
        ...state,
        requests: [request, ...state.requests],
        nextRequestSeq: seq + 1,
      });

      return requestNumber;
    },
    [currentUser, persist, state],
  );

  const saveDraft = useCallback(
    (data: RequestFormData) => {
      if (!currentUser) throw new Error('يجب تسجيل الدخول أولاً');
      const seq = state.nextRequestSeq;
      const requestNumber = `REQ-2026-${String(seq).padStart(4, '0')}`;
      const mapped = mapFormToRequestFields(data);
      const request: ReclamationRequest = {
        id: `req-${Date.now()}`,
        requestNumber,
        status: 'draft',
        createdAt: nowIso(),
        updatedAt: nowIso(),
        beneficiaryId: currentUser.id,
        ...mapped,
        fullName: mapped.fullName || currentUser.name,
        nationalId: mapped.nationalId || currentUser.nationalId,
        mobile: mapped.mobile || currentUser.mobile || '',
        email: mapped.email || currentUser.email || '',
        history: [
          makeHistory(
            'مسودة',
            currentUser,
            'حفظ الطلب كمسودة',
            'يمكن استكمال الطلب لاحقاً',
          ),
        ],
      };

      persist({
        ...state,
        requests: [request, ...state.requests],
        nextRequestSeq: seq + 1,
      });

      return requestNumber;
    },
    [currentUser, persist, state],
  );

  const updateReturnedRequest = useCallback(
    (requestId: string, data: RequestFormData) => {
      if (!currentUser) return;
      const next = updateRequest(state, requestId, (req, actor) => ({
        ...req,
        ...mapFormToRequestFields(data),
        status: 'pending_branch_officer' as RequestStatus,
        returnReason: undefined,
        updatedAt: nowIso(),
        history: [
          ...req.history,
          req.status === 'draft'
            ? makeHistory(
                'تقديم الطلب',
                actor,
                'إرسال الطلب إلى موظف الفرع',
              )
            : makeHistory(
                'إعادة التقديم',
                actor,
                'تعديل الطلب وإعادة إرساله لموظف الفرع',
                'تم استكمال الملاحظات المطلوبة',
              ),
        ],
      }));
      persist(next);
    },
    [currentUser, persist, state],
  );

  const officerDecision = useCallback(
    (
      requestId: string,
      decision: 'forward' | 'reject' | 'return',
      reason?: string,
      forwardMeta?: { assignedStaff?: string; directives?: string },
    ) => {
      if (decision !== 'forward' && !reason?.trim()) {
        return {
          ok: false,
          message:
            decision === 'reject'
              ? 'يجب كتابة شرح سبب الرفض'
              : 'يجب كتابة شرح سبب الإرجاع',
        };
      }

      const next = updateRequest(state, requestId, (req, actor) => {
        if (decision === 'forward') {
          const opinionsComplete =
            (isReferredToAgency(req, 'land') ||
              isReferredToAgency(req, 'industry')) &&
            (!isReferredToAgency(req, 'land') ||
              Boolean(req.landAgencyOpinion)) &&
            (!isReferredToAgency(req, 'industry') ||
              Boolean(req.industryOpinion));
          const assignedStaff = forwardMeta?.assignedStaff?.trim() || undefined;
          const directives = forwardMeta?.directives?.trim() || undefined;
          const historyNotes = [
            assignedStaff ? `الموظف المكلف: ${assignedStaff}` : '',
            directives ? `التوجيهات والملاحظات: ${directives}` : '',
          ]
            .filter(Boolean)
            .join(' — ');
          return {
            ...req,
            status: opinionsComplete
              ? 'pending_final_decision'
              : 'pending_field_inspection',
            returnReason: undefined,
            assignedFieldOfficer: assignedStaff ?? req.assignedFieldOfficer,
            officerDirectives: directives ?? req.officerDirectives,
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'مراجعة موظف الفرع',
                actor,
                opinionsComplete
                  ? 'قبول التدقيق وتحويل إلى مدير الفرع'
                  : 'قبول التدقيق وإحالة لفني الزيارة الميدانية',
                historyNotes || undefined,
              ),
            ],
          };
        }
        if (decision === 'reject') {
          return {
            ...req,
            status: 'rejected',
            rejectReason: reason!.trim(),
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'مراجعة موظف الفرع',
                actor,
                'رفض الطلب وإنهاء العملية',
                reason!.trim(),
              ),
            ],
          };
        }
        return {
          ...req,
          status: 'returned_to_beneficiary',
          returnReason: reason!.trim(),
          updatedAt: nowIso(),
          history: [
            ...req.history,
            makeHistory(
              'مراجعة موظف الفرع',
              actor,
              'إرجاع الطلب إلى المستفيد',
              reason!.trim(),
            ),
          ],
        };
      });

      persist(next);
      return { ok: true };
    },
    [persist, state],
  );

  const scheduleFieldInspection = useCallback(
    (
      requestId: string,
      payload: {
        visitDate: string;
        inspectorName: string;
        scheduleNotes?: string;
        isReschedule?: boolean;
        rescheduleReason?: string;
      },
    ) => {
      if (!payload.visitDate.trim()) {
        return { ok: false, message: 'يرجى تحديد تاريخ المعاينة الميدانية' };
      }
      if (!payload.inspectorName.trim()) {
        return { ok: false, message: 'يرجى إدخال اسم الفني المعاين المسؤول' };
      }
      if (payload.isReschedule && !payload.rescheduleReason?.trim()) {
        return { ok: false, message: 'يرجى إدخال سبب إعادة الجدولة' };
      }

      const next = updateRequest(state, requestId, (req, actor) => {
        const noteParts = [
          `تاريخ الزيارة: ${payload.visitDate.trim()}`,
          `الفني المسؤول: ${payload.inspectorName.trim()}`,
          payload.isReschedule && payload.rescheduleReason?.trim()
            ? `سبب إعادة الجدولة: ${payload.rescheduleReason.trim()}`
            : payload.scheduleNotes?.trim()
              ? `ملاحظات التنسيق: ${payload.scheduleNotes.trim()}`
              : '',
        ].filter(Boolean);

        return {
          ...req,
          fieldInspection: {
            ...req.fieldInspection,
            visitDate: payload.visitDate.trim(),
            inspectorName: payload.inspectorName.trim(),
            scheduleNotes:
              payload.scheduleNotes?.trim() ??
              req.fieldInspection?.scheduleNotes,
            rescheduleReason: payload.isReschedule
              ? payload.rescheduleReason?.trim()
              : req.fieldInspection?.rescheduleReason,
          },
          updatedAt: nowIso(),
          history: [
            ...req.history,
            makeHistory(
              'المعاينة الميدانية',
              actor,
              payload.isReschedule
                ? 'إعادة جدولة موعد الزيارة الميدانية'
                : 'تحديد موعد الزيارة الميدانية',
              noteParts.join(' — '),
            ),
          ],
        };
      });

      persist(next);
      return { ok: true };
    },
    [persist, state],
  );

  const submitFieldInspectionReport = useCallback(
    (
      requestId: string,
      payload: {
        soilNature: SoilNature;
        salinityLevel: SalinityLevel;
        phValue?: string;
        purposeConfirmation: string;
        recommendation: FieldInspectionRecommendation;
        technicalNotes: string;
      },
    ) => {
      if (!payload.soilNature) {
        return { ok: false, message: 'يرجى تحديد طبيعة التربة' };
      }
      if (!payload.salinityLevel) {
        return { ok: false, message: 'يرجى تحديد مستوى الملوحة' };
      }
      if (!payload.purposeConfirmation) {
        return { ok: false, message: 'يرجى تحديد تأكيد الغرض من التسوية' };
      }
      if (!payload.recommendation) {
        return { ok: false, message: 'يرجى تحديد التوصية' };
      }

      const next = updateRequest(state, requestId, (req, actor) => {
        const opinionsComplete =
          (isReferredToAgency(req, 'land') ||
            isReferredToAgency(req, 'industry')) &&
          (!isReferredToAgency(req, 'land') || Boolean(req.landAgencyOpinion)) &&
          (!isReferredToAgency(req, 'industry') ||
            Boolean(req.industryOpinion));

        const summaryParts = [
          `التوصية: ${payload.recommendation}`,
          `طبيعة التربة: ${payload.soilNature}`,
          `مستوى الملوحة: ${payload.salinityLevel}`,
          payload.phValue?.trim() ? `pH: ${payload.phValue.trim()}` : '',
          `تأكيد الغرض من التسوية: ${payload.purposeConfirmation}`,
          payload.technicalNotes.trim()
            ? `الملاحظات الفنية: ${payload.technicalNotes.trim()}`
            : '',
        ].filter(Boolean);

        return {
          ...req,
          status: opinionsComplete
            ? 'pending_final_decision'
            : 'pending_branch_manager',
          fieldInspection: {
            visitDate: req.fieldInspection?.visitDate || '',
            inspectorName: req.fieldInspection?.inspectorName || actor.name,
            scheduleNotes: req.fieldInspection?.scheduleNotes,
            rescheduleReason: req.fieldInspection?.rescheduleReason,
            soilNature: payload.soilNature,
            salinityLevel: payload.salinityLevel,
            phValue: payload.phValue?.trim(),
            purposeConfirmation: payload.purposeConfirmation,
            recommendation: payload.recommendation,
            technicalNotes: payload.technicalNotes.trim(),
            submittedAt: nowIso(),
          },
          updatedAt: nowIso(),
          history: [
            ...req.history,
            makeHistory(
              'المعاينة الميدانية',
              actor,
              'رفع التقرير الفني وتحويل إلى مدير الفرع',
              summaryParts.join(' — '),
            ),
          ],
        };
      });

      persist(next);
      return { ok: true };
    },
    [persist, state],
  );

  const managerDecision = useCallback(
    (
      requestId: string,
      decision:
        | 'accept'
        | 'reject'
        | 'return'
        | 'refer-land'
        | 'refer-industry',
      reason?: string,
    ) => {
      if ((decision === 'reject' || decision === 'return') && !reason?.trim()) {
        return {
          ok: false,
          message:
            decision === 'reject'
              ? 'يجب كتابة شرح سبب الرفض'
              : 'يجب كتابة شرح سبب الإرجاع',
        };
      }

      const target = state.requests.find((request) => request.id === requestId);
      if (!target) return { ok: false, message: 'الطلب غير موجود' };

      if (decision === 'refer-land' || decision === 'refer-industry') {
        const agency = decision === 'refer-land' ? 'land' : 'industry';
        const canRefer =
          target.status === 'pending_branch_manager' ||
          target.status === 'referred_to_agencies';
        if (!canRefer) {
          return { ok: false, message: 'لا يمكن إحالة الطلب في هذه المرحلة' };
        }
        if (isReferredToAgency(target, agency)) {
          return { ok: false, message: 'تم إحالة الطلب إلى هذه الجهة مسبقاً' };
        }
      }

      const next = updateRequest(state, requestId, (req, actor) => {
        if (decision === 'accept') {
          return {
            ...req,
            status: 'pending_branches_affairs',
            returnReason: undefined,
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'مراجعة مدير الفرع',
                actor,
                'إرسال إلى الإدارة العامة لشؤون الفروع',
              ),
            ],
          };
        }
        if (decision === 'reject') {
          return {
            ...req,
            status: 'rejected',
            rejectReason: reason!.trim(),
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'مراجعة مدير الفرع',
                actor,
                'رفض الطلب مباشرة وإنهاء العملية',
                reason!.trim(),
              ),
            ],
          };
        }
        if (decision === 'return') {
          return {
            ...req,
            status: 'returned_to_officer',
            returnReason: reason!.trim(),
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'مراجعة مدير الفرع',
                actor,
                'إرجاع الطلب إلى موظف الفرع',
                reason!.trim(),
              ),
            ],
          };
        }
        const toLand = decision === 'refer-land';
        return {
          ...req,
          status: 'referred_to_agencies',
          referredToLand: toLand ? true : req.referredToLand === true,
          referredToIndustry: toLand ? req.referredToIndustry === true : true,
          updatedAt: nowIso(),
          history: [
            ...req.history,
            makeHistory(
              'مراجعة مدير الفرع',
              actor,
              toLand
                ? 'إحالة إلى وكالة الأراضي'
                : 'إحالة إلى ممثل وزارة الصناعة',
              toLand
                ? 'طلب إفادة من وكالة الأراضي'
                : 'طلب إفادة من ممثل وزارة الصناعة',
            ),
          ],
        };
      });

      persist(next);
      return { ok: true };
    },
    [persist, state],
  );

  const submitAgencyOpinion = useCallback(
    (
      requestId: string,
      agency: 'land' | 'industry',
      recommendation: Recommendation,
      text: string,
    ) => {
      if (!text.trim()) {
        return { ok: false, message: 'يجب كتابة نص الإفادة التفصيلي' };
      }

      const next = updateRequest(state, requestId, (req, actor) => {
        const opinion: AgencyOpinion = {
          recommendation,
          text: text.trim(),
          submittedAt: nowIso(),
          submittedBy: actor.name,
          submittedByRole: actor.roleLabel,
        };

        const landOpinion =
          agency === 'land' ? opinion : req.landAgencyOpinion;
        const industryOpinion =
          agency === 'industry' ? opinion : req.industryOpinion;
        const nextRequest = {
          ...req,
          landAgencyOpinion: landOpinion,
          industryOpinion,
        };
        const landReady =
          !isReferredToAgency(nextRequest, 'land') || Boolean(landOpinion);
        const industryReady =
          !isReferredToAgency(nextRequest, 'industry') ||
          Boolean(industryOpinion);
        const opinionsReady = landReady && industryReady;
        const stage =
          agency === 'land'
            ? 'إفادة وكالة الأراضي'
            : 'إفادة وزارة الصناعة';
        const action =
          agency === 'land'
            ? 'تقديم إفادة وكالة الأراضي'
            : 'تقديم إفادة وزارة الصناعة';

        const nextStatus: RequestStatus = opinionsReady
          ? 'pending_branches_affairs_approval'
          : 'referred_to_agencies';

        return {
          ...nextRequest,
          status: nextStatus,
          updatedAt: nowIso(),
          history: [
            ...req.history,
            makeHistory(stage, actor, action, text.trim()),
          ],
        };
      });

      persist(next);
      return { ok: true };
    },
    [persist, state],
  );

  const managerFinalDecision = useCallback(
    (
      requestId: string,
      decision:
        | 'accept'
        | 'reject'
        | 'return-land'
        | 'return-industry'
        | 'return-officer',
      reason?: string,
    ) => {
      if (decision === 'reject' && !reason?.trim()) {
        return { ok: false, message: 'يجب كتابة شرح سبب الرفض' };
      }
      if (
        (decision === 'return-land' ||
          decision === 'return-industry' ||
          decision === 'return-officer') &&
        !reason?.trim()
      ) {
        return { ok: false, message: 'يجب كتابة شرح سبب الإرجاع' };
      }

      const target = state.requests.find((r) => r.id === requestId);
      const returning =
        decision === 'return-land' ||
        decision === 'return-industry' ||
        decision === 'return-officer';
      const landReady =
        !target ||
        !isReferredToAgency(target, 'land') ||
        Boolean(target.landAgencyOpinion);
      const industryReady =
        !target ||
        !isReferredToAgency(target, 'industry') ||
        Boolean(target.industryOpinion);
      const bothOpinions = Boolean(
        target?.landAgencyOpinion && target?.industryOpinion,
      );
      if (!target || (returning ? !bothOpinions : !landReady || !industryReady)) {
        return {
          ok: false,
          message: returning
            ? 'لا يمكن الإرجاع قبل وجود الإفادتين'
            : 'لا يمكن اتخاذ القرار النهائي قبل استلام إفادة الجهة المحال إليها',
        };
      }

      const next = updateRequest(state, requestId, (req, actor) => {
        if (decision === 'return-land' || decision === 'return-industry') {
          const toLand = decision === 'return-land';
          return {
            ...req,
            status: 'referred_to_agencies',
            referredToLand: true,
            referredToIndustry: true,
            landAgencyOpinion: toLand ? undefined : req.landAgencyOpinion,
            industryOpinion: toLand ? req.industryOpinion : undefined,
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'مراجعة مدير الفرع',
                actor,
                toLand
                  ? 'إرجاع إلى وكالة الأراضي'
                  : 'إرجاع إلى ممثل وزارة الصناعة',
                reason!.trim(),
              ),
            ],
          };
        }
        if (decision === 'return-officer') {
          return {
            ...req,
            status: 'returned_to_officer',
            returnReason: reason!.trim(),
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'مراجعة مدير الفرع',
                actor,
                'إرجاع إلى موظف الفرع',
                reason!.trim(),
              ),
            ],
          };
        }
        if (decision === 'accept') {
          return {
            ...req,
            status: 'accepted',
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'القرار النهائي لمدير الفرع',
                actor,
                'قبول الطلب بعد الاطلاع على الإفادتين',
              ),
            ],
          };
        }
        return {
          ...req,
          status: 'rejected',
          rejectReason: reason!.trim(),
          updatedAt: nowIso(),
          history: [
            ...req.history,
            makeHistory(
              'القرار النهائي لمدير الفرع',
              actor,
              'رفض الطلب بعد الاطلاع على الإفادتين',
              reason!.trim(),
            ),
          ],
        };
      });

      persist(next);
      return { ok: true };
    },
    [persist, state],
  );

  const branchesAffairsDecision = useCallback(
    (
      requestId: string,
      decision: 'accept' | 'reject' | 'return' | 'send-land',
      reason?: string,
    ) => {
      if ((decision === 'reject' || decision === 'return') && !reason?.trim()) {
        return {
          ok: false,
          message:
            decision === 'reject'
              ? 'يجب كتابة شرح سبب الرفض'
              : 'يجب كتابة شرح سبب الإرجاع',
        };
      }

      const next = updateRequest(state, requestId, (req, actor) => {
        if (decision === 'accept') {
          return {
            ...req,
            status: 'accepted',
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'الإدارة العامة لشؤون الفروع',
                actor,
                'اعتماد وقبول الطلب نهائياً',
              ),
            ],
          };
        }
        if (decision === 'send-land') {
          return {
            ...req,
            status: 'referred_to_agencies',
            referredToLand: true,
            referredToIndustry: false,
            landAgencyOpinion: undefined,
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'الإدارة العامة لشؤون الفروع',
                actor,
                'إرسال إلى وكالة الأراضي',
                'إرسال الطلب إلى وكالة الأراضي لتقديم الإفادة',
              ),
            ],
          };
        }
        if (decision === 'reject') {
          return {
            ...req,
            status: 'rejected',
            rejectReason: reason!.trim(),
            updatedAt: nowIso(),
            history: [
              ...req.history,
              makeHistory(
                'الإدارة العامة لشؤون الفروع',
                actor,
                'رفض الطلب من الإدارة العامة لشؤون الفروع',
                reason!.trim(),
              ),
            ],
          };
        }
        return {
          ...req,
          status: 'pending_branch_manager',
          referredToLand: false,
          landAgencyOpinion: undefined,
          returnReason: reason!.trim(),
          updatedAt: nowIso(),
          history: [
            ...req.history,
            makeHistory(
              'الإدارة العامة لشؤون الفروع',
              actor,
              'إرجاع إلى مدير الفرع',
              reason!.trim(),
            ),
          ],
        };
      });

      persist(next);
      return { ok: true };
    },
    [persist, state],
  );

  const getRequestsForRole = useCallback(
    (role: Role, userId: string) => {
      const list = state.requests;
      switch (role) {
        case 'beneficiary':
          return list.filter((r) => r.beneficiaryId === userId);
        case 'branch_officer':
          // فقط الطلبات في مرحلة موظف الفرع (من المستفيد أو مُرجعة من مدير الفرع)
          return list.filter(
            (r) =>
              r.status === 'pending_branch_officer' ||
              r.status === 'returned_to_officer',
          );
        case 'branch_manager':
          // طلبات مرحلة مدير الفرع: قيد المراجعة، بانتظار القرار النهائي، مقبولة، أو مرفوضة
          return list.filter((r) => {
            const atManagerStage =
              r.status === 'pending_branch_manager' ||
              r.status === 'pending_final_decision';
            const decidedByManager =
              (r.status === 'accepted' || r.status === 'rejected') &&
              r.history.some((h) => h.actorRole === 'مدير الفرع');
            return atManagerStage || decidedByManager;
          });
        case 'field_inspector':
          return list.filter((r) => r.status === 'pending_field_inspection');
        case 'land_agency':
          return list.filter(
            (r) =>
              r.status === 'referred_to_agencies' &&
              isReferredToAgency(r, 'land') &&
              !r.landAgencyOpinion,
          );
        case 'branches_affairs':
          return list.filter(
            (r) =>
              r.status === 'pending_branches_affairs' ||
              r.status === 'pending_branches_affairs_approval' ||
              r.status === 'referred_to_agencies' ||
              r.status === 'pending_final_decision' ||
              r.status === 'accepted' ||
              r.status === 'rejected',
          );
        default:
          return [];
      }
    },
    [state.requests],
  );

  const getKpis = useCallback(
    (role: Role, userId: string) => {
      const list = getRequestsForRole(role, userId);
      const inReviewStatuses: RequestStatus[] =
        role === 'beneficiary'
          ? [...STAFF_IN_REVIEW_STATUSES, 'returned_to_officer']
          : STAFF_IN_REVIEW_STATUSES;
      const returnedStatuses: RequestStatus[] =
        role === 'beneficiary'
          ? ['returned_to_beneficiary']
          : ['returned_to_beneficiary', 'returned_to_officer'];
      return {
        total: list.length,
        inReview: list.filter((r) => inReviewStatuses.includes(r.status)).length,
        accepted: list.filter((r) => r.status === 'accepted').length,
        rejected: list.filter((r) => r.status === 'rejected').length,
        returned: list.filter((r) => returnedStatuses.includes(r.status)).length,
      };
    },
    [getRequestsForRole],
  );

  const value: AppContextValue = {
    users: state.users,
    requests: state.requests,
    currentUser,
    pendingLoginUserId,
    selectPendingLoginUser,
    login,
    loginAs,
    logout,
    createRequest,
    saveDraft,
    updateReturnedRequest,
    officerDecision,
    scheduleFieldInspection,
    submitFieldInspectionReport,
    managerDecision,
    submitAgencyOpinion,
    managerFinalDecision,
    branchesAffairsDecision,
    getRequestsForRole,
    getKpis,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
