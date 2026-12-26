import type { LucideIcon } from 'lucide-react';
import { Check } from 'lucide-react';
import type { OpportunityType } from '../types/portal';

export type { OpportunityType };

export interface OpportunityOption {
  id: OpportunityType;
  title: string;
  description: string;
  icon: LucideIcon;
}

interface OpportunityCardProps {
  option: OpportunityOption;
  isSelected: boolean;
  onSelect: (id: OpportunityType) => void;
  className?: string;
}

export default function OpportunityCard({
  option,
  isSelected,
  onSelect,
  className = '',
}: OpportunityCardProps) {
  const Icon = option.icon;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      onClick={() => onSelect(option.id)}
      className={[
        'group relative flex h-full w-full flex-col justify-between rounded-[22px] border p-6 text-left',
        'transition-[transform,border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754] focus-visible:ring-offset-2',
        'cursor-pointer',
        isSelected
          ? 'border-[#198754] bg-white ring-2 ring-[#198754]/25 shadow-[0_18px_36px_-14px_rgba(18,59,42,0.2)] dark:border-[#75B9B3] dark:bg-[#123B2A]'
          : 'border-[#E5DEC9] bg-white shadow-[0_8px_24px_-14px_rgba(18,59,42,0.1)] hover:-translate-y-1 hover:border-[#198754]/60 hover:shadow-[0_18px_36px_-14px_rgba(18,59,42,0.18)] dark:border-[#75B9B3]/25 dark:bg-[#123B2A]',
        className,
      ].join(' ')}
    >
      <div className="w-full">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div
            className={[
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] transition-colors duration-200',
              isSelected
                ? 'bg-[#198754] text-white'
                : 'bg-[#E8F5EE] text-[#123B2A] group-hover:bg-[#198754] group-hover:text-white',
            ].join(' ')}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>

          <span
            aria-hidden="true"
            className={[
              'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
              isSelected
                ? 'border-[#198754] bg-[#198754] text-white'
                : 'border-[#E5DEC9] bg-[#FAF8F0] group-hover:border-[#198754] dark:border-[#75B9B3]/30 dark:bg-[#0C261B]',
            ].join(' ')}
          >
            {isSelected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
          </span>
        </div>

        <h2 className="font-display text-lg font-bold tracking-tight text-[#123B2A] dark:text-white">
          {option.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
          {option.description}
        </p>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-[#E5DEC9]/80 pt-4 text-xs font-semibold dark:border-[#75B9B3]/20">
        <span
          className={
            isSelected
              ? 'text-[#198754] dark:text-[#F5A623]'
              : 'text-[#355E4B] group-hover:text-[#123B2A] dark:text-[#75B9B3]'
          }
        >
          {isSelected ? 'Selected' : 'Select track'}
        </span>
      </div>
    </button>
  );
}
