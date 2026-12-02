import type { RequestStatus } from '../types';
import { getStatusColor, getStatusLabel } from '../utils/status';

export function StatusBadge({
  status,
  forBeneficiary = false,
  label,
  colorClassName,
}: {
  status: RequestStatus;
  forBeneficiary?: boolean;
  label?: string;
  colorClassName?: string;
}) {
  return (
    <span
      className={`inline-flex h-8 min-w-[295px] items-center justify-center rounded-md border px-3 text-center text-xs font-semibold whitespace-nowrap ${colorClassName ?? getStatusColor(status, forBeneficiary)}`}
    >
      {label ?? getStatusLabel(status, forBeneficiary)}
    </span>
  );
}
