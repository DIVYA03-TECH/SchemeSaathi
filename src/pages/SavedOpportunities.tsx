import { ArrowRight, Bookmark, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import CompareModalOrView from '../components/results/CompareModalOrView';
import ResultOpportunityCard from '../components/results/ResultOpportunityCard';
import StickyCompareBar from '../components/results/StickyCompareBar';
import { buttonVariants } from '../components/ui/button';
import { usePortal } from '../context/PortalContext';
import type { OpportunityRecord } from '../types/portal';

export default function SavedOpportunities() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    savedOpportunities,
    isOpportunitySaved,
    toggleSaveOpportunity,
    compareOpportunities,
    toggleCompareOpportunity,
  } = usePortal();

  const [compareOpen, setCompareOpen] = useState(false);

  const handleBookmarkToggle = (opportunity: OpportunityRecord) => {
    const alreadySaved = isOpportunitySaved(opportunity.id);
    toggleSaveOpportunity(opportunity);
    toast.success(
      alreadySaved
        ? 'Removed opportunity from saved bookmarks.'
        : 'Saved opportunity to your bookmarks.',
    );
  };

  return (
    <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#123B2A]">
                <Bookmark className="h-3.5 w-3.5 text-[#198754]" aria-hidden="true" />
                <span>{savedOpportunities.length}</span>
              </span>
              <h1 className="font-display mt-2.5 text-2xl font-extrabold text-[#123B2A] sm:text-3xl dark:text-white">
                {t('savedCompare.savedTitle')}
              </h1>
              <p className="mt-1 text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
                {t('savedCompare.savedSubtitle')}
              </p>
            </div>

            <Link
              to="/recommendations?type=all"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#146C43]"
            >
              <span>{t('savedCompare.exploreOpportunities')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {savedOpportunities.length === 0 ? (
          <section className="rounded-[22px] border border-[#E5DEC9] bg-white p-10 text-center shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#E8F5EE] text-[#198754]">
              <Bookmark className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display mt-4 text-lg font-extrabold text-[#123B2A] dark:text-white">
              {t('savedCompare.emptySaved')}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
              {t('savedCompare.emptySavedDesc')}
            </p>
            <Link
              to="/profile"
              className={buttonVariants({ className: 'mt-5' })}
            >
              {t('hero.ctaPrimary')}
            </Link>
          </section>
        ) : (
          <section
            aria-label={t('savedCompare.savedTitle')}
            className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
          >
            {savedOpportunities.map((opportunity, idx) => (
              <ResultOpportunityCard
                key={opportunity.id}
                opportunity={opportunity}
                index={idx}
                isSaved={isOpportunitySaved(opportunity.id)}
                onViewDetails={(item) =>
                  navigate(`/opportunity/${encodeURIComponent(item.id)}`, {
                    state: { opportunity: item },
                  })
                }
                onToggleSave={handleBookmarkToggle}
              />
            ))}
          </section>
        )}

        <div className="flex items-start gap-2.5 rounded-[16px] border border-[#F5A623]/55 bg-[#FEF0D1]/70 px-4 py-3 text-xs font-medium text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#0C261B]/60 dark:text-[#FAF8F0]">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[#123B2A] dark:text-[#F5A623]"
            aria-hidden="true"
          />
          <p>{t('trustNote')}</p>
        </div>
      </main>

      <StickyCompareBar onOpenCompare={() => setCompareOpen(true)} />

      <CompareModalOrView
        items={compareOpportunities}
        open={compareOpen}
        onOpenChange={setCompareOpen}
        onRemoveItem={(item) => toggleCompareOpportunity(item)}
      />

      <PortalFooter />
    </div>
  );
}
