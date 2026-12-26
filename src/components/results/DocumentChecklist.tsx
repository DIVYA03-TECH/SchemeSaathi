import { CheckSquare, Printer, Share2, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OpportunityRecord } from '../../types/portal';
import { getChecklistDocumentsForOpportunity } from '../../utils/opportunityHelpers';

const CHECKLIST_STORAGE_KEY = 'schemesaathi_docs_checklist_v1';

type ChecklistStorageMap = Record<string, string[]>;

function loadCheckedDocs(opportunityId: string): string[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChecklistStorageMap;
    return Array.isArray(parsed[opportunityId]) ? parsed[opportunityId] : [];
  } catch {
    return [];
  }
}

function saveCheckedDocs(opportunityId: string, docs: string[]) {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    const parsed: ChecklistStorageMap = raw ? JSON.parse(raw) : {};
    parsed[opportunityId] = docs;
    localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage issues
  }
}

export default function DocumentChecklist({
  opportunity,
}: {
  opportunity: OpportunityRecord;
}) {
  const { t } = useTranslation();
  const docs = getChecklistDocumentsForOpportunity(opportunity);
  const [checkedNames, setCheckedNames] = useState<string[]>(() =>
    loadCheckedDocs(opportunity.id),
  );

  useEffect(() => {
    setCheckedNames(loadCheckedDocs(opportunity.id));
  }, [opportunity.id]);

  const toggleDoc = (docName: string) => {
    setCheckedNames((prev) => {
      const next = prev.includes(docName)
        ? prev.filter((item) => item !== docName)
        : [...prev, docName];
      saveCheckedDocs(opportunity.id, next);
      return next;
    });
  };

  const readyCount = docs.filter((d) => checkedNames.includes(d.name)).length;
  const totalCount = docs.length;
  const progressPercent =
    totalCount > 0 ? Math.round((readyCount / totalCount) * 100) : 0;

  const whatsappText = encodeURIComponent(
    `SchemeSaathi Document Checklist — ${opportunity.title}\n` +
      `Official link: ${opportunity.officialApplicationUrl || opportunity.officialUrl || ''}\n\n` +
      docs
        .map(
          (doc, index) =>
            `${checkedNames.includes(doc.name) ? '[x]' : '[ ]'} ${index + 1}. ${doc.name}${doc.tip ? ` (${doc.tip})` : ''}`,
        )
        .join('\n') +
      `\n\nVerify on official portal before applying.`,
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <section
      aria-label={t('checklist.heading')}
      className="rounded-[18px] border border-[#E5DEC9] bg-[#FAF8F0] p-4 sm:p-5 dark:border-[#75B9B3]/25 dark:bg-[#0C261B]/85"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display text-sm font-extrabold text-[#123B2A] dark:text-[#FAF8F0]">
          {t('checklist.heading')}
        </h4>
        <span className="rounded-full bg-[#FEF0D1] px-2.5 py-0.5 text-xs font-bold text-[#123B2A] tabular-nums dark:bg-[#198754]/30 dark:text-white">
          {t('checklist.progress', { ready: readyCount, total: totalCount })}
        </span>
      </div>

      {/* Primary Green Fill Progress Bar */}
      <div
        className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white dark:bg-[#123B2A]"
        role="progressbar"
        aria-valuenow={readyCount}
        aria-valuemin={0}
        aria-valuemax={totalCount}
        aria-label={t('checklist.progress', {
          ready: readyCount,
          total: totalCount,
        })}
      >
        <div
          className="h-full rounded-full bg-[#198754] transition-[width] duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <ul className="mt-3.5 space-y-2.5">
        {docs.map((doc) => {
          const checked = checkedNames.includes(doc.name);
          return (
            <li key={doc.name}>
              <button
                type="button"
                onClick={() => toggleDoc(doc.name)}
                aria-pressed={checked}
                className={[
                  'flex w-full items-start gap-2.5 rounded-[14px] border p-2.5 text-left transition-colors cursor-pointer',
                  checked
                    ? 'border-[#198754]/60 bg-white dark:border-[#198754]/70 dark:bg-[#123B2A]'
                    : 'border-[#E5DEC9] bg-white/85 hover:border-[#198754] dark:border-[#75B9B3]/20 dark:bg-[#123B2A]/60',
                ].join(' ')}
              >
                {checked ? (
                  <CheckSquare
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#198754] dark:text-[#75B9B3]"
                    aria-hidden="true"
                  />
                ) : (
                  <Square
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#355E4B] dark:text-[#75B9B3]/70"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={[
                      'text-xs font-bold sm:text-sm',
                      checked
                        ? 'line-through text-[#355E4B] dark:text-[#75B9B3]/70'
                        : 'text-[#123B2A] dark:text-white',
                    ].join(' ')}
                  >
                    {doc.name}
                  </p>
                  {doc.tip && (
                    <p className="mt-0.5 text-[11px] leading-snug text-[#355E4B] dark:text-[#FAF8F0]/75">
                      {doc.tip}
                    </p>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="no-print mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#E5DEC9] pt-3.5 dark:border-[#75B9B3]/20">
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[12px] border border-[#123B2A]/25 bg-white px-3.5 py-1.5 text-xs font-bold text-[#123B2A] transition-colors hover:bg-[#E8F5EE] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#FAF8F0] cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('checklist.printPdf')}</span>
        </button>

        <a
          href={`https://wa.me/?text=${whatsappText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[12px] bg-[#198754] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#146C43]"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('checklist.shareWhatsapp')}</span>
        </a>
      </div>
    </section>
  );
}
