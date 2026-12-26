import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { EligibilityStatus } from '../../types/portal';

interface EligibilityBadgeProps {
  status: EligibilityStatus;
}

export default function EligibilityBadge({ status }: EligibilityBadgeProps) {
  if (status === 'Eligible') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 whitespace-nowrap shrink-0 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200">
        <CheckCircle2
          className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300"
          aria-hidden="true"
        />
        <span>Eligible</span>
      </span>
    );
  }

  if (status === 'Not Eligible') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3A69A]/70 bg-[#FDEAE7] px-2.5 py-1 text-xs font-bold text-[#123B2A] whitespace-nowrap shrink-0 dark:border-[#F3A69A]/40 dark:bg-[#0C261B] dark:text-[#FAF8F0]">
        <XCircle
          className="h-3.5 w-3.5 text-[#B42318] dark:text-[#F3A69A]"
          aria-hidden="true"
        />
        <span>Not Eligible</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5A623]/55 bg-[#FEF0D1] px-2.5 py-1 text-xs font-bold text-[#123B2A] whitespace-nowrap shrink-0 dark:border-[#F5A623]/40 dark:bg-[#0C261B]/80 dark:text-[#FAF8F0]">
      <HelpCircle
        className="h-3.5 w-3.5 text-[#B45309] dark:text-[#F5A623]"
        aria-hidden="true"
      />
      <span>Possibly Eligible</span>
    </span>
  );
}
