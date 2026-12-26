import { CheckCircle2 } from 'lucide-react';
import { useState, type InputHTMLAttributes } from 'react';

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  isValid?: boolean;
  floatingLabel?: string;
  requiredMark?: boolean;
}

export default function TextInput({
  hasError = false,
  isValid = false,
  floatingLabel,
  requiredMark = false,
  className = '',
  value,
  placeholder,
  onFocus,
  onBlur,
  ...props
}: TextInputProps) {
  const [focused, setFocused] = useState(false);
  const hasValue = value !== undefined && String(value).trim().length > 0;
  const isFloating = focused || hasValue;

  if (floatingLabel) {
    return (
      <div className="relative">
        <input
          {...props}
          value={value}
          placeholder={focused ? placeholder : ' '}
          aria-invalid={hasError || undefined}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={[
            'peer min-h-[52px] w-full rounded-[14px] border bg-white px-3.5 pt-5 pb-1.5 pr-10 text-sm font-medium text-[#123B2A] placeholder:text-[#355E4B]/55',
            'transition-[border-color,box-shadow,background-color] duration-150',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
            'dark:bg-[#0C261B] dark:text-white dark:placeholder:text-[#FAF8F0]/45',
            hasError
              ? 'ss-error-shake border-red-600 focus-visible:border-red-600 focus-visible:ring-red-500/25'
              : 'border-[#E5DEC9] hover:border-[#198754] focus-visible:border-[#198754] focus-visible:ring-[#198754]/25 dark:border-[#75B9B3]/30 dark:focus-visible:border-[#F5A623]',
            className,
          ].join(' ')}
        />
        <label
          htmlFor={props.id}
          className={[
            'pointer-events-none absolute left-3.5 transition-all duration-150 select-none',
            isFloating
              ? 'top-1.5 text-[11px] font-bold text-[#123B2A] dark:text-[#75B9B3]'
              : 'top-1/2 -translate-y-1/2 text-sm font-medium text-[#355E4B] dark:text-[#FAF8F0]/75',
          ].join(' ')}
        >
          {floatingLabel}
          {requiredMark && (
            <span className="ml-0.5 text-[#F5A623]" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {isValid && !hasError && (
          <CheckCircle2
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600 dark:text-emerald-400"
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        {...props}
        value={value}
        placeholder={placeholder}
        aria-invalid={hasError || undefined}
        onFocus={onFocus}
        onBlur={onBlur}
        className={[
          'min-h-[44px] w-full rounded-[14px] border bg-white px-3.5 py-2 text-sm text-[#123B2A] placeholder:text-[#355E4B]/55',
          isValid && !hasError ? 'pr-9' : '',
          'transition-[border-color,box-shadow] duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
          'dark:bg-[#0C261B] dark:text-white dark:placeholder:text-[#FAF8F0]/45',
          hasError
            ? 'ss-error-shake border-red-600 focus-visible:border-red-600 focus-visible:ring-red-500/25'
            : 'border-[#E5DEC9] hover:border-[#198754] focus-visible:border-[#198754] focus-visible:ring-[#198754]/25 dark:border-[#75B9B3]/30 dark:focus-visible:border-[#F5A623]',
          className,
        ].join(' ')}
      />
      {isValid && !hasError && (
        <CheckCircle2
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600 dark:text-emerald-400"
        />
      )}
    </div>
  );
}
