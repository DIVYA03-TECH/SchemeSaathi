import {
  AlertTriangle,
  Database,
  DownloadCloud,
  RefreshCw,
  SearchX,
} from 'lucide-react';
import { Button } from '../ui/button';

interface EmptyBackendStateProps {
  selectedCategoryLabel: string;
  databaseEmpty: boolean;
  totalVerifiedInCategory: number;
  isIngesting: boolean;
  onEditProfile: () => void;
  onIngestSources: () => void;
  onRefresh: () => void;
}

export function AwaitingBackendEmptyState({
  selectedCategoryLabel,
  databaseEmpty,
  totalVerifiedInCategory,
  isIngesting,
  onEditProfile,
  onIngestSources,
  onRefresh,
}: EmptyBackendStateProps) {
  return (
    <section
      aria-label="Recommendations empty state"
      className="rounded-[22px] border border-[#E5DEC9] bg-white p-8 text-center shadow-xs sm:p-12 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#E8F5EE] text-[#198754]">
        <Database className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="font-display mt-4 text-xl font-extrabold text-[#123B2A] dark:text-white">
        {databaseEmpty
          ? `No Verified ${selectedCategoryLabel} in Database Yet`
          : `No Eligible ${selectedCategoryLabel} Matched Your Profile`}
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
        {databaseEmpty ? (
          <>
            The database currently contains{' '}
            <span className="font-bold text-[#123B2A] dark:text-[#F5A623]">
              0 verified
            </span>{' '}
            records for{' '}
            <span className="font-bold text-[#123B2A] dark:text-white">
              {selectedCategoryLabel}
            </span>
            . Click{' '}
            <span className="font-bold text-[#123B2A] dark:text-white">
              Ingest Official Sources
            </span>{' '}
            to extract real, verified records from official government portals
            (NSP, myScheme, PM Internship, MP Scholarship, NATS) and partner
            platforms (Internshala, Unstop, Buddy4Study, Vidyasaarathi).
          </>
        ) : (
          <>
            Inspected{' '}
            <span className="font-bold text-[#123B2A] dark:text-[#F5A623]">
              {totalVerifiedInCategory} verified
            </span>{' '}
            {selectedCategoryLabel.toLowerCase()} in the database, but none
            satisfied all mandatory eligibility criteria for your current
            profile. You can adjust your profile details or refresh official
            portals for more records.
          </>
        )}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button type="button" variant="outline" onClick={onEditProfile}>
          Edit Profile Criteria
        </Button>
        <Button
          type="button"
          variant="default"
          onClick={onIngestSources}
          disabled={isIngesting}
        >
          <DownloadCloud className="h-4 w-4" aria-hidden="true" />
          <span>
            {isIngesting
              ? 'Ingesting Official Portals...'
              : databaseEmpty
                ? 'Ingest Official Sources'
                : 'Refresh Official Sources'}
          </span>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onRefresh}
          disabled={isIngesting}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Check for Results</span>
        </Button>
      </div>
    </section>
  );
}

interface NoFilterMatchesStateProps {
  onResetFilters: () => void;
}

export function NoFilterMatchesState({
  onResetFilters,
}: NoFilterMatchesStateProps) {
  return (
    <section
      aria-label="No matching results"
      className="rounded-[22px] border border-[#E5DEC9] bg-white p-8 text-center shadow-xs sm:p-10 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#E8F5EE] text-[#198754]">
        <SearchX className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="font-display mt-4 text-lg font-extrabold text-[#123B2A] dark:text-white">
        No results found
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
        No opportunities match your current filter combination. Reset filters to
        view all available recommendations.
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={onResetFilters}
        className="mt-5"
      >
        Reset Filters
      </Button>
    </section>
  );
}

interface ResultsErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ResultsErrorState({ message, onRetry }: ResultsErrorStateProps) {
  return (
    <section
      role="alert"
      className="rounded-[22px] border border-[#F3A69A]/70 bg-[#FDEAE7]/60 p-8 text-center sm:p-10 dark:border-[#F3A69A]/35 dark:bg-[#0C261B]"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#FDEAE7] text-[#123B2A] dark:bg-[#123B2A] dark:text-[#F3A69A]">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="font-display mt-4 text-lg font-extrabold text-[#123B2A] dark:text-white">
        Unable to load recommendations
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#355E4B] dark:text-[#FAF8F0]">
        {message}
      </p>
      <Button
        type="button"
        variant="default"
        onClick={onRetry}
        className="mt-5"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        <span>Retry</span>
      </Button>
    </section>
  );
}
