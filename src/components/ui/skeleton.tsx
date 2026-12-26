import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-[14px] bg-[#E8F5EE] dark:bg-[#123B2A]/80',
        className,
      )}
      {...props}
    />
  );
}
