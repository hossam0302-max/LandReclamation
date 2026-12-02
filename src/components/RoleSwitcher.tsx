import { Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import type { Role } from '../types';

const SWITCHABLE_ROLES: Role[] = [
  'branch_officer',
  'field_inspector',
  'branch_manager',
  'branches_affairs',
  'land_agency',
];

export function RoleSwitcher() {
  const {
    users,
    currentUser,
    pendingLoginUserId,
    selectPendingLoginUser,
    loginAs,
  } = useApp();
  const navigate = useNavigate();

  const isLoggedIn = Boolean(currentUser);
  const canSwitchRoles = currentUser
    ? SWITCHABLE_ROLES.includes(currentUser.role)
    : false;
  const switchableUsers = SWITCHABLE_ROLES.map((role) =>
    users.find((user) => user.role === role),
  ).filter((user): user is NonNullable<typeof user> => Boolean(user));

  function switchRole(userId: string) {
    if (currentUser?.id === userId) return;
    loginAs(userId);
    navigate('/app');
  }

  return (
    <div className="border-b border-emerald-900/20 bg-[#004d35] text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-2.5 lg:flex-row lg:items-center lg:justify-between">
        <RoleSwitcherStatus
          isLoggedIn={isLoggedIn}
          canSwitchRoles={canSwitchRoles}
          roleLabel={currentUser?.roleLabel}
        />
        {!isLoggedIn && (
          <div className="overflow-x-auto pb-0.5 lg:pb-0">
            <div className="inline-grid grid-flow-col auto-cols-[1fr] gap-1.5">
              {users.map((user) => (
                <RoleButton
                  key={user.id}
                  label={user.roleLabel}
                  active={pendingLoginUserId === user.id}
                  onClick={() => selectPendingLoginUser(user.id)}
                />
              ))}
            </div>
          </div>
        )}
        {canSwitchRoles && (
          <div className="overflow-x-auto pb-0.5 lg:pb-0">
            <div className="inline-grid grid-flow-col auto-cols-[1fr] gap-1.5">
              {switchableUsers.map((user) => (
                <RoleButton
                  key={user.id}
                  label={user.roleLabel}
                  active={currentUser?.id === user.id}
                  onClick={() => switchRole(user.id)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RoleSwitcherStatus({
  isLoggedIn,
  canSwitchRoles,
  roleLabel,
}: {
  isLoggedIn: boolean;
  canSwitchRoles: boolean;
  roleLabel?: string;
}) {
  const hint = !isLoggedIn
    ? 'اختر الدور ثم اضغط زر الدخول'
    : canSwitchRoles
      ? 'يمكنك التبديل بين أدوار الموظفين'
      : 'لتغيير الدور استخدم تسجيل الخروج ثم الدخول مجدداً';

  return (
    <div className="flex shrink-0 flex-col gap-0.5 text-sm">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 shrink-0 opacity-80" />
        <span className="font-medium whitespace-nowrap opacity-90">
          {isLoggedIn
            ? `الجلسة الحالية: ${roleLabel}`
            : 'اختيار الدور'}
        </span>
      </div>
      <span className="text-[11px] text-emerald-100/90">{hint}</span>
    </div>
  );
}

function RoleButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex w-full items-center justify-center rounded-md border border-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
        active
          ? 'bg-slate-700 text-white'
          : 'bg-emerald-50 text-emerald-800 hover:bg-slate-200 hover:text-slate-700'
      }`}
      title={active ? `الدور الحالي: ${label}` : `التبديل إلى: ${label}`}
    >
      {label}
    </button>
  );
}
