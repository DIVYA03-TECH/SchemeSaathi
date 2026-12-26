import { Check } from 'lucide-react';

interface MultiSelectChipsProps<T extends string> {
  options: readonly T[];
  selected: readonly T[];
  onChange: (nextSelected: T[]) => void;
  ariaLabel: string;
}

export default function MultiSelectChips<T extends string>({
  options,
  selected,
  onChange,
  ariaLabel,
}: MultiSelectChipsProps<T>) {
  const toggleOption = (option: T) => {
    if (selected.includes(option)) {
      onChange(selected.filter((item) => item !== option));
    } else {
      onChange([...selected, option]);
    }
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex flex-wrap gap-2.5"
    >
      {options.map((option) => {
        const isSelected = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={isSelected}
            onClick={() => toggleOption(option)}
            className={[
              'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[14px] border px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0',
              'transition-[border-color,background-color,color,box-shadow] duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754] focus-visible:ring-offset-2',
              isSelected
                ? 'border-[#198754] bg-[#198754] text-white shadow-xs dark:border-[#F5A623] dark:bg-[#198754]'
                : 'border-[#E5DEC9] bg-white text-[#123B2A] hover:border-[#198754] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0] dark:hover:border-[#F5A623] dark:hover:bg-[#0C261B]/60',
            ].join(' ')}
          >
            <span
              aria-hidden="true"
              className={[
                'flex h-4 w-4 items-center justify-center rounded border text-[10px]',
                isSelected
                  ? 'border-white/40 bg-white/15 text-white'
                  : 'border-[#E5DEC9] bg-[#FAF8F0] dark:border-[#75B9B3]/30 dark:bg-[#123B2A]',
              ].join(' ')}
            >
              {isSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
            </span>
            <span>{option}</span>
          </button>
        );
      })}
    </div>
  );
}
