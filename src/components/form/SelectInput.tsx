import { ChevronDown } from 'lucide-react';
import type { ReactNode, SelectHTMLAttributes } from 'react';

interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
  children: ReactNode;
}

export default function SelectInput({
  hasError = false,
  className = '',
  children,
  ...props
}: SelectInputProps) {
  return (
    <div className="relative">
      <select
        {...props}
        aria-invalid={hasError || undefined}
        className={[
          'min-h-[44px] w-full appearance-none rounded-[14px] border bg-white py-2 pl-3.5 pr-10 text-sm font-medium text-[#123B2A]',
          'transition-[border-color,box-shadow] duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
          'dark:bg-[#0C261B] dark:text-white',
          hasError
            ? 'ss-error-shake border-red-600 focus-visible:border-red-600 focus-visible:ring-red-500/25'
            : 'border-[#E5DEC9] hover:border-[#198754] focus-visible:border-[#198754] focus-visible:ring-[#198754]/25 dark:border-[#75B9B3]/30 dark:focus-visible:border-[#F5A623]',
          className,
        ].join(' ')}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#123B2A] dark:text-[#75B9B3]"
      />
    </div>
  );
}
