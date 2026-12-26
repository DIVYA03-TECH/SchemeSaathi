import { CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  optionalHint?: string;
  helperText?: string;
  error?: string;
  isValid?: boolean;
  hideTopLabel?: boolean;
  className?: string;
  children: ReactNode;
}

export default function FormField({
  id,
  label,
  required = false,
  optionalHint,
  helperText,
  error,
  isValid = false,
  hideTopLabel = false,
  className = '',
  children,
}: FormFieldProps) {
  return (
    <div className={className}>
      {!hideTopLabel && (
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <label
            htmlFor={id}
            className="text-sm font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
          >
            {label}
            {required && (
              <span className="ml-1 text-[#198754]" aria-hidden="true">
                *
              </span>
            )}
          </label>
          <div className="flex items-center gap-1.5">
            {isValid && !error && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#198754] dark:text-emerald-400"
                aria-label="Valid"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
            {!required && optionalHint && (
              <span className="rounded-full bg-[#E8F5EE] px-2 py-0.5 text-[10px] font-bold text-[#123B2A] dark:bg-[#0C261B] dark:text-[#75B9B3]">
                {optionalHint}
              </span>
            )}
          </div>
        </div>
      )}

      {children}

      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="ss-error-shake mt-1.5 text-xs font-semibold text-rose-700 dark:text-[#F3A69A]"
        >
          {error}
        </p>
      ) : helperText ? (
        <p
          id={`${id}-hint`}
          className="mt-1.5 text-xs text-[#355E4B] dark:text-[#FAF8F0]/75"
        >
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
