import { Check, ExternalLink, Heart, MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { MAX_COMPARE_ITEMS, usePortal } from '../../context/PortalContext';
import type { OpportunityRecord } from '../../types/portal';
import {
  getLocalizedOpportunityText,
  isValidOfficialUrl,
  resolveEligibilityStatus,
} from '../../utils/opportunityHelpers';
import { Button, buttonVariants } from '../ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../ui/card';
import EligibilityBadge from './EligibilityBadge';

interface ResultOpportunityCardProps {
  opportunity: OpportunityRecord;
  index?: number;
  isSaved: boolean;
  onViewDetails: (opportunity: OpportunityRecord) => void;
  onToggleSave: (opportunity: OpportunityRecord) => void;
}

function MatchScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative flex h-12 w-12 shrink-0 items-center justify-center"
      aria-label={`${clamped}% match score`}
      title={`${clamped}% match`}
    >
      <svg
        viewBox="0 0 48 48"
        className="h-12 w-12 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="#F5A623"
          strokeOpacity="0.35"
          strokeWidth="4.5"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="#198754"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="dark:stroke-[#F5A623]"
        />
      </svg>
      <span className="absolute text-[11px] font-extrabold text-[#123B2A] tabular-nums dark:text-white">
        {clamped}%
      </span>
    </div>
  );
}

export default function ResultOpportunityCard({
  opportunity,
  index = 0,
  isSaved,
  onViewDetails,
  onToggleSave,
}: ResultOpportunityCardProps) {
  const { t, i18n } = useTranslation();
  const { compareOpportunities, isInCompare, toggleCompareOpportunity } =
    usePortal();

  const localized = getLocalizedOpportunityText(opportunity, i18n.language);
  const eligibilityStatus = resolveEligibilityStatus(opportunity);
  const hasValidUrl = isValidOfficialUrl(opportunity.officialApplicationUrl);
  const displayScore =
    typeof opportunity.matchScore === 'number'
      ? opportunity.matchScore
      : typeof opportunity.relevanceScore === 'number'
        ? Math.min(100, Math.max(0, opportunity.relevanceScore))
        : null;

  const inCompare = isInCompare(opportunity.id);
  const compareDisabled =
    !inCompare && compareOpportunities.length >= MAX_COMPARE_ITEMS;

  const handleCompareChange = () => {
    const outcome = toggleCompareOpportunity(opportunity);
    if (outcome === 'limit_reached') {
      toast.info(t('savedCompare.compareMaxHint'));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.05, 0.3),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="h-full"
    >
      <Card className="flex h-full flex-col justify-between transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#198754] hover:shadow-[0_16px_34px_-14px_rgba(18,59,42,0.22)]">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]">
              <span className="rounded-full bg-[#E8F5EE] px-2.5 py-0.5 text-[11px] font-bold text-[#123B2A]">
                {opportunity.category}
              </span>
              {opportunity.schemeCategory &&
                opportunity.schemeCategory !== opportunity.category && (
                  <span className="rounded-full border border-[#E5DEC9] bg-[#FFF9EC] px-2.5 py-0.5 text-[11px] font-bold text-[#123B2A]">
                    {opportunity.schemeCategory}
                  </span>
                )}
              {opportunity.sourceTrustStatus &&
                opportunity.sourceTrustStatus !== 'Verified Official' && (
                  <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950">
                    {opportunity.sourceTrustStatus}
                  </span>
                )}
              <span className="inline-flex items-center gap-1">
                <MapPin
                  className="h-3.5 w-3.5 text-[#198754] dark:text-[#75B9B3]"
                  aria-hidden="true"
                />
                <span>{opportunity.location}</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <EligibilityBadge status={eligibilityStatus} />
              <button
                type="button"
                aria-pressed={isSaved}
                aria-label={isSaved ? 'Remove from saved' : 'Save opportunity'}
                title={isSaved ? 'Saved' : 'Save Opportunity'}
                onClick={() => onToggleSave(opportunity)}
                className={[
                  'inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer',
                  isSaved
                    ? 'border-[#198754] bg-[#FDEAE7] text-[#123B2A] dark:bg-[#198754] dark:text-white'
                    : 'border-[#E5DEC9] bg-white text-[#355E4B] hover:border-[#198754] hover:text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#75B9B3]',
                ].join(' ')}
              >
                <Heart
                  className={isSaved ? 'h-4 w-4 fill-current' : 'h-4 w-4'}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-start justify-between gap-3">
            <div>
              <CardTitle>{localized.title}</CardTitle>
              <p className="mt-1 text-xs font-semibold text-[#355E4B] dark:text-[#FAF8F0]/80">
                {opportunity.organization}
              </p>
            </div>
            {displayScore !== null && <MatchScoreRing score={displayScore} />}
          </div>
        </CardHeader>

        <CardContent className="flex-1 space-y-4 pb-4">
          <p className="line-clamp-3 text-sm leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
            {localized.shortDescription}
          </p>

          {opportunity.matchingExplanation && (
            <div className="rounded-[14px] border border-[#F5A623]/45 bg-[#FEF0D1]/55 p-3 text-xs leading-relaxed text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#0C261B]/60 dark:text-[#FAF8F0]">
              <span className="font-bold text-[#123B2A] dark:text-[#F5A623]">
                {t('results.whyMatches')}{' '}
              </span>
              {opportunity.matchingExplanation}
            </div>
          )}

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-[#E5DEC9] pt-3 text-xs dark:border-[#75B9B3]/15">
            <div>
              <dt className="text-[#355E4B] dark:text-[#75B9B3]/85">
                {t('results.qualification')}
              </dt>
              <dd className="mt-0.5 font-semibold text-[#123B2A] dark:text-white">
                {opportunity.requiredQualification}
              </dd>
            </div>
            <div>
              <dt className="text-[#355E4B] dark:text-[#75B9B3]/85">
                {t('results.ageCriteria')}
              </dt>
              <dd className="mt-0.5 font-semibold text-[#123B2A] tabular-nums dark:text-white">
                {opportunity.ageCriteria}
              </dd>
            </div>
            <div>
              <dt className="text-[#355E4B] dark:text-[#75B9B3]/85">
                {t('results.stipendBenefit')}
              </dt>
              <dd className="mt-0.5 font-bold text-[#198754] tabular-nums dark:text-[#E8F5EE]">
                {opportunity.stipendOrBenefit}
              </dd>
            </div>
            <div>
              <dt className="text-[#355E4B] dark:text-[#75B9B3]/85">
                {t('results.deadline')}
              </dt>
              <dd className="mt-0.5 font-bold text-[#123B2A] tabular-nums dark:text-white">
                {opportunity.applicationDeadline}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DEC9] pt-3 text-[11px] text-[#355E4B] dark:border-[#75B9B3]/15 dark:text-[#75B9B3]/85">
            <span className="truncate">
              {t('results.source')}{' '}
              {opportunity.officialSourceUrl &&
              isValidOfficialUrl(opportunity.officialSourceUrl) ? (
                <a
                  href={opportunity.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#198754] underline underline-offset-2 hover:text-[#146C43] dark:text-[#E8F5EE]"
                >
                  {opportunity.officialSource}
                </a>
              ) : (
                <span className="font-semibold text-[#123B2A] dark:text-white">
                  {opportunity.officialSource}
                </span>
              )}
            </span>
            <span className="tabular-nums whitespace-nowrap">
              {t('tracks.lastVerified')}: {opportunity.lastVerifiedDate}
            </span>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-2.5 border-t border-[#E5DEC9] pt-4 dark:border-[#75B9B3]/15">
          <div className="flex w-full flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onViewDetails(opportunity)}
              className="flex-1"
            >
              {t('results.viewDetails')}
            </Button>

            {hasValidUrl ? (
              <a
                href={opportunity.officialApplicationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: 'default',
                  size: 'sm',
                  className: 'flex-1',
                })}
              >
                <span>{t('results.applyNow')}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : (
              <Button type="button" size="sm" disabled className="flex-1">
                {t('results.applyUnavailable')}
              </Button>
            )}
          </div>

          <div className="flex w-full items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              disabled={compareDisabled}
              aria-pressed={inCompare}
              onClick={handleCompareChange}
              title={
                compareDisabled ? t('savedCompare.compareMaxHint') : undefined
              }
              className={[
                'inline-flex items-center gap-2 rounded-[10px] border px-2.5 py-1 text-xs font-semibold transition-colors',
                compareDisabled
                  ? 'border-[#E5DEC9]/70 bg-[#FAF8F0]/60 text-[#355E4B]/50 cursor-not-allowed dark:border-[#75B9B3]/15 dark:text-[#75B9B3]/40'
                  : inCompare
                    ? 'border-[#198754] bg-[#E8F5EE] text-[#123B2A] cursor-pointer'
                    : 'border-[#E5DEC9] bg-white text-[#355E4B] hover:border-[#198754] hover:text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0] cursor-pointer',
              ].join(' ')}
            >
              <span
                className={[
                  'flex h-4 w-4 items-center justify-center rounded border',
                  inCompare
                    ? 'border-[#198754] bg-[#198754] text-white'
                    : 'border-[#355E4B]/40 bg-white dark:bg-[#123B2A]',
                ].join(' ')}
                aria-hidden="true"
              >
                {inCompare && <Check className="h-3 w-3" />}
              </span>
              <span>{t('savedCompare.compareCheckbox')}</span>
            </button>

            <span className="text-[11px] font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
              {compareDisabled
                ? t('savedCompare.compareMaxHint')
                : isSaved
                  ? t('nav.saved')
                  : ''}
            </span>
          </div>
        </CardFooter>
      </Card>
    </motion.div>
  );
}
