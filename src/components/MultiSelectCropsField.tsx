import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeArabicText } from '../utils/arabicSearch';

interface MultiSelectCropsFieldProps {
  options: readonly string[];
  selected: string[];
  onChange: (nextSelected: string[]) => void;
  disabled?: boolean;
  hasError?: boolean;
}

export function MultiSelectCropsField({
  options,
  selected,
  onChange,
  disabled = false,
  hasError = false,
}: MultiSelectCropsFieldProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      return;
    }

    searchInputRef.current?.focus();

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = normalizeArabicText(searchQuery);
    if (!normalizedQuery) return options;
    return options.filter((crop) =>
      normalizeArabicText(crop).includes(normalizedQuery),
    );
  }, [options, searchQuery]);

  const toggleOption = (crop: string) => {
    if (disabled) return;
    const exists = selected.includes(crop);
    const next = exists
      ? selected.filter((item) => item !== crop)
      : [...selected, crop];
    onChange(next);
  };

  const borderClass = hasError
    ? 'border-red-300 focus:border-red-400'
    : 'border-border focus:border-primary';

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="relative">
        <button
          type="button"
          disabled={disabled}
          aria-expanded={open}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-right text-sm outline-none transition focus:ring-2 focus:ring-primary/20 ${
            disabled
              ? 'cursor-not-allowed border-border bg-slate-50 text-slate-700'
              : `bg-white text-slate-800 ${borderClass}`
          }`}
        >
          <span
            className={
              selected.length > 0
                ? 'font-semibold text-slate-800'
                : 'text-slate-400'
            }
          >
            {selected.length > 0
              ? `تم اختيار (${selected.length}) من أصناف المحاصيل`
              : 'اختر أصناف المحاصيل من القائمة'}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && !disabled && (
          <div className="absolute bottom-full left-0 right-0 z-30 mb-1.5 w-full overflow-hidden rounded-xl border border-slate-400 bg-slate-200 shadow-xl">
            <div className="border-b border-slate-300 bg-slate-300/80 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="ابحث عن صنف..."
                  aria-label="بحث في أصناف المحاصيل"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-8 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="مسح البحث"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="max-h-72 divide-y divide-slate-300/80 overflow-y-auto bg-slate-200 p-1">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-6 text-center text-sm text-slate-600">
                  لا توجد أصناف مطابقة لـ «{searchQuery.trim()}»
                </div>
              ) : (
                filteredOptions.map((crop) => {
                  const checked = selected.includes(crop);
                  return (
                    <label
                      key={crop}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                        checked
                          ? 'bg-primary-light font-bold text-primary'
                          : 'text-slate-900 hover:bg-slate-300/70'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOption(crop)}
                        className="h-4 w-4 shrink-0 accent-primary"
                      />
                      <span>{crop}</span>
                    </label>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between border-t border-slate-300 bg-slate-300/90 px-3 py-2 text-xs">
              <span className="font-semibold text-slate-700">
                المختار: {selected.length} / {options.length}
              </span>
              <div className="flex items-center gap-2">
                {selected.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChange([])}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-red-600 hover:bg-red-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    مسح الكل
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md bg-primary px-2.5 py-1 font-bold text-white hover:bg-primary-dark"
                >
                  تم
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div
        role="region"
        aria-label="الأصناف المختارة"
        className={`flex min-h-[48px] w-full flex-wrap items-center gap-2 rounded-lg border px-3 py-2.5 text-sm ${
          disabled
            ? 'cursor-not-allowed border-border bg-slate-50 text-slate-700'
            : `bg-surface/60 text-slate-800 ${borderClass}`
        }`}
      >
        {selected.length === 0 ? (
          <span className="text-slate-400">
            ستظهر الأصناف المختارة هنا بجانب بعضها البعض
          </span>
        ) : (
          selected.map((crop) => (
            <span
              key={crop}
              className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-light px-3.5 py-1.5 text-base font-bold text-primary"
            >
              <span>{crop}</span>
              {!disabled && (
                <button
                  type="button"
                  aria-label={`إزالة ${crop}`}
                  onClick={() => toggleOption(crop)}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full text-primary transition hover:bg-primary hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          ))
        )}
      </div>
    </div>
  );
}
