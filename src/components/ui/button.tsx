import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 rounded-[12px] text-sm font-semibold whitespace-nowrap shrink-0',
    'transition-[background-color,border-color,color,box-shadow,transform] duration-150',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754] focus-visible:ring-offset-2',
    'disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  ].join(' '),
  {
    variants: {
      variant: {
        default:
          'bg-[#198754] text-white shadow-xs hover:bg-[#146C43] active:translate-y-px dark:bg-[#198754] dark:hover:bg-[#75B9B3] dark:hover:text-[#123B2A]',
        navy:
          'bg-[#123B2A] text-white shadow-xs hover:bg-[#1B533C] active:translate-y-px',
        amaranth:
          'bg-[#198754] text-white shadow-xs hover:bg-[#123B2A] active:translate-y-px',
        bubblegum:
          'bg-[#F5A623] text-[#123B2A] font-semibold shadow-sm hover:bg-[#E59516] active:translate-y-px',
        mist:
          'bg-[#FEF0D1] text-[#123B2A] font-semibold shadow-xs hover:bg-[#F3A69A]/45 active:translate-y-px',
        outline:
          'border border-[#E5DEC9] bg-white text-[#123B2A] hover:border-[#198754] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#FFF9EC] dark:hover:border-[#75B9B3] dark:hover:bg-[#0C261B]/60',
        secondary:
          'bg-[#E8F5EE] text-[#123B2A] hover:bg-[#D7EDE1] dark:bg-[#0C261B] dark:text-[#E8F5EE] dark:hover:bg-[#123B2A]/60',
        ghost:
          'text-[#355E4B] hover:bg-[#E8F5EE] hover:text-[#123B2A] dark:text-[#75B9B3] dark:hover:bg-white/10 dark:hover:text-white',
      },
      size: {
        default: 'min-h-[40px] px-4 py-2',
        sm: 'min-h-[36px] px-3 py-1.5 text-xs',
        lg: 'min-h-[46px] px-6 py-2.5',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
