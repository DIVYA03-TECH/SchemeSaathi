import { Check, CheckCircle2, ChevronDown, Search, X } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

export interface SearchableOptionGroup {
  label: string;
  options: readonly string[];
}

interface SearchableSelectProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  groups: SearchableOptionGroup[];
  placeholder?: string;
  requiredMark?: boolean;
  hasError?: boolean;
  isValid?: boolean;
}

export default function SearchableSelect({
  id,
  label,
  value,
  onChange,
  groups,
  placeholder = 'Search or choose...',
  requiredMark = false,
  hasError = false,
  isValid = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const flatFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result: { group: string; option: string }[] = [];
    for (const g of groups) {
      for (const opt of g.options) {
        if (!q || opt.toLowerCase().includes(q)) {
          result.push({ group: g.label, option: opt });
        }
      }
    }
    return result;
  }, [groups, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    } else {
      setQuery('');
    }
  }, [open]);

  const handleSelect = (opt: string) => {
    onChange(opt);
    setOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) =>
        flatFiltered.length === 0 ? 0 : (prev + 1) % flatFiltered.length,
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        flatFiltered.length === 0
          ? 0
          : (prev - 1 + flatFiltered.length) % flatFiltered.length,
      );
    } else if (event.key === 'Enter' && flatFiltered[activeIndex]) {
      event.preventDefault();
      handleSelect(flatFiltered[activeIndex].option);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  const isFloating = open || Boolean(value);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={hasError || undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={[
          'relative flex min-h-[52px] w-full items-center justify-between rounded-[14px] border bg-white px-3.5 pt-5 pb-1.5 pr-10 text-left text-sm font-medium',
          'transition-[border-color,box-shadow] duration-150 cursor-pointer',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
          'dark:bg-[#0C261B] dark:text-white',
          hasError
            ? 'ss-error-shake border-red-600 focus-visible:border-red-600 focus-visible:ring-red-500/25'
            : open
              ? 'border-[#198754] ring-2 ring-[#198754]/25 dark:border-[#F5A623]'
              : 'border-[#E5DEC9] hover:border-[#198754] dark:border-[#75B9B3]/30',
        ].join(' ')}
      >
        <span
          className={[
            'pointer-events-none absolute left-3.5 transition-all duration-150 select-none',
            isFloating
              ? 'top-1.5 text-[11px] font-bold text-[#123B2A] dark:text-[#75B9B3]'
              : 'top-1/2 -translate-y-1/2 text-sm font-medium text-[#355E4B] dark:text-[#FAF8F0]/75',
          ].join(' ')}
        >
          {label}
          {requiredMark && (
            <span className="ml-0.5 text-[#F5A623]" aria-hidden="true">
              *
            </span>
          )}
        </span>

        <span
          className={
            value
              ? 'truncate text-[#123B2A] dark:text-white'
              : 'truncate text-transparent'
          }
        >
          {value || placeholder}
        </span>

        <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
          {isValid && !hasError && (
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
            />
          )}
          <ChevronDown
            aria-hidden="true"
            className={[
              'h-4 w-4 text-[#123B2A] transition-transform duration-150 dark:text-[#75B9B3]',
              open ? 'rotate-180' : '',
            ].join(' ')}
          />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-[18px] border border-[#E5DEC9] bg-white shadow-xl dark:border-[#75B9B3]/30 dark:bg-[#123B2A]">
          <div className="flex items-center gap-2 border-b border-[#E5DEC9] bg-[#FAF8F0] px-3 py-2 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
            <Search
              className="h-4 w-4 shrink-0 text-[#198754] dark:text-[#75B9B3]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              aria-label={`Search ${label}`}
              className="w-full bg-transparent py-1 text-xs font-medium text-[#123B2A] placeholder:text-[#355E4B]/65 focus:outline-none dark:text-white dark:placeholder:text-[#FAF8F0]/55"
            />
            {value && (
              <button
                type="button"
                onClick={() => handleSelect('')}
                title="Clear selection"
                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#123B2A] hover:bg-[#FDEAE7] dark:text-[#F3A69A] cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>

          <ul
            role="listbox"
            aria-label={label}
            className="max-h-60 overflow-y-auto py-1.5"
          >
            {flatFiltered.length === 0 ? (
              <li className="px-4 py-3 text-xs text-[#355E4B] dark:text-[#FAF8F0]/75">
                No matching options found.
              </li>
            ) : (
              (() => {
                let lastGroup = '';
                return flatFiltered.map((item, idx) => {
                  const showHeader = item.group !== lastGroup;
                  lastGroup = item.group;
                  const isSelected = value === item.option;
                  const isActive = idx === activeIndex;

                  return (
                    <li key={`${item.group}-${item.option}`}>
                      {showHeader && groups.length > 1 && (
                        <div className="px-3.5 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#198754] dark:text-[#F5A623]">
                          {item.group}
                        </div>
                      )}
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(item.option)}
                        className={[
                          'flex w-full items-center justify-between px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer',
                          isSelected
                            ? 'bg-[#198754] font-bold text-white'
                            : isActive
                              ? 'bg-[#E8F5EE] text-[#123B2A] dark:bg-[#0C261B] dark:text-white'
                              : 'text-[#123B2A] hover:bg-[#FAF8F0] dark:text-[#FAF8F0] dark:hover:bg-[#0C261B]/60',
                        ].join(' ')}
                      >
                        <span>{item.option}</span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                });
              })()
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
