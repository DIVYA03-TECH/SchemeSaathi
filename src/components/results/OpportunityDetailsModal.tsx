import { Bookmark, ExternalLink, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { OpportunityRecord } from '../../types/portal';
import {
  getLocalizedOpportunityText,
  isValidOfficialUrl,
  resolveEligibilityStatus,
} from '../../utils/opportunityHelpers';
import { Button, buttonVariants } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import DocumentChecklist from './DocumentChecklist';
import EligibilityBadge from './EligibilityBadge';

interface OpportunityDetailsModalProps {
  opportunity: OpportunityRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSaved: boolean;
  onToggleSave: (opportunity: OpportunityRecord) => void;
}

export default function OpportunityDetailsModal({
  opportunity,
  open,
  onOpenChange,
  isSaved,
  onToggleSave,
}: OpportunityDetailsModalProps) {
  const { t, i18n } = useTranslation();
  if (!opportunity) return null;

  const localized = getLocalizedOpportunityText(opportunity, i18n.language);
  const eligibilityStatus = resolveEligibilityStatus(opportunity);
  const hasValidUrl = isValidOfficialUrl(opportunity.officialApplicationUrl);
  const hasValidSourceUrl = isValidOfficialUrl(
    opportunity.officialSourceUrl || '',
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]">
            <span className="rounded-full bg-[#E8F5EE] px-2.5 py-0.5 text-[11px] font-bold text-[#123B2A]">
              {opportunity.category}
            </span>
            <span aria-hidden="true">·</span>
            <span>{opportunity.organization}</span>
            <span aria-hidden="true">·</span>
            <span>{opportunity.location}</span>
          </div>
          <DialogTitle className="mt-1.5">{localized.title}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-3 pt-1">
            <EligibilityBadge status={eligibilityStatus} />
            {typeof opportunity.matchScore === 'number' && (
              <span className="rounded-full bg-[#FEF0D1] px-2.5 py-0.5 text-xs font-bold text-[#123B2A] tabular-nums dark:bg-[#198754]/30 dark:text-[#FAF8F0]">
                {Math.round(opportunity.matchScore)}% Match Score
              </span>
            )}
            <span className="text-xs text-[#355E4B] tabular-nums dark:text-[#FAF8F0]/85">
              Deadline:{' '}
              <strong className="text-[#123B2A] dark:text-white">
                {opportunity.applicationDeadline}
              </strong>
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
          {opportunity.matchingExplanation && (
            <div className="rounded-[16px] border border-[#198754]/30 bg-[#E8F5EE]/75 p-4 dark:border-[#75B9B3]/30 dark:bg-[#0C261B]/60">
              <h4 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#123B2A] dark:text-[#75B9B3]">
                Personalized Match Explanation
              </h4>
              <p className="mt-1 leading-relaxed text-[#123B2A] dark:text-[#FAF8F0]">
                {opportunity.matchingExplanation}
              </p>
              {opportunity.missingRequirements &&
                opportunity.missingRequirements.length > 0 && (
                  <div className="mt-3 border-t border-[#198754]/20 pt-2.5">
                    <p className="text-xs font-bold text-[#123B2A] dark:text-[#F5A623]">
                      Information Needed for Full Verification
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[#123B2A] dark:text-[#FAF8F0]/90">
                      {opportunity.missingRequirements.map((req) => (
                        <li key={req}>{req}</li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>
          )}

          <div>
            <h4 className="font-display text-sm font-bold text-[#123B2A] dark:text-white">
              {t('results.completeDesc')}
            </h4>
            <p className="mt-1.5 leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
              {localized.fullDescription}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-[18px] border border-[#E5DEC9] bg-[#FAF8F0] p-4 sm:grid-cols-2 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/80">
            <div>
              <p className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                Required Educational Qualification
              </p>
              <p className="mt-0.5 font-bold text-[#123B2A] dark:text-white">
                {opportunity.requiredQualification}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                Age Limit
              </p>
              <p className="mt-0.5 font-bold text-[#123B2A] tabular-nums dark:text-white">
                {opportunity.ageCriteria}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                CGPA Requirement
              </p>
              <p className="mt-0.5 font-bold text-[#123B2A] tabular-nums dark:text-white">
                {opportunity.cgpaRequirement}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                Income Criteria
              </p>
              <p className="mt-0.5 font-bold text-[#123B2A] tabular-nums dark:text-white">
                {opportunity.incomeCriteria}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                Category Restrictions
              </p>
              <p className="mt-0.5 font-bold text-[#123B2A] dark:text-white">
                {opportunity.categoryRestrictions}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                Benefits / Stipend
              </p>
              <p className="mt-0.5 font-extrabold text-[#198754] tabular-nums dark:text-[#E8F5EE]">
                {opportunity.stipendOrBenefit}
              </p>
            </div>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold text-[#123B2A] dark:text-white">
              {t('results.eligibilityCriteria')}
            </h4>
            {opportunity.eligibilityCriteria.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[#355E4B] dark:text-[#FAF8F0]/85">
                {opportunity.eligibilityCriteria.map((criterion) => (
                  <li key={criterion}>{criterion}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-[#355E4B] dark:text-[#75B9B3]/80">
                Refer to the official notification for detailed criteria.
              </p>
            )}

            {opportunity.validatedConditions.length > 0 && (
              <div className="mt-3 rounded-[14px] border border-[#E5DEC9] bg-white p-3 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                <p className="text-xs font-bold text-[#123B2A] dark:text-white">
                  Validated Profile Conditions
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-[#355E4B] dark:text-[#FAF8F0]/85">
                  {opportunity.validatedConditions.map((condition) => (
                    <li key={condition}>• {condition}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Interactive Document Checklist with tips, print PDF & WhatsApp share */}
          <DocumentChecklist opportunity={opportunity} />

          <div>
            <h4 className="font-display text-sm font-bold text-[#123B2A] dark:text-white">
              {t('results.applicationProcess')}
            </h4>
            {opportunity.applicationProcess.length > 0 ? (
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[#355E4B] dark:text-[#FAF8F0]/85">
                {opportunity.applicationProcess.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              <p className="mt-1.5 text-[#355E4B] dark:text-[#75B9B3]/80">
                Follow instructions on the official portal.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-[#E5DEC9] pt-4 text-xs text-[#355E4B] sm:flex-row sm:items-center sm:justify-between dark:border-[#75B9B3]/20 dark:text-[#FAF8F0]/85">
            <div className="flex items-center gap-1.5">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#198754] dark:text-[#75B9B3]"
                aria-hidden="true"
              />
              <span>
                {t('tracks.officialSource')}:{' '}
                <strong className="text-[#123B2A] dark:text-white">
                  {opportunity.officialSource}
                </strong>
              </span>
            </div>
            <span className="tabular-nums">
              {t('tracks.lastVerified')}:{' '}
              <strong className="text-[#123B2A] dark:text-white">
                {opportunity.lastVerifiedDate}
              </strong>
            </span>
          </div>

          <div className="space-y-1 text-xs text-[#355E4B] dark:text-[#FAF8F0]/85">
            {hasValidSourceUrl && (
              <div>
                Official Source Page:{' '}
                <a
                  href={opportunity.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#198754] underline underline-offset-2 hover:text-[#146C43] break-all dark:text-[#75B9B3]"
                >
                  {opportunity.officialSourceUrl}
                </a>
              </div>
            )}
            {hasValidUrl && (
              <div>
                Official Application Portal:{' '}
                <a
                  href={opportunity.officialApplicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#198754] underline underline-offset-2 hover:text-[#146C43] break-all dark:text-[#75B9B3]"
                >
                  {opportunity.officialApplicationUrl}
                </a>
              </div>
            )}
          </div>

          <p className="rounded-[12px] bg-[#FEF0D1] px-3.5 py-2 text-xs font-medium text-[#123B2A] dark:bg-[#0C261B] dark:text-[#FAF8F0]">
            {t('trustNote')}
          </p>
        </div>

        <DialogFooter className="no-print">
          <Button
            type="button"
            variant={isSaved ? 'mist' : 'outline'}
            onClick={() => onToggleSave(opportunity)}
          >
            <Bookmark
              className={isSaved ? 'h-4 w-4 fill-current' : 'h-4 w-4'}
              aria-hidden="true"
            />
            <span>{isSaved ? t('results.saved') : t('results.saveOpportunity')}</span>
          </Button>

          {hasValidUrl && (
            <a
              href={opportunity.officialApplicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'default' })}
            >
              <span>{t('results.applyNow')}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
