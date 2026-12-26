import { GitCompareArrows, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { MAX_COMPARE_ITEMS, usePortal } from '../../context/PortalContext';

interface StickyCompareBarProps {
  onOpenCompare: () => void;
  bottomClassName?: string;
}

export default function StickyCompareBar({
  onOpenCompare,
  bottomClassName = 'bottom-3',
}: StickyCompareBarProps) {
  const { t } = useTranslation();
  const { compareOpportunities, toggleCompareOpportunity, clearCompare } =
    usePortal();

  if (compareOpportunities.length === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.22 }}
        role="region"
        aria-label={t('savedCompare.compareBarText', {
          count: compareOpportunities.length,
        })}
        className={`no-print fixed left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 rounded-[18px] border border-[#F5A623] bg-[#123B2A] px-4 py-2.5 text-white shadow-[0_18px_38px_-12px_rgba(18,59,42,0.55)] ${bottomClassName}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#E8F5EE] whitespace-nowrap">
              <GitCompareArrows className="h-4 w-4 text-[#F5A623]" aria-hidden="true" />
              <span>
                {t('savedCompare.compareBarText', {
                  count: compareOpportunities.length,
                })}{' '}
                ({compareOpportunities.length}/{MAX_COMPARE_ITEMS})
              </span>
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              {compareOpportunities.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex max-w-[165px] items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white"
                >
                  <span className="truncate">{item.title}</span>
                  <button
                    type="button"
                    onClick={() => toggleCompareOpportunity(item)}
                    aria-label={`Remove ${item.title} from comparison`}
                    className="rounded-full p-0.5 hover:bg-white/20 cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={clearCompare}
              className="rounded-[12px] border border-white/25 px-3 py-1.5 text-xs font-bold text-[#FAF8F0] transition-colors hover:bg-white/10 cursor-pointer"
            >
              {t('savedCompare.clearCompare')}
            </button>
            <button
              type="button"
              disabled={compareOpportunities.length < 2}
              onClick={onOpenCompare}
              className={[
                'rounded-[12px] px-4 py-1.5 text-xs font-extrabold transition-colors',
                compareOpportunities.length >= 2
                  ? 'bg-[#198754] text-white hover:bg-[#146C43] cursor-pointer'
                  : 'bg-white/20 text-white/60 cursor-not-allowed',
              ].join(' ')}
            >
              {t('savedCompare.compareNow')}
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
