import { Award, ExternalLink, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { OpportunityRecord } from '../../types/portal';
import {
  getChecklistDocumentsForOpportunity,
  getLocalizedOpportunityText,
  isValidOfficialUrl,
} from '../../utils/opportunityHelpers';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

interface CompareModalOrViewProps {
  items: OpportunityRecord[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemoveItem: (item: OpportunityRecord) => void;
}

function inferProviderType(org: string): 'Government' | 'Private' {
  const lower = org.toLowerCase();
  if (
    lower.includes('ministry') ||
    lower.includes('govt') ||
    lower.includes('government') ||
    lower.includes('national') ||
    lower.includes('nic.in') ||
    lower.includes('gov.in') ||
    lower.includes('aicte') ||
    lower.includes('ugc')
  ) {
    return 'Government';
  }
  return 'Private';
}

function parseMaxNumber(raw: string): number {
  const cleaned = raw.replace(/,/g, '');
  const matches = cleaned.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return -1;
  return Math.max(...matches.map((m) => Number(m)).filter((n) => !Number.isNaN(n)));
}

export default function CompareModalOrView({
  items,
  open,
  onOpenChange,
  onRemoveItem,
}: CompareModalOrViewProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  if (items.length === 0) return null;

  const benefitNumbers = items.map((item) =>
    parseMaxNumber(item.benefit || item.stipendOrBenefit),
  );
  const maxBenefitVal = Math.max(...benefitNumbers);

  const docCounts = items.map(
    (item) => getChecklistDocumentsForOpportunity(item).length,
  );
  const minDocCount = Math.min(...docCounts);

  const rows: Array<{
    key: string;
    label: string;
    getCell: (
      item: OpportunityRecord,
      index: number,
    ) => { text: string; isBest?: boolean; url?: string };
  }> = [
    {
      key: 'type',
      label: t('savedCompare.rows.type'),
      getCell: (item) => ({ text: item.category }),
    },
    {
      key: 'provider',
      label: t('savedCompare.rows.provider'),
      getCell: (item) => {
        const kind = inferProviderType(item.organization);
        return {
          text: `${kind} · ${item.organization}`,
          isBest: kind === 'Government',
        };
      },
    },
    {
      key: 'states',
      label: t('savedCompare.rows.states'),
      getCell: (item) => {
        const text =
          item.states && item.states.length > 0
            ? item.states.join(', ')
            : item.state;
        return {
          text,
          isBest: text.toLowerCase().includes('all india'),
        };
      },
    },
    {
      key: 'qualification',
      label: t('savedCompare.rows.qualification'),
      getCell: (item) => ({ text: item.requiredQualification }),
    },
    {
      key: 'income',
      label: t('savedCompare.rows.income'),
      getCell: (item) => {
        const text = item.incomeLimit || item.incomeCriteria;
        const lower = text.toLowerCase();
        return {
          text,
          isBest:
            lower.includes('no income') || lower.includes('no restriction'),
        };
      },
    },
    {
      key: 'benefit',
      label: t('savedCompare.rows.benefit'),
      getCell: (item, index) => ({
        text: item.benefit || item.stipendOrBenefit,
        isBest: maxBenefitVal > 0 && benefitNumbers[index] === maxBenefitVal,
      }),
    },
    {
      key: 'deadline',
      label: t('savedCompare.rows.deadline'),
      getCell: (item) => ({
        text: item.deadline || item.applicationDeadline,
        isBest: item.applicationStatus === 'Open',
      }),
    },
    {
      key: 'documents',
      label: t('savedCompare.rows.documents'),
      getCell: (item, index) => {
        const docs = getChecklistDocumentsForOpportunity(item);
        return {
          text: `${docs.length} (${docs.map((d) => d.name).slice(0, 3).join(', ')}${docs.length > 3 ? '…' : ''})`,
          isBest: docs.length === minDocCount && items.length > 1,
        };
      },
    },
    {
      key: 'officialLink',
      label: t('savedCompare.rows.officialLink'),
      getCell: (item) => ({
        text: item.officialSource || 'Official Portal',
        url: item.officialApplicationUrl || item.officialUrl,
      }),
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>{t('savedCompare.compareTitle')}</DialogTitle>
          <DialogDescription>
            {t('savedCompare.compareSubtitle')}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[72vh] overflow-auto px-4 py-4 sm:px-6">
          <div className="snap-x snap-mandatory overflow-x-auto rounded-[18px] border border-[#E5DEC9] dark:border-[#75B9B3]/25">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E5DEC9] bg-[#FAF8F0] dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                  <th className="sticky left-0 z-10 w-36 bg-[#FAF8F0] px-4 py-3.5 text-xs font-extrabold uppercase tracking-wider text-[#123B2A] dark:bg-[#0C261B] dark:text-[#75B9B3]">
                    Field
                  </th>
                  {items.map((item) => {
                    const localized = getLocalizedOpportunityText(item, lang);
                    return (
                      <th
                        key={item.id}
                        className="min-w-[200px] snap-start px-4 py-3.5 align-top"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-display text-sm font-extrabold text-[#123B2A] dark:text-white">
                              {localized.title}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-[#355E4B] dark:text-[#75B9B3]/85">
                              {item.organization}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item)}
                            aria-label={`Remove ${localized.title}`}
                            className="rounded-full p-1 text-[#355E4B] hover:bg-[#FDEAE7] hover:text-[#123B2A] dark:text-[#75B9B3] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E5DEC9]/70 bg-white dark:divide-[#75B9B3]/15 dark:bg-[#123B2A]">
                {rows.map((row) => {
                  const cellValues = items.map((item, idx) =>
                    row.getCell(item, idx),
                  );
                  const allSame =
                    cellValues.length > 1 &&
                    cellValues.every((c) => c.text === cellValues[0].text);

                  return (
                    <tr key={row.key}>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 bg-white/95 px-4 py-3 text-xs font-bold text-[#123B2A] backdrop-blur-xs dark:bg-[#123B2A]/95 dark:text-[#FAF8F0]"
                      >
                        <span>{row.label}</span>
                        {!allSame && items.length > 1 && (
                          <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#F5A623]" />
                        )}
                      </th>

                      {cellValues.map((cell, idx) => (
                        <td
                          key={`${row.key}-${items[idx].id}`}
                          className={[
                            'px-4 py-3 align-top text-xs leading-relaxed',
                            cell.isBest
                              ? 'bg-[#E8F5EE]/70 font-semibold text-[#123B2A] dark:bg-[#0C261B]/60 dark:text-white'
                              : 'text-[#355E4B] dark:text-[#FAF8F0]/85',
                          ].join(' ')}
                        >
                          {cell.isBest && (
                            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#198754] px-2 py-0.5 text-[10px] font-bold text-white">
                              <Award className="h-2.5 w-2.5" aria-hidden="true" />
                              {t('savedCompare.bestValue')}
                            </span>
                          )}
                          {cell.url && isValidOfficialUrl(cell.url) ? (
                            <div>
                              <a
                                href={cell.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[#198754] underline underline-offset-2 hover:text-[#146C43] dark:text-[#E8F5EE]"
                              >
                                <span>{cell.text}</span>
                                <ExternalLink
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                              </a>
                            </div>
                          ) : (
                            <p>{cell.text}</p>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
