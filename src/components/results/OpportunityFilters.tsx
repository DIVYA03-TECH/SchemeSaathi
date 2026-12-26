import { RotateCcw, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  INDIA_STATES,
  INDIA_UNION_TERRITORIES,
  INITIAL_OPPORTUNITY_FILTERS,
  WELFARE_SCHEME_CATEGORIES,
  type ApplicationStatus,
  type EligibilityStatus,
  type OpportunityCategory,
  type OpportunityFiltersState,
  type SortOption,
  type WorkMode,
} from '../../types/portal';
import VoiceSearchButton from '../common/VoiceSearchButton';
import SelectInput from '../form/SelectInput';
import { Button } from '../ui/button';

interface OpportunityFiltersProps {
  filters: OpportunityFiltersState;
  onChange: (next: OpportunityFiltersState) => void;
  totalCount: number;
  filteredCount: number;
}

export default function OpportunityFilters({
  filters,
  onChange,
  totalCount,
  filteredCount,
}: OpportunityFiltersProps) {
  const { t } = useTranslation();
  const hasActiveFilters =
    filters.searchQuery.trim().length > 0 ||
    filters.state !== 'all' ||
    filters.category !== 'all' ||
    filters.schemeCategory !== 'all' ||
    filters.eligibilityStatus !== 'all' ||
    filters.applicationStatus !== 'all' ||
    filters.workMode !== 'all';

  const updateFilter = <K extends keyof OpportunityFiltersState>(
    key: K,
    value: OpportunityFiltersState[K],
  ) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <section
      aria-label="Filter and sort opportunities"
      className="rounded-[20px] border border-[#E5DEC9] bg-white p-4 shadow-[0_8px_24px_-14px_rgba(18,59,42,0.1)] sm:p-5 dark:border-[#75B9B3]/20 dark:bg-[#123B2A]"
    >
      <div className="mb-4 flex flex-col gap-3 border-b border-[#E5DEC9] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#75B9B3]/15">
        <div className="flex flex-1 max-w-md items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.searchQuery}
              onChange={(e) => updateFilter('searchQuery', e.target.value)}
              placeholder={t('results.searchPlaceholder')}
              aria-label="Search recommendations"
              className="min-h-[42px] w-full rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] pr-9 pl-9 text-sm text-[#123B2A] placeholder:text-[#355E4B]/65 focus-visible:border-[#198754] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/25 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white dark:placeholder:text-[#FAF8F0]/55"
            />
            {filters.searchQuery && (
              <button
                type="button"
                onClick={() => updateFilter('searchQuery', '')}
                aria-label="Clear search query"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#123B2A] hover:text-[#198754] dark:text-[#75B9B3] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <VoiceSearchButton
            onTranscript={(text) => updateFilter('searchQuery', text)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs font-medium text-[#355E4B] tabular-nums dark:text-[#FAF8F0]/85">
            {t('results.showingCount', {
              filtered: filteredCount,
              total: totalCount,
            })}
          </p>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                onChange({
                  ...INITIAL_OPPORTUNITY_FILTERS,
                  sortBy: filters.sortBy,
                })
              }
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('results.resetFilters')}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <div>
          <label
            htmlFor="filter-state"
            className="mb-1 block text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
          >
            {t('results.stateLabel')}
          </label>
          <SelectInput
            id="filter-state"
            value={filters.state}
            onChange={(e) => updateFilter('state', e.target.value)}
          >
            <option value="all">{t('results.allStates')}</option>
            <optgroup label="States (28)">
              {INDIA_STATES.map((stateName) => (
                <option key={stateName} value={stateName}>
                  {stateName}
                </option>
              ))}
            </optgroup>
            <optgroup label="Union Territories (8)">
              {INDIA_UNION_TERRITORIES.map((utName) => (
                <option key={utName} value={utName}>
                  {utName}
                </option>
              ))}
            </optgroup>
          </SelectInput>
        </div>

        <div>
          <label
            htmlFor="filter-category"
            className="mb-1 block text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
          >
            {t('results.categoryLabel')}
          </label>
          <SelectInput
            id="filter-category"
            value={filters.category}
            onChange={(e) =>
              updateFilter(
                'category',
                e.target.value as 'all' | OpportunityCategory,
              )
            }
          >
            <option value="all">{t('results.allCategories')}</option>
            <option value="Internships">{t('tracks.internships.title')}</option>
            <option value="Government Schemes">{t('tracks.schemes.title')}</option>
            <option value="Scholarships">{t('tracks.scholarships.title')}</option>
            <option value="Apprenticeships">{t('tracks.apprenticeships.title')}</option>
          </SelectInput>
        </div>

        <div>
          <label
            htmlFor="filter-scheme-category"
            className="mb-1 block text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
          >
            {t('results.schemeCategoryLabel', 'Scheme Domain')}
          </label>
          <SelectInput
            id="filter-scheme-category"
            value={filters.schemeCategory}
            onChange={(e) => updateFilter('schemeCategory', e.target.value)}
          >
            <option value="all">
              {t('results.allSchemeCategories', 'All Domains')}
            </option>
            {WELFARE_SCHEME_CATEGORIES.map((cat) => (
              <option key={cat.title} value={cat.title}>
                {cat.title}
              </option>
            ))}
          </SelectInput>
        </div>

        <div>
          <label
            htmlFor="filter-eligibility"
            className="mb-1 block text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
          >
            {t('results.eligibilityLabel')}
          </label>
          <SelectInput
            id="filter-eligibility"
            value={filters.eligibilityStatus}
            onChange={(e) =>
              updateFilter(
                'eligibilityStatus',
                e.target.value as 'all' | EligibilityStatus,
              )
            }
          >
            <option value="all">{t('results.allEligibility')}</option>
            <option value="Eligible">Eligible</option>
            <option value="Possibly Eligible">Possibly Eligible</option>
            <option value="Not Eligible">Not Eligible</option>
          </SelectInput>
        </div>

        <div>
          <label
            htmlFor="filter-app-status"
            className="mb-1 block text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
          >
            {t('results.appStatusLabel')}
          </label>
          <SelectInput
            id="filter-app-status"
            value={filters.applicationStatus}
            onChange={(e) =>
              updateFilter(
                'applicationStatus',
                e.target.value as 'all' | ApplicationStatus,
              )
            }
          >
            <option value="all">{t('results.allStatuses')}</option>
            <option value="Open">Open</option>
            <option value="Closing Soon">Closing Soon</option>
            <option value="Closed">Closed</option>
          </SelectInput>
        </div>

        <div>
          <label
            htmlFor="filter-mode"
            className="mb-1 block text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
          >
            {t('results.workModeLabel')}
          </label>
          <SelectInput
            id="filter-mode"
            value={filters.workMode}
            onChange={(e) =>
              updateFilter('workMode', e.target.value as 'all' | WorkMode)
            }
          >
            <option value="all">{t('results.allModes')}</option>
            <option value="Remote">Remote</option>
            <option value="Hybrid">Hybrid</option>
            <option value="On-site">On-site</option>
          </SelectInput>
        </div>

        <div>
          <label
            htmlFor="filter-sort"
            className="mb-1 block text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
          >
            {t('results.sortByLabel')}
          </label>
          <SelectInput
            id="filter-sort"
            value={filters.sortBy}
            onChange={(e) =>
              updateFilter('sortBy', e.target.value as SortOption)
            }
          >
            <option value="relevance">{t('results.sortRelevance')}</option>
            <option value="deadline">{t('results.sortDeadline')}</option>
          </SelectInput>
        </div>
      </div>
    </section>
  );
}
