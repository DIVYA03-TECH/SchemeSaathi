import { ArrowLeft, Bookmark, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import CompareModalOrView from '../components/results/CompareModalOrView';
import OpportunityCardSkeleton from '../components/results/OpportunityCardSkeleton';
import OpportunityFilters from '../components/results/OpportunityFilters';
import ProfileSummaryBar from '../components/results/ProfileSummaryBar';
import ResultOpportunityCard from '../components/results/ResultOpportunityCard';
import {
  AwaitingBackendEmptyState,
  NoFilterMatchesState,
  ResultsErrorState,
} from '../components/results/ResultsStates';
import StickyCompareBar from '../components/results/StickyCompareBar';
import { Button } from '../components/ui/button';
import { usePortal } from '../context/PortalContext';
import {
  fetchRecommendedOpportunities,
  runOfficialSourceIngestion,
} from '../services/opportunityService';
import {
  INITIAL_OPPORTUNITY_FILTERS,
  type OpportunityFiltersState,
  type OpportunityRecord,
  type OpportunityType,
  type UserProfileData,
} from '../types/portal';
import { filterAndSortOpportunities } from '../utils/opportunityHelpers';
import { FORM_CONFIG_BY_TYPE } from '../utils/profileFormConfig';

interface RecommendationsState {
  opportunityType?: OpportunityType;
  profileData?: UserProfileData;
}

const VALID_TYPES: OpportunityType[] = [
  'internships',
  'schemes',
  'scholarships',
  'apprenticeships',
  'all',
];

const PAGE_SIZE = 6;

export default function Recommendations() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const {
    opportunityType: contextType,
    setOpportunityType,
    profileData: contextProfile,
    savedOpportunities,
    isOpportunitySaved,
    toggleSaveOpportunity,
    compareOpportunities,
    toggleCompareOpportunity,
  } = usePortal();

  const state = (location.state as RecommendationsState | null) ?? null;
  const queryType = searchParams.get('type') as OpportunityType | null;
  const candidateType = state?.opportunityType ?? queryType ?? contextType;
  const resolvedType: OpportunityType | null =
    candidateType && VALID_TYPES.includes(candidateType) ? candidateType : null;
  const resolvedProfile = state?.profileData ?? contextProfile;

  useEffect(() => {
    if (resolvedType && resolvedType !== contextType) {
      setOpportunityType(resolvedType);
    }
  }, [resolvedType, contextType, setOpportunityType]);

  const querySchemeCategory = searchParams.get('schemeCategory') || 'all';
  const queryState = searchParams.get('state') || 'all';
  const querySearch = searchParams.get('q') || '';

  const [opportunities, setOpportunities] = useState<OpportunityRecord[]>([]);
  const [summaryExplanation, setSummaryExplanation] = useState<string>('');
  const [databaseEmpty, setDatabaseEmpty] = useState<boolean>(false);
  const [totalVerifiedInCategory, setTotalVerifiedInCategory] =
    useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [loadingStatus, setLoadingStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'recommended' | 'saved'>(
    'recommended',
  );
  const [filters, setFilters] = useState<OpportunityFiltersState>(() => ({
    ...INITIAL_OPPORTUNITY_FILTERS,
    schemeCategory: querySchemeCategory,
    state: queryState,
    searchQuery: querySearch,
  }));
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      schemeCategory: querySchemeCategory,
      state: queryState !== 'all' ? queryState : prev.state,
      searchQuery: querySearch || prev.searchQuery,
    }));
  }, [querySchemeCategory, queryState, querySearch]);

  const handleIngestSources = useCallback(async () => {
    if (!resolvedType) return;
    setIsIngesting(true);
    setIsLoading(true);
    setLoadingStatus(
      'Ingesting verified opportunities from official Indian government portals...',
    );
    setErrorMessage(null);

    try {
      const ingestRes = await runOfficialSourceIngestion({
        opportunityType: resolvedType,
        profileData: resolvedProfile,
      });

      const refreshed = await fetchRecommendedOpportunities({
        opportunityType: resolvedType,
        profileData: resolvedProfile,
      });

      setOpportunities(refreshed.opportunities);
      setDatabaseEmpty(refreshed.databaseEmpty);
      setTotalVerifiedInCategory(refreshed.totalVerifiedInCategory);
      setSummaryExplanation(refreshed.summaryExplanation ?? '');
      toast.success(
        `Synced ${ingestRes.extractedCount} official records. Found ${refreshed.opportunities.length} matching opportunities.`,
      );
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to ingest opportunities from official portals.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsIngesting(false);
      setIsLoading(false);
      setLoadingStatus('');
    }
  }, [resolvedType, resolvedProfile]);

  const loadRecommendations = useCallback(
    async (allowAutoIngest = true) => {
      if (!resolvedType) return;

      const controller = new AbortController();
      setIsLoading(true);
      setLoadingStatus('');
      setErrorMessage(null);

      try {
        let result = await fetchRecommendedOpportunities({
          opportunityType: resolvedType,
          profileData: resolvedProfile,
          signal: controller.signal,
        });

        // If database has 0 verified records for this category, trigger official portal ingestion automatically
        if (result.databaseEmpty && allowAutoIngest) {
          setIsIngesting(true);
          setLoadingStatus(
            'Database has 0 verified records for this category — ingesting from official Indian government portals...',
          );
          await runOfficialSourceIngestion({
            opportunityType: resolvedType,
            profileData: resolvedProfile,
            signal: controller.signal,
          });
          result = await fetchRecommendedOpportunities({
            opportunityType: resolvedType,
            profileData: resolvedProfile,
            signal: controller.signal,
          });
        }

        setOpportunities(result.opportunities);
        setDatabaseEmpty(result.databaseEmpty);
        setTotalVerifiedInCategory(result.totalVerifiedInCategory);
        setSummaryExplanation(result.summaryExplanation ?? '');
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Unable to reach the recommendation engine. Verify the backend server is running.',
          );
        }
      } finally {
        setIsIngesting(false);
        setIsLoading(false);
        setLoadingStatus('');
      }
    },
    [resolvedType, resolvedProfile],
  );

  useEffect(() => {
    loadRecommendations(true);
  }, [loadRecommendations]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters, activeTab]);

  const activeSourceList =
    activeTab === 'saved' ? savedOpportunities : opportunities;

  const filteredList = useMemo(
    () => filterAndSortOpportunities(activeSourceList, filters),
    [activeSourceList, filters],
  );

  const visibleOpportunities = useMemo(
    () => filteredList.slice(0, visibleCount),
    [filteredList, visibleCount],
  );

  if (!resolvedType) {
    return (
      <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
        <PortalHeader currentStep={3} />
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-[22px] border border-[#E5DEC9] bg-white p-8 shadow-sm dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#123B2A] dark:text-white">
              Profile details needed
            </h1>
            <p className="mt-2 text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
              Please select an opportunity category and complete your profile
              before viewing matches.
            </p>
            <Button
              type="button"
              onClick={() => navigate('/profile')}
              className="mt-6"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Go to Eligibility Check</span>
            </Button>
          </div>
        </main>
        <PortalFooter />
      </div>
    );
  }

  const config = FORM_CONFIG_BY_TYPE[resolvedType];

  const handleGoToProfile = () => {
    navigate(`/profile?type=${encodeURIComponent(resolvedType)}`, {
      state: { opportunityType: resolvedType },
    });
  };

  const handleBookmarkToggle = (opportunity: OpportunityRecord) => {
    const alreadySaved = isOpportunitySaved(opportunity.id);
    toggleSaveOpportunity(opportunity);
    toast.success(
      alreadySaved
        ? 'Removed opportunity from saved bookmarks.'
        : 'Saved opportunity to your bookmarks.',
    );
  };

  const handleCheckResults = async () => {
    await loadRecommendations(false);
    toast.info('Checked latest verified matches for your profile.');
  };

  return (
    <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
      <PortalHeader currentStep={3} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#198754] tabular-nums dark:text-[#75B9B3]">
            {t('results.pageKicker')}
          </p>
          <div
            className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E8F5EE] dark:bg-[#0C261B]"
            role="progressbar"
            aria-valuenow={3}
            aria-valuemin={1}
            aria-valuemax={3}
            aria-label="Step 3 of 3"
          >
            <div className="h-full w-full rounded-full bg-[#198754] dark:bg-[#F5A623]" />
          </div>
        </div>

        <ProfileSummaryBar
          opportunityType={resolvedType}
          profileData={resolvedProfile}
          onBackToProfile={handleGoToProfile}
          onEditProfile={handleGoToProfile}
        />

        {summaryExplanation && !isLoading && !errorMessage && (
          <section
            aria-label="Recommendation summary"
            className="rounded-[18px] border border-[#198754]/25 bg-[#E8F5EE] px-5 py-3.5 text-sm font-medium text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]"
          >
            {summaryExplanation}
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Opportunity lists"
            className="inline-flex items-center gap-1 rounded-[16px] border border-[#E5DEC9] bg-white p-1 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'recommended'}
              onClick={() => setActiveTab('recommended')}
              className={[
                'cursor-pointer rounded-[12px] px-4 py-2 text-xs font-bold transition-colors sm:text-sm whitespace-nowrap',
                activeTab === 'recommended'
                  ? 'bg-[#198754] text-white'
                  : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#75B9B3] dark:hover:text-white',
              ].join(' ')}
            >
              {t('results.recommendedTab')}{' '}
              <span className="ml-1 font-mono tabular-nums opacity-85">
                ({opportunities.length})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'saved'}
              onClick={() => setActiveTab('saved')}
              className={[
                'inline-flex cursor-pointer items-center gap-1.5 rounded-[12px] px-4 py-2 text-xs font-bold transition-colors sm:text-sm whitespace-nowrap',
                activeTab === 'saved'
                  ? 'bg-[#198754] text-white'
                  : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#75B9B3] dark:hover:text-white',
              ].join(' ')}
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('results.savedTab')}</span>
              <span className="font-mono tabular-nums opacity-85">
                ({savedOpportunities.length})
              </span>
            </button>
          </div>
        </div>

        <OpportunityFilters
          filters={filters}
          onChange={setFilters}
          totalCount={activeSourceList.length}
          filteredCount={filteredList.length}
        />

        {isLoading ? (
          <div className="space-y-4">
            {loadingStatus && (
              <div
                role="status"
                className="rounded-[18px] border border-[#198754]/25 bg-[#E8F5EE] px-5 py-3.5 text-sm font-semibold text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]"
              >
                {loadingStatus}
              </div>
            )}
            <OpportunityCardSkeleton count={6} />
          </div>
        ) : errorMessage ? (
          <ResultsErrorState
            message={errorMessage}
            onRetry={() => loadRecommendations(true)}
          />
        ) : activeTab === 'saved' && savedOpportunities.length === 0 ? (
          <section
            aria-label="No saved opportunities"
            className="rounded-[22px] border border-[#E5DEC9] bg-white p-8 text-center shadow-xs sm:p-10 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#E8F5EE] text-[#198754]">
              <Bookmark className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display mt-4 text-lg font-extrabold text-[#123B2A] dark:text-white">
              No saved opportunities yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
              Click Save Opportunity on any match card to bookmark it here for
              quick reference.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveTab('recommended')}
              className="mt-5"
            >
              View Recommended Matches
            </Button>
          </section>
        ) : activeSourceList.length === 0 ? (
          <AwaitingBackendEmptyState
            selectedCategoryLabel={config.label}
            databaseEmpty={databaseEmpty}
            totalVerifiedInCategory={totalVerifiedInCategory}
            isIngesting={isIngesting}
            onEditProfile={handleGoToProfile}
            onIngestSources={handleIngestSources}
            onRefresh={handleCheckResults}
          />
        ) : filteredList.length === 0 ? (
          <NoFilterMatchesState
            onResetFilters={() => setFilters(INITIAL_OPPORTUNITY_FILTERS)}
          />
        ) : (
          <>
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              aria-label={
                activeTab === 'saved'
                  ? 'Saved opportunities list'
                  : 'Recommended opportunities list'
              }
              className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
            >
              {visibleOpportunities.map((opportunity, idx) => (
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
            </motion.section>

            {filteredList.length > visibleCount && (
              <div className="flex flex-col items-center justify-center gap-3 pt-4">
                <p className="text-xs font-medium text-[#355E4B] tabular-nums dark:text-[#75B9B3]">
                  {t('results.showingCount', {
                    filtered: visibleOpportunities.length,
                    total: filteredList.length,
                  })}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  {t('results.loadMore')}
                </Button>
              </div>
            )}
          </>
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
