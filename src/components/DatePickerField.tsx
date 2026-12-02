import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

interface DatePickerFieldProps {
  id?: string;
  value: string;
  onChange: (nextDate: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

interface PopoverPosition {
  top: number;
  left: number;
  openUpward: boolean;
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const;

const WEEKDAYS_AR = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'] as const;

function parseIsoDate(value: string): {
  year: number;
  month: number;
  day: number;
} | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const candidate = new Date(year, month, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function DatePickerField({
  id,
  value,
  onChange,
  placeholder = 'اختر التاريخ',
  disabled = false,
  className = '',
  ariaLabel = 'اختيار التاريخ',
}: DatePickerFieldProps) {
  const today = useMemo(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      iso: toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()),
    };
  }, []);

  const parsedValue = useMemo(() => parseIsoDate(value), [value]);

  const [open, setOpen] = useState(false);
  const [showMonthYearPicker, setShowMonthYearPicker] = useState(false);
  const [viewYear, setViewYear] = useState<number>(
    () => parsedValue?.year ?? today.year,
  );
  const [viewMonth, setViewMonth] = useState<number>(
    () => parsedValue?.month ?? today.month,
  );
  const [popoverPos, setPopoverPos] = useState<PopoverPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const dialogId = useId();

  useEffect(() => {
    if (open) {
      setViewYear(parsedValue?.year ?? today.year);
      setViewMonth(parsedValue?.month ?? today.month);
      setShowMonthYearPicker(false);
    }
  }, [open, parsedValue, today.month, today.year]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popupWidth = 324;
    const popupHeight = 390;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < popupHeight && rect.top > popupHeight;

    const maxLeft = Math.max(12, window.innerWidth - popupWidth - 12);
    const alignedRightLeft = rect.right - popupWidth;
    const left = Math.min(Math.max(12, alignedRightLeft), maxLeft);

    setPopoverPos({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      openUpward,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    function handleOutsideMouseDown(event: MouseEvent) {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', handleOutsideMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      year: number;
      month: number;
      day: number;
      iso: string;
      inCurrentMonth: boolean;
    }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
      const day = daysInPrevMonth - i;
      const date = new Date(viewYear, viewMonth - 1, day);
      const y = date.getFullYear();
      const m = date.getMonth();
      cells.push({
        year: y,
        month: m,
        day,
        iso: toIsoDate(y, m, day),
        inCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInCurrentMonth; day += 1) {
      cells.push({
        year: viewYear,
        month: viewMonth,
        day,
        iso: toIsoDate(viewYear, viewMonth, day),
        inCurrentMonth: true,
      });
    }

    let nextDay = 1;
    while (cells.length < 42) {
      const date = new Date(viewYear, viewMonth + 1, nextDay);
      const y = date.getFullYear();
      const m = date.getMonth();
      cells.push({
        year: y,
        month: m,
        day: nextDay,
        iso: toIsoDate(y, m, nextDay),
        inCurrentMonth: false,
      });
      nextDay += 1;
    }

    return cells;
  }, [viewMonth, viewYear]);

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleSelectIso(iso: string) {
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`flex items-center justify-between gap-2 text-right transition ${
          disabled ? 'cursor-not-allowed' : 'cursor-pointer'
        } ${className}`}
      >
        <span
          dir={value ? 'ltr' : 'rtl'}
          className={`min-w-0 flex-1 truncate ${
            value ? 'text-right font-medium text-slate-800' : 'text-slate-400'
          }`}
        >
          {value || placeholder}
        </span>
        <Calendar className="h-4 w-4 shrink-0 text-[#0a8244]" />
      </button>

      {open &&
        popoverPos &&
        createPortal(
          <div
            ref={popoverRef}
            id={dialogId}
            role="dialog"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: popoverPos.top,
              left: popoverPos.left,
              width: 324,
              maxWidth: 'calc(100vw - 24px)',
              transform: popoverPos.openUpward ? 'translateY(-100%)' : undefined,
            }}
            className="z-[100] overflow-hidden rounded-2xl border border-emerald-200/80 bg-[#f2faf5] shadow-2xl"
          >
            {/* الترويسة الخضراء مع زخرفة أوراق النبات */}
            <div className="relative overflow-hidden bg-gradient-to-br from-[#138e50] to-[#096937] px-4 py-4 text-white">
              <svg
                viewBox="0 0 120 120"
                className="pointer-events-none absolute -top-2 -left-2 h-24 w-24 text-emerald-950/20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M96 14C66 18 42 42 38 72c18-6 36-18 48-36-8 22-24 38-46 46-4 10-5 20-5 26h8c1-9 4-18 8-26 24-6 45-28 49-68Z" />
                <path d="M22 34c18 2 32 16 34 34-16-4-28-16-34-34Z" />
              </svg>

              <div
                dir="ltr"
                className="relative flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="الشهر السابق"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowMonthYearPicker((prev) => !prev)}
                  className="cursor-pointer rounded-lg px-2.5 py-1 text-base font-bold tracking-wide text-white transition hover:bg-white/15"
                  title="اضغط لاختيار الشهر والسنة"
                >
                  {ARABIC_MONTHS[viewMonth]} {viewYear}
                </button>

                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="الشهر التالي"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showMonthYearPicker ? (
              <div className="space-y-3 p-3.5">
                <div
                  dir="ltr"
                  className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y - 1)}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-emerald-50 text-[#0a6a38] hover:bg-emerald-100"
                    aria-label="السنة السابقة"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-extrabold text-[#0b5e34]">
                    {viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y + 1)}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-emerald-50 text-[#0a6a38] hover:bg-emerald-100"
                    aria-label="السنة التالية"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {ARABIC_MONTHS.map((monthName, monthIdx) => {
                    const isCurrentMonth = monthIdx === viewMonth;
                    return (
                      <button
                        key={monthName}
                        type="button"
                        onClick={() => {
                          setViewMonth(monthIdx);
                          setShowMonthYearPicker(false);
                        }}
                        className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                          isCurrentMonth
                            ? 'bg-[#0a8244] text-white shadow-xs'
                            : 'bg-white text-[#0b5e34] hover:bg-[#d8f1e2]'
                        }`}
                      >
                        {monthName}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="px-3.5 pt-3 pb-2">
                {/* أيام الأسبوع */}
                <div
                  dir="ltr"
                  className="mb-2 grid grid-cols-7 gap-1.5 text-center"
                >
                  {WEEKDAYS_AR.map((dayName) => (
                    <span
                      key={dayName}
                      className="text-[11px] font-bold text-[#115e37]"
                    >
                      {dayName}
                    </span>
                  ))}
                </div>

                {/* شبكة الأيام */}
                <div dir="ltr" className="grid grid-cols-7 gap-1.5">
                  {calendarCells.map((cell) => {
                    const isSelected = value === cell.iso;
                    const isToday = today.iso === cell.iso;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => handleSelectIso(cell.iso)}
                        className={`flex h-9 cursor-pointer items-center justify-center rounded-lg text-sm transition ${
                          isSelected
                            ? 'bg-[#0a8244] font-bold text-white shadow-xs'
                            : isToday
                              ? 'bg-[#d8f1e2] font-bold text-[#0a6a38] hover:bg-[#bfe7d0]'
                              : cell.inCurrentMonth
                                ? 'bg-white font-semibold text-[#0b5e34] hover:bg-[#d8f1e2]'
                                : 'bg-[#e5f3eb] font-medium text-slate-400 hover:bg-[#d8f1e2] hover:text-slate-600'
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* شريط الأزرار السفلي */}
            <div className="mx-3.5 mt-1 flex items-center justify-between gap-3 border-t border-emerald-200/80 py-3">
              <button
                type="button"
                onClick={() => handleSelectIso(today.iso)}
                className="cursor-pointer rounded-full bg-[#0a8244] px-6 py-1.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#086b38]"
              >
                اليوم
              </button>
              <button
                type="button"
                onClick={() => handleSelectIso('')}
                className="cursor-pointer rounded-full border border-[#0a8244]/50 bg-white px-6 py-1.5 text-sm font-bold text-[#0a8244] transition hover:bg-emerald-50"
              >
                مسح
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
