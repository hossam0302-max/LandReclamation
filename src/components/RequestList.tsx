import { ArrowDown, ArrowUp, ArrowUpDown, Eye, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import type { ReclamationRequest, Role } from '../types';
import {
  formatArea,
  formatDate,
  getRoleSpecificBadgeProps,
  getStatusLabel,
  STAFF_IN_REVIEW_STATUSES,
} from '../utils/status';

import { CustomSelect } from './CustomSelect';
import { DatePickerField } from './DatePickerField';
import { StatusBadge } from './StatusBadge';

const GROUP_IN_REVIEW_FILTER = 'قيد المراجعة';

const PAGE_SIZE = 10;

const STAFF_TABLE_ROLES: Role[] = [
  'branch_officer',
  'field_inspector',
  'branch_manager',
  'branches_affairs',
  'land_agency',
];

type SortKey = 'requestNumber' | 'site' | 'area' | 'updatedAt' | 'status';
type SortDirection = 'asc' | 'desc';

interface ColumnFilters {
  requestNumber: string;
  site: string;
  area: string;
  updatedAt: string;
  status: string;
}

const EMPTY_FILTERS: ColumnFilters = {
  requestNumber: '',
  site: '',
  area: '',
  updatedAt: '',
  status: '',
};

function getDisplayStatusInfo(
  req: ReclamationRequest,
  role: Role | undefined,
  isBeneficiary: boolean,
) {
  const badgeProps = getRoleSpecificBadgeProps(req, role);
  const baseLabel = badgeProps.label ?? getStatusLabel(req.status, isBeneficiary);
  const displayLabel =
    role === 'branches_affairs'
      ? baseLabel.replace(/^قيد المراجعة\s*-\s*/, '')
      : baseLabel;
  return {
    displayLabel,
    colorClassName: badgeProps.colorClassName,
  };
}

function getAreaInSqm(req: ReclamationRequest): number {
  return req.areaUnit === 'hectare' ? req.area * 10000 : req.area;
}

function SortIcon({
  active,
  direction,
}: {
  active: boolean;
  direction: SortDirection;
}) {
  if (!active) {
    return <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />;
  }
  return direction === 'asc' ? (
    <ArrowUp className="h-3.5 w-3.5 shrink-0 text-primary" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 shrink-0 text-primary" />
  );
}

export function RequestList({
  requests,
  emptyMessage = 'لا توجد طلبات حالياً',
  statusFilter,
  onStatusFilterChange,
}: {
  requests: ReclamationRequest[];
  emptyMessage?: string;
  statusFilter?: string;
  onStatusFilterChange?: (status: string) => void;
}) {
  const { currentUser } = useApp();
  const isBeneficiary = currentUser?.role === 'beneficiary';
  const enableTableControls = Boolean(
    currentUser && STAFF_TABLE_ROLES.includes(currentUser.role),
  );
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);
  const activeStatusFilter =
    statusFilter !== undefined ? statusFilter : filters.status;

  const requestKey = requests.map((request) => request.id).join('|');

  useEffect(() => {
    setFilters(EMPTY_FILTERS);
    setSortKey(null);
    setSortDirection('asc');
    setPage(1);
  }, [currentUser?.role]);

  const statusOptions = useMemo(() => {
    if (!enableTableControls) return [];
    const seen = new Set<string>();
    const supportsInReviewGroup =
      currentUser?.role === 'branch_manager' ||
      currentUser?.role === 'branches_affairs';
    if (
      supportsInReviewGroup &&
      (activeStatusFilter === GROUP_IN_REVIEW_FILTER ||
        requests.some((req) => STAFF_IN_REVIEW_STATUSES.includes(req.status)))
    ) {
      seen.add(GROUP_IN_REVIEW_FILTER);
    }
    requests.forEach((req) => {
      const { displayLabel } = getDisplayStatusInfo(
        req,
        currentUser?.role,
        isBeneficiary,
      );
      seen.add(displayLabel);
    });
    if (activeStatusFilter) {
      seen.add(activeStatusFilter);
    }
    return Array.from(seen);
  }, [
    activeStatusFilter,
    currentUser?.role,
    enableTableControls,
    isBeneficiary,
    requests,
  ]);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        filters.requestNumber.trim() ||
          filters.site.trim() ||
          filters.area.trim() ||
          filters.updatedAt.trim() ||
          activeStatusFilter.trim(),
      ) || sortKey !== null,
    [activeStatusFilter, filters, sortKey],
  );

  const processedRequests = useMemo(() => {
    if (!enableTableControls) return requests;

    const reqNumQuery = filters.requestNumber.trim().toLowerCase();
    const siteQuery = filters.site.trim().toLowerCase();
    const areaQuery = filters.area.trim().toLowerCase();
    const dateQuery = filters.updatedAt.trim().toLowerCase();
    const statusQuery = activeStatusFilter.trim();

    const filtered = requests.filter((req) => {
      if (
        reqNumQuery &&
        !req.requestNumber.toLowerCase().includes(reqNumQuery)
      ) {
        return false;
      }

      if (siteQuery) {
        const siteText = [req.siteName, req.region, req.governorate]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!siteText.includes(siteQuery)) return false;
      }

      if (areaQuery) {
        const formattedArea = formatArea(req.area, req.areaUnit).toLowerCase();
        const rawArea = String(req.area).toLowerCase();
        if (!formattedArea.includes(areaQuery) && !rawArea.includes(areaQuery)) {
          return false;
        }
      }

      if (dateQuery) {
        const formattedDate = formatDate(req.updatedAt).toLowerCase();
        const isoDate = req.updatedAt.slice(0, 10).toLowerCase();
        const parsed = new Date(req.updatedAt);
        const localIso = Number.isNaN(parsed.getTime())
          ? ''
          : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
        if (
          !formattedDate.includes(dateQuery) &&
          !isoDate.includes(dateQuery) &&
          localIso !== dateQuery
        ) {
          return false;
        }
      }

      if (statusQuery) {
        if (statusQuery === GROUP_IN_REVIEW_FILTER) {
          if (!STAFF_IN_REVIEW_STATUSES.includes(req.status)) {
            return false;
          }
        } else {
          const { displayLabel } = getDisplayStatusInfo(
            req,
            currentUser?.role,
            isBeneficiary,
          );
          if (displayLabel !== statusQuery) return false;
        }
      }

      return true;
    });

    if (!sortKey) return filtered;

    const multiplier = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case 'requestNumber':
          return (
            a.requestNumber.localeCompare(b.requestNumber, 'ar') * multiplier
          );
        case 'site':
          return a.siteName.localeCompare(b.siteName, 'ar') * multiplier;
        case 'area':
          return (getAreaInSqm(a) - getAreaInSqm(b)) * multiplier;
        case 'updatedAt':
          return (
            (Date.parse(a.updatedAt) - Date.parse(b.updatedAt)) * multiplier
          );
        case 'status': {
          const labelA = getDisplayStatusInfo(
            a,
            currentUser?.role,
            isBeneficiary,
          ).displayLabel;
          const labelB = getDisplayStatusInfo(
            b,
            currentUser?.role,
            isBeneficiary,
          ).displayLabel;
          return labelA.localeCompare(labelB, 'ar') * multiplier;
        }
        default:
          return 0;
      }
    });
  }, [
    activeStatusFilter,
    currentUser?.role,
    enableTableControls,
    filters,
    isBeneficiary,
    requests,
    sortDirection,
    sortKey,
  ]);

  const pageCount = Math.max(1, Math.ceil(processedRequests.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRequests = useMemo(
    () =>
      processedRequests.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [processedRequests, currentPage],
  );

  useEffect(() => {
    setPage(1);
  }, [requestKey, filters, activeStatusFilter, sortKey, sortDirection]);

  function toggleSort(key: SortKey) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDirection('asc');
      return;
    }
    if (sortDirection === 'asc') {
      setSortDirection('desc');
      return;
    }
    setSortKey(null);
  }

  function updateFilter<K extends keyof ColumnFilters>(
    key: K,
    value: ColumnFilters[K],
  ) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    if (key === 'status') {
      onStatusFilterChange?.(value);
    }
  }

  function resetAllControls() {
    setFilters(EMPTY_FILTERS);
    onStatusFilterChange?.('');
    setSortKey(null);
    setSortDirection('asc');
  }

  if (!requests.length) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-white p-10 text-center text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-right font-semibold">
                {enableTableControls ? (
                  <button
                    type="button"
                    onClick={() => toggleSort('requestNumber')}
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-primary"
                  >
                    <span>رقم الطلب</span>
                    <SortIcon
                      active={sortKey === 'requestNumber'}
                      direction={sortDirection}
                    />
                  </button>
                ) : (
                  'رقم الطلب'
                )}
              </th>
              <th className="px-4 py-3 text-right font-semibold">
                {enableTableControls ? (
                  <button
                    type="button"
                    onClick={() => toggleSort('site')}
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-primary"
                  >
                    <span>الموقع</span>
                    <SortIcon
                      active={sortKey === 'site'}
                      direction={sortDirection}
                    />
                  </button>
                ) : (
                  'الموقع'
                )}
              </th>
              <th className="px-4 py-3 text-right font-semibold">
                {enableTableControls ? (
                  <button
                    type="button"
                    onClick={() => toggleSort('area')}
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-primary"
                  >
                    <span>المساحة</span>
                    <SortIcon
                      active={sortKey === 'area'}
                      direction={sortDirection}
                    />
                  </button>
                ) : (
                  'المساحة'
                )}
              </th>
              <th className="px-4 py-3 text-right font-semibold">
                {enableTableControls ? (
                  <button
                    type="button"
                    onClick={() => toggleSort('updatedAt')}
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-primary"
                  >
                    <span>تاريخ التحديث</span>
                    <SortIcon
                      active={sortKey === 'updatedAt'}
                      direction={sortDirection}
                    />
                  </button>
                ) : (
                  'تاريخ التحديث'
                )}
              </th>
              <th className="px-4 py-3 text-right font-semibold">
                {enableTableControls ? (
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-primary"
                  >
                    <span>الحالة</span>
                    <SortIcon
                      active={sortKey === 'status'}
                      direction={sortDirection}
                    />
                  </button>
                ) : (
                  'الحالة'
                )}
              </th>
              <th className="px-4 py-3 text-right font-semibold">إجراء</th>
            </tr>
            {enableTableControls && (
              <tr className="border-t border-border bg-slate-100/70">
                <th className="px-3 py-2 font-normal">
                  <input
                    type="search"
                    value={filters.requestNumber}
                    onChange={(e) =>
                      updateFilter('requestNumber', e.target.value)
                    }
                    placeholder="بحث برقم الطلب..."
                    className="w-full min-w-[120px] rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                  />
                </th>
                <th className="px-3 py-2 font-normal">
                  <input
                    type="search"
                    value={filters.site}
                    onChange={(e) => updateFilter('site', e.target.value)}
                    placeholder="بحث بالموقع / المنطقة..."
                    className="w-full min-w-[140px] rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                  />
                </th>
                <th className="px-3 py-2 font-normal">
                  <input
                    type="search"
                    value={filters.area}
                    onChange={(e) => updateFilter('area', e.target.value)}
                    placeholder="بحث بالمساحة..."
                    className="w-full min-w-[100px] rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                  />
                </th>
                <th className="px-3 py-2 font-normal">
                  <DatePickerField
                    value={filters.updatedAt}
                    onChange={(nextDate) => updateFilter('updatedAt', nextDate)}
                    placeholder="بحث بالتاريخ..."
                    ariaLabel="تصفية حسب تاريخ التحديث"
                    className="w-full min-w-[140px] rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                  />
                </th>
                <th className="px-3 py-2 font-normal">
                  <CustomSelect
                    value={activeStatusFilter}
                    onChange={(nextValue) => updateFilter('status', nextValue)}
                    ariaLabel="تصفية حسب الحالة"
                    className="w-full min-w-[200px] rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                    optionClassName="text-xs"
                    options={[
                      { value: '', label: 'جميع الحالات' },
                      ...statusOptions.map((statusLabel) => ({
                        value: statusLabel,
                        label: statusLabel,
                      })),
                    ]}
                  />
                </th>
                <th className="px-3 py-2 text-right font-normal">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetAllControls}
                      className="inline-flex h-8 w-32 items-center justify-center gap-1 rounded-lg border border-border bg-white px-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                      مسح التصفية
                    </button>
                  )}
                </th>
              </tr>
            )}
          </thead>
          <tbody>
            {pageRequests.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  <p>لا توجد طلبات مطابقة لمعايير البحث الحالية.</p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetAllControls}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-primary hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      إعادة ضبط البحث والترتيب
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              pageRequests.map((req) => {
                const viewPath =
                  isBeneficiary && req.status === 'returned_to_beneficiary'
                    ? `/requests/${req.id}/edit`
                    : `/requests/${req.id}`;
                const { displayLabel, colorClassName } = getDisplayStatusInfo(
                  req,
                  currentUser?.role,
                  isBeneficiary,
                );

                return (
                  <tr
                    key={req.id}
                    className="border-t border-border transition-colors hover:bg-emerald-200/65"
                  >
                    <td className="px-4 py-3 font-bold whitespace-nowrap text-primary">
                      {req.requestNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="font-medium">{req.siteName}</div>
                      {(req.region || req.governorate) && (
                        <div className="text-xs text-slate-500">
                          {[req.region, req.governorate]
                            .filter(Boolean)
                            .join(' — ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      {formatArea(req.area, req.areaUnit)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {formatDate(req.updatedAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge
                        status={req.status}
                        forBeneficiary={isBeneficiary}
                        label={displayLabel}
                        colorClassName={colorClassName}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={viewPath}
                        className="inline-flex h-9 w-32 items-center justify-center gap-1.5 rounded-lg bg-primary px-2 text-xs font-bold text-white hover:bg-primary-dark"
                      >
                        <Eye className="h-3.5 w-3.5 shrink-0" />
                        {isBeneficiary &&
                        req.status === 'returned_to_beneficiary'
                          ? 'استكمال الطلب'
                          : 'عرض'}
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
        <p className="text-xs text-slate-500">
          صفحة {currentPage} من {pageCount}
          {enableTableControls &&
            ` — عرض ${processedRequests.length} من أصل ${requests.length} طلب`}
        </p>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
          >
            السابق
          </button>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map(
            (pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setPage(pageNumber)}
                className={`h-8 min-w-8 rounded-lg px-2 text-xs font-bold ${
                  pageNumber === currentPage
                    ? 'bg-primary text-white'
                    : 'border border-border text-slate-700 hover:bg-slate-50'
                }`}
              >
                {pageNumber}
              </button>
            ),
          )}
          <button
            type="button"
            disabled={currentPage === pageCount}
            onClick={() => setPage(currentPage + 1)}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
          >
            التالي
          </button>
        </div>
      </div>
    </div>
  );
}
