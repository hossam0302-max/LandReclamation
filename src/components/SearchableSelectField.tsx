import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeArabicText } from '../utils/arabicSearch';

interface SearchableSelectFieldProps {
  options: readonly string[];
  value: string;
  onChange: (nextValue: string) => void;
  placeholder: string;
  emptyOptionLabel?: string;
  searchPlaceholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  hasError?: boolean;
}

export function SearchableSelectField({
  options,
  value,
  onChange,
  placeholder,
  emptyOptionLabel,
  searchPlaceholder = 'ابحث...',
  ariaLabel = 'بحث في القائمة',
  disabled = false,
  hasError = false,
}: SearchableSelectFieldProps) {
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

  const normalizedQuery = normalizeArabicText(searchQuery);
  const showEmptyOption =
    Boolean(emptyOptionLabel) &&
    (!normalizedQuery ||
      normalizeArabicText(emptyOptionLabel!).includes(normalizedQuery));

  const filteredOptions = useMemo(() => {
    if (!normalizedQuery) return options;
    return options.filter((option) =>
      normalizeArabicText(option).includes(normalizedQuery),
    );
  }, [options, normalizedQuery]);

  const borderClass = hasError
    ? 'border-red-300 focus:border-red-400'
    : 'border-border focus:border-primary';

  return (
    <div ref={containerRef} className="relative">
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
        <span className={value ? 'text-slate-800' : 'text-slate-400'}>
          {value || placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && !disabled && (
        <div className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-border bg-white shadow-lg">
          <div className="border-b border-border bg-surface/70 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={ariaLabel}
                className="w-full rounded-lg border border-border bg-white py-2 pr-9 pl-8 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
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

          <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto p-1">
            {!showEmptyOption && filteredOptions.length === 0 ? (
              <div className="px-3 py-5 text-center text-sm text-slate-500">
                لا توجد نتائج مطابقة لـ «{searchQuery.trim()}»
              </div>
            ) : (
              <>
                {showEmptyOption && emptyOptionLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      setOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-sm transition ${
                      !value
                        ? 'bg-emerald-100 font-bold text-emerald-950 hover:bg-[#006847] hover:text-white'
                        : 'text-slate-500 hover:bg-[#006847] hover:text-white'
                    }`}
                  >
                    <span>{emptyOptionLabel}</span>
                    {!value && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                )}
                {filteredOptions.map((option) => {
                  const selected = value === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        onChange(option);
                        setOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-sm transition ${
                        selected
                          ? 'bg-emerald-100 font-bold text-emerald-950 hover:bg-[#006847] hover:text-white'
                          : 'text-slate-700 hover:bg-[#006847] hover:text-white'
                      }`}
                    >
                      <span>{option}</span>
                      {selected && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
