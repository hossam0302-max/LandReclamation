import { CalendarCheck, ClipboardList, Clock, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { KpiCards, type KpiCardKey } from '../components/KpiCards';
import { RequestList } from '../components/RequestList';
import { useApp } from '../context/AppContext';
import type { Role } from '../types';
import {
  FIELD_INSPECTOR_STATUS_LABELS,
  ROLE_DASHBOARD_TITLES,
  STATUS_LABELS,
} from '../utils/status';

type InspectorFilter = 'all' | 'unscheduled' | 'scheduled';

const KPI_FILTER_ROLES: Role[] = [
  'branch_officer',
  'branch_manager',
  'branches_affairs',
  'land_agency',
];

const GROUP_IN_REVIEW_FILTER = 'قيد المراجعة';

function getStatusFilterForKpi(key: KpiCardKey, role: Role): string {
  switch (key) {
    case 'total':
      return '';
    case 'accepted':
      return STATUS_LABELS.accepted;
    case 'rejected':
      return STATUS_LABELS.rejected;
    case 'returned':
      return STATUS_LABELS.returned_to_officer;
    case 'inReview':
      if (role === 'branch_officer') {
        return STATUS_LABELS.pending_branch_officer;
      }
      if (role === 'land_agency') {
        return STATUS_LABELS.referred_to_agencies;
      }
      return GROUP_IN_REVIEW_FILTER;
  }
}

function getActiveKpiKey(statusFilter: string, role: Role): KpiCardKey | null {
  if (!statusFilter) return 'total';
  if (statusFilter === STATUS_LABELS.accepted) return 'accepted';
  if (statusFilter === STATUS_LABELS.rejected) return 'rejected';
  if (statusFilter === STATUS_LABELS.returned_to_officer) return 'returned';
  if (statusFilter === getStatusFilterForKpi('inReview', role)) {
    return 'inReview';
  }
  return null;
}

export function DashboardPage() {
  const { currentUser, getRequestsForRole, getKpis } = useApp();
  const [inspectorFilter, setInspectorFilter] =
    useState<InspectorFilter>('all');
  const [kpiStatusFilter, setKpiStatusFilter] = useState('');

  useEffect(() => {
    setInspectorFilter('all');
    setKpiStatusFilter('');
  }, [currentUser?.role]);

  const requests = useMemo(
    () =>
      currentUser ? getRequestsForRole(currentUser.role, currentUser.id) : [],
    [currentUser, getRequestsForRole],
  );

  const isFieldInspector = currentUser?.role === 'field_inspector';
  const isKpiFilterRole = Boolean(
    currentUser && KPI_FILTER_ROLES.includes(currentUser.role),
  );

  const inspectorCounts = useMemo(() => {
    const unscheduled = requests.filter(
      (req) => !req.fieldInspection?.visitDate,
    ).length;
    const scheduled = requests.length - unscheduled;
    return {
      all: requests.length,
      unscheduled,
      scheduled,
    };
  }, [requests]);

  const inspectorStatusFilter = useMemo(() => {
    if (inspectorFilter === 'unscheduled') {
      return FIELD_INSPECTOR_STATUS_LABELS.unscheduled;
    }
    if (inspectorFilter === 'scheduled') {
      return FIELD_INSPECTOR_STATUS_LABELS.scheduled;
    }
    return '';
  }, [inspectorFilter]);

  function handleInspectorStatusFilterChange(status: string) {
    if (status === FIELD_INSPECTOR_STATUS_LABELS.unscheduled) {
      setInspectorFilter('unscheduled');
    } else if (status === FIELD_INSPECTOR_STATUS_LABELS.scheduled) {
      setInspectorFilter('scheduled');
    } else {
      setInspectorFilter('all');
    }
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  const kpis = getKpis(currentUser.role, currentUser.id);
  const isBeneficiary = currentUser.role === 'beneficiary';

  const inboxHint = (() => {
    switch (currentUser.role) {
      case 'beneficiary':
        return 'طلباتك المقدمة ومتابعة حالتها';
      case 'branch_officer':
        return 'الطلبات الواردة من المستفيدين والطلبات المرجعة من مدير الفرع';
      case 'field_inspector':
        return 'الطلبات المحالة من موظف الفرع لتحديد موعد الزيارة الميدانية وإعداد التقرير الفني';
      case 'branch_manager':
        return 'الطلبات المحالة بعد المعاينة الميدانية والطلبات بانتظار الإفادات أو القرار النهائي';
      case 'land_agency':
        return 'الطلبات المحالة لتقديم إفادة وكالة الأراضي';
      case 'branches_affairs':
        return 'الطلبات المرسلة من مديري الفروع للاعتماد والمراجعة في الإدارة العامة لشؤون الفروع';
      default:
        return '';
    }
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-800">
            {ROLE_DASHBOARD_TITLES[currentUser.role]}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{inboxHint}</p>
        </div>
        {isBeneficiary && (
          <Link
            to="/requests/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-primary-dark"
          >
            <Plus className="h-4 w-4" />
            طلب استصلاح زراعي جديد
          </Link>
        )}
      </div>

      {isFieldInspector ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(
            [
              {
                key: 'all' as const,
                label: 'الكل',
                count: inspectorCounts.all,
                icon: ClipboardList,
                iconColor: 'text-primary bg-primary-light',
              },
              {
                key: 'unscheduled' as const,
                label: 'محال للمعاينة',
                count: inspectorCounts.unscheduled,
                icon: Clock,
                iconColor: 'text-status-returned bg-amber-50',
              },
              {
                key: 'scheduled' as const,
                label: 'في انتظار المعاينة والقرار',
                count: inspectorCounts.scheduled,
                icon: CalendarCheck,
                iconColor: 'text-status-review bg-blue-50',
              },
            ] as const
          ).map(({ key, label, count, icon: Icon, iconColor }) => {
            const isActive = inspectorFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setInspectorFilter(key)}
                aria-pressed={isActive}
                className={`cursor-pointer rounded-xl border p-4 text-right shadow-sm transition ${
                  isActive
                    ? 'border-emerald-600 bg-emerald-200/75 ring-2 ring-emerald-600/20'
                    : 'border-border bg-card hover:border-emerald-300 hover:bg-emerald-50'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p
                      className={`text-sm ${
                        isActive
                          ? 'font-semibold text-emerald-950'
                          : 'text-slate-500'
                      }`}
                    >
                      {label}
                    </p>
                    <p
                      className={`mt-1 text-2xl font-bold ${
                        isActive ? 'text-emerald-950' : 'text-slate-800'
                      }`}
                    >
                      {count}
                    </p>
                  </div>
                  <div className={`rounded-lg p-2.5 ${iconColor}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <KpiCards
          {...kpis}
          activeKey={
            isKpiFilterRole
              ? getActiveKpiKey(kpiStatusFilter, currentUser.role)
              : undefined
          }
          onSelect={
            isKpiFilterRole
              ? (key) =>
                  setKpiStatusFilter(
                    getStatusFilterForKpi(key, currentUser.role),
                  )
              : undefined
          }
        />
      )}

      <section className="space-y-3">
        <h3 className="text-lg font-bold text-slate-800">قائمة الطلبات</h3>
        <RequestList
          requests={requests}
          statusFilter={
            isFieldInspector
              ? inspectorStatusFilter
              : isKpiFilterRole
                ? kpiStatusFilter
                : undefined
          }
          onStatusFilterChange={
            isFieldInspector
              ? handleInspectorStatusFilterChange
              : isKpiFilterRole
                ? setKpiStatusFilter
                : undefined
          }
        />
      </section>
    </div>
  );
}
