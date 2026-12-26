import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Filter,
  Heart,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import { renderWelfareCategoryIcon } from '../components/home/WelfareCategoriesSection';
import { usePortal } from '../context/PortalContext';
import {
  fetchPublicOpportunities,
  fetchRecommendedOpportunities,
} from '../services/opportunityService';
import {
  WELFARE_SCHEME_CATEGORIES,
  findWelfareCategoryBySlug,
  getWelfareCategorySlug,
  type EligibilityStatus,
  type OpportunityRecord,
  type SchemeStatusLabel,
} from '../types/portal';

const PAGE_SIZE = 12;

type GovLevelFilter = 'all' | 'central' | 'state';
type StatusFilter = 'all' | SchemeStatusLabel;
type EligibilityFilter = 'all' | EligibilityStatus;
type SortMode = 'relevance' | 'latest';

function resolveSchemeStatusLabel(item: OpportunityRecord): SchemeStatusLabel {
  if (item.schemeStatusLabel) return item.schemeStatusLabel;
  if (item.sourceTrustStatus === 'Historical') return 'Historical';
  if (item.sourceTrustStatus === 'Discontinued' || item.applicationStatus === 'Closed') {
    if (/\bmerged\b/i.test(item.title)) return 'Merged';
    return 'Closed';
  }
  return 'Active';
}

function getStatusBadgeClasses(status: SchemeStatusLabel): string {
  switch (status) {
    case 'Active':
      return 'bg-[#E8F5EE] text-[#075B43] border border-[#198754]/25';
    case 'Merged':
      return 'bg-[#FEF0D1] text-[#8A5300] border border-[#F5A623]/40';
    case 'Historical':
      return 'bg-[#EEF2F6] text-[#334155] border border-[#CBD5E1]';
    case 'Closed':
      return 'bg-[#FDEAE7] text-[#9A2E20] border border-[#F3A69A]/60';
  }
}

function getEligibilityBadgeClasses(status: EligibilityStatus): string {
  switch (status) {
    case 'Eligible':
      return 'bg-[#198754] text-white';
    case 'Possibly Eligible':
      return 'bg-[#FEF0D1] text-[#123B2A] border border-[#F5A623]/40';
    case 'Not Eligible':
      return 'bg-[#FDEAE7] text-[#9A2E20] border border-[#F3A69A]/50';
  }
}

function isCentralLevel(item: OpportunityRecord): boolean {
  return (item.governmentLevel ?? 'central').toLowerCase().includes('central');
}

export default function CategoryDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const category = findWelfareCategoryBySlug(slug);

  const { profileData, isOpportunitySaved, toggleSaveOpportunity } = usePortal();

  const [schemes, setSchemes] = useState<OpportunityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [govLevelFilter, setGovLevelFilter] = useState<GovLevelFilter>('all');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [eligibilityFilter, setEligibilityFilter] =
    useState<EligibilityFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortMode>('relevance');

  const [currentPage, setCurrentPage] = useState(1);
  const [loadedExtraCount, setLoadedExtraCount] = useState(0);

  const hasProfileContext = Boolean(
    profileData.state ||
      profileData.highestQualification ||
      profileData.age ||
      profileData.occupation ||
      profileData.farmerStatus ||
      profileData.gender ||
      profileData.disabilityStatus ||
      profileData.socialCategory ||
      profileData.annualFamilyIncome,
  );

  // Reset pagination & filters when switching categories
  useEffect(() => {
    setSearchQuery('');
    setGovLevelFilter('all');
    setStateFilter('all');
    setEligibilityFilter('all');
    setStatusFilter('all');
    setSortBy('relevance');
    setCurrentPage(1);
    setLoadedExtraCount(0);
  }, [slug]);

  useEffect(() => {
    if (!category) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const loadCategorySchemes = async () => {
      try {
        const publicPromise = fetchPublicOpportunities({
          schemeCategory: category.title,
          limit: 300,
          signal: controller.signal,
        });

        const recPromise = hasProfileContext
          ? fetchRecommendedOpportunities({
              opportunityType: 'all',
              schemeCategory: category.title,
              includeIneligible: true,
              profileData,
              signal: controller.signal,
            }).catch(() => null)
          : Promise.resolve(null);

        const [publicRes, recRes] = await Promise.all([publicPromise, recPromise]);

        if (controller.signal.aborted) return;

        const recById = new Map<string, OpportunityRecord>();
        if (recRes) {
          for (const rec of recRes.opportunities) {
            recById.set(rec.id, rec);
          }
        }

        const merged = publicRes.items.map((item) => {
          const match = recById.get(item.id);
          if (!match) return item;
          return {
            ...item,
            eligibilityStatus: match.eligibilityStatus,
            eligibilityValidated: match.eligibilityValidated,
            validatedConditions: match.validatedConditions,
            missingRequirements: match.missingRequirements,
            disqualifications: match.disqualifications,
            relevanceScore: match.relevanceScore,
            matchScore: match.matchScore,
            matchingExplanation: match.matchingExplanation,
            eligibilitySummary: match.eligibilitySummary,
          };
        });

        setSchemes(merged);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load schemes for this category.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadCategorySchemes();
    return () => controller.abort();
  }, [category, hasProfileContext, profileData]);

  const availableStates = useMemo(() => {
    const stateSet = new Set<string>();
    for (const s of schemes) {
      for (const st of s.states ?? [s.state]) {
        if (st && st !== 'All India') {
          stateSet.add(st);
        }
      }
    }
    const sorted = Array.from(stateSet).sort((a, b) => a.localeCompare(b));
    if (!sorted.includes('Madhya Pradesh') && sorted.length > 0) {
      return sorted;
    }
    // Put Madhya Pradesh first if present
    return [
      ...(sorted.includes('Madhya Pradesh') ? ['Madhya Pradesh'] : []),
      ...sorted.filter((st) => st !== 'Madhya Pradesh'),
    ];
  }, [schemes]);

  const categoryStats = useMemo(() => {
    let central = 0;
    let state = 0;
    let active = 0;
    for (const s of schemes) {
      if (isCentralLevel(s)) central += 1;
      else state += 1;
      if (resolveSchemeStatusLabel(s) === 'Active') active += 1;
    }
    return { total: schemes.length, central, state, active };
  }, [schemes]);

  const filteredSchemes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = schemes.filter((item) => {
      if (q) {
        const haystack = [
          item.title,
          item.shortDescription,
          item.fullDescription,
          item.organization,
          item.state,
          item.targetBeneficiaries ?? '',
          item.stipendOrBenefit,
          ...(item.objectives ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (govLevelFilter === 'central' && !isCentralLevel(item)) return false;
      if (govLevelFilter === 'state' && isCentralLevel(item)) return false;

      if (stateFilter !== 'all') {
        const itemStates = item.states ?? [item.state];
        if (!itemStates.includes(stateFilter)) return false;
      }

      if (eligibilityFilter !== 'all' && item.eligibilityStatus !== eligibilityFilter) {
        return false;
      }

      if (statusFilter !== 'all' && resolveSchemeStatusLabel(item) !== statusFilter) {
        return false;
      }

      return true;
    });

    const eligibilityRank: Record<EligibilityStatus, number> = {
      Eligible: 0,
      'Possibly Eligible': 1,
      'Not Eligible': 2,
    };
    const statusRank: Record<SchemeStatusLabel, number> = {
      Active: 0,
      Merged: 1,
      Closed: 2,
      Historical: 3,
    };

    return [...matched].sort((a, b) => {
      if (sortBy === 'latest') {
        const aTime = Date.parse(a.updatedAtRaw ?? a.lastVerifiedRaw ?? '') || 0;
        const bTime = Date.parse(b.updatedAtRaw ?? b.lastVerifiedRaw ?? '') || 0;
        if (bTime !== aTime) return bTime - aTime;
        return (
          statusRank[resolveSchemeStatusLabel(a)] -
          statusRank[resolveSchemeStatusLabel(b)]
        );
      }

      const sDiff =
        statusRank[resolveSchemeStatusLabel(a)] -
        statusRank[resolveSchemeStatusLabel(b)];
      if (sDiff !== 0) return sDiff;

      if (hasProfileContext) {
        const eDiff =
          eligibilityRank[a.eligibilityStatus] -
          eligibilityRank[b.eligibilityStatus];
        if (eDiff !== 0) return eDiff;
      }

      const scoreDiff =
        (b.matchScore ?? b.relevanceScore) - (a.matchScore ?? a.relevanceScore);
      if (scoreDiff !== 0) return scoreDiff;

      return Number(a.id) - Number(b.id);
    });
  }, [
    schemes,
    searchQuery,
    govLevelFilter,
    stateFilter,
    eligibilityFilter,
    statusFilter,
    sortBy,
    hasProfileContext,
  ]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
    setLoadedExtraCount(0);
  }, [
    searchQuery,
    govLevelFilter,
    stateFilter,
    eligibilityFilter,
    statusFilter,
    sortBy,
  ]);

  const totalItems = filteredSchemes.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * PAGE_SIZE;
  const visibleLimit = Math.min(
    totalItems,
    startIndex + PAGE_SIZE + loadedExtraCount,
  );
  const visibleSchemes = filteredSchemes.slice(startIndex, visibleLimit);
  const remainingAfterVisible = Math.max(0, totalItems - visibleLimit);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      govLevelFilter !== 'all' ||
      stateFilter !== 'all' ||
      eligibilityFilter !== 'all' ||
      statusFilter !== 'all',
  );

  const resetFilters = () => {
    setSearchQuery('');
    setGovLevelFilter('all');
    setStateFilter('all');
    setEligibilityFilter('all');
    setStatusFilter('all');
    setSortBy('relevance');
    setCurrentPage(1);
    setLoadedExtraCount(0);
  };

  if (!category) {
    return (
      <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
        <PortalHeader />
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <div className="rounded-[24px] border border-[#E5DEC9] bg-white p-8 shadow-sm dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
            <AlertCircle
              className="mx-auto h-10 w-10 text-[#F5A623]"
              aria-hidden="true"
            />
            <h1 className="mt-4 font-display text-2xl font-extrabold text-[#123B2A] dark:text-white">
              Category Not Found
            </h1>
            <p className="mt-2 text-sm text-[#355E4B] dark:text-[#FAF8F0]/80">
              We couldn&apos;t find the requested scheme category. Browse all 10
              verified citizen welfare categories below.
            </p>
            <Link
              to="/categories"
              className="mt-6 inline-flex items-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#146C43]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Browse All Categories</span>
            </Link>
          </div>
        </main>
        <PortalFooter />
      </div>
    );
  }

  return (
    <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Category Header Banner */}
        <section className="rounded-[24px] border border-[#E5DEC9] bg-white p-6 shadow-[0_14px_34px_-18px_rgba(18,59,42,0.16)] sm:p-8 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]"
          >
            <Link to="/" className="hover:text-[#123B2A] dark:hover:text-white">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
            <Link
              to="/categories"
              className="hover:text-[#123B2A] dark:hover:text-white"
            >
              Categories
            </Link>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
            <span className="font-bold text-[#123B2A] dark:text-white">
              {category.title}
            </span>
          </nav>

          <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] border border-[#E5DEC9] bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#0C261B]">
                {renderWelfareCategoryIcon(
                  category.icon,
                  'h-8 w-8 text-[#075B43] dark:text-[#75B9B3]',
                  2.1,
                )}
              </div>

              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#123B2A] sm:text-3xl dark:text-white">
                  {category.title}
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
                  {category.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-full bg-[#E8F5EE] px-3 py-1 text-[#075B43] tabular-nums">
                    {categoryStats.total} Verified Schemes
                  </span>
                  <span className="rounded-full bg-[#FAF8F0] px-3 py-1 text-[#123B2A] tabular-nums dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                    {categoryStats.active} Active
                  </span>
                  <span className="rounded-full bg-[#FAF8F0] px-3 py-1 text-[#123B2A] tabular-nums dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                    {categoryStats.central} Central · {categoryStats.state} State
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/profile?type=schemes"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-[14px] bg-[#198754] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#146C43]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>
                  {hasProfileContext
                    ? 'Update Eligibility Profile'
                    : 'Check My Eligibility'}
                </span>
              </Link>
              <Link
                to="/categories"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] px-4 py-2 text-xs font-bold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>All Categories</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Search, Filter & Sort Controls */}
        <section
          aria-label="Filter and sort schemes"
          className="rounded-[22px] border border-[#E5DEC9] bg-white p-5 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            {/* Search within category */}
            <div className="relative md:col-span-5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search within ${category.shortTitle} schemes...`}
                aria-label={`Search within ${category.title}`}
                className="min-h-[42px] w-full rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] pr-3 pl-10 text-sm text-[#123B2A] placeholder:text-[#355E4B]/70 focus:border-[#198754] focus:bg-white focus:outline-none dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
              />
            </div>

            {/* Government Level */}
            <div className="md:col-span-2">
              <select
                aria-label="Filter by Government Level"
                value={govLevelFilter}
                onChange={(e) => {
                  const next = e.target.value as GovLevelFilter;
                  setGovLevelFilter(next);
                  if (next === 'central') setStateFilter('all');
                }}
                className="min-h-[42px] w-full cursor-pointer rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] px-3 text-xs font-semibold text-[#123B2A] focus:border-[#198754] focus:outline-none dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
              >
                <option value="all">All Govts (Central &amp; State)</option>
                <option value="central">Central Government</option>
                <option value="state">State Government</option>
              </select>
            </div>

            {/* State selector (includes Madhya Pradesh) */}
            <div className="md:col-span-2">
              <select
                aria-label="Filter by State"
                value={stateFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setStateFilter(next);
                  if (next !== 'all') setGovLevelFilter('state');
                }}
                className="min-h-[42px] w-full cursor-pointer rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] px-3 text-xs font-semibold text-[#123B2A] focus:border-[#198754] focus:outline-none dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
              >
                <option value="all">All States</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {/* Eligibility filter */}
            <div className="md:col-span-3">
              <select
                aria-label="Filter by Eligibility"
                value={eligibilityFilter}
                onChange={(e) =>
                  setEligibilityFilter(e.target.value as EligibilityFilter)
                }
                className="min-h-[42px] w-full cursor-pointer rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] px-3 text-xs font-semibold text-[#123B2A] focus:border-[#198754] focus:outline-none dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
              >
                <option value="all">Eligibility: All</option>
                <option value="Eligible">Eligible</option>
                <option value="Possibly Eligible">Possibly Eligible</option>
                <option value="Not Eligible">Not Eligible</option>
              </select>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DEC9]/75 pt-3.5 dark:border-[#75B9B3]/20">
            {/* Scheme Status Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold text-[#355E4B] dark:text-[#75B9B3]">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Status:</span>
              </span>
              {(['all', 'Active', 'Closed', 'Merged', 'Historical'] as const).map(
                (st) => {
                  const selected = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={[
                        'cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors',
                        selected
                          ? 'bg-[#123B2A] text-white'
                          : 'border border-[#E5DEC9] bg-[#FAF8F0] text-[#123B2A] hover:border-[#198754] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white',
                      ].join(' ')}
                    >
                      {st === 'all' ? 'All Statuses' : st}
                    </button>
                  );
                },
              )}
            </div>

            {/* Sort & Count */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-[#355E4B] tabular-nums dark:text-[#FAF8F0]/80">
                Showing {totalItems === 0 ? 0 : startIndex + 1}–{visibleLimit} of{' '}
                {totalItems} schemes
              </span>

              <select
                aria-label="Sort schemes"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                className="min-h-[36px] cursor-pointer rounded-[10px] border border-[#E5DEC9] bg-[#FAF8F0] px-2.5 text-xs font-bold text-[#123B2A] focus:border-[#198754] focus:outline-none dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="latest">Sort: Latest Updates</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[10px] border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#123B2A] hover:bg-[#FAF8F0]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Results State */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-72 animate-pulse rounded-[22px] border border-[#E5DEC9] bg-white/80 p-6 dark:border-[#75B9B3]/20 dark:bg-[#123B2A]/60"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-[22px] border border-[#F3A69A] bg-white p-8 text-center">
            <AlertCircle
              className="mx-auto h-8 w-8 text-[#9A2E20]"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-bold text-[#123B2A]">{error}</p>
          </div>
        ) : visibleSchemes.length === 0 ? (
          <div className="rounded-[22px] border border-[#E5DEC9] bg-white p-10 text-center dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
            <p className="text-base font-bold text-[#123B2A] dark:text-white">
              No schemes match your active filters in {category.title}.
            </p>
            <p className="mt-1 text-xs text-[#355E4B] dark:text-[#FAF8F0]/80">
              Try clearing search keywords or resetting the status/government filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#198754] px-4 py-2 text-xs font-bold text-white hover:bg-[#146C43]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset All Filters</span>
            </button>
          </div>
        ) : (
          <>
            {/* Responsive Scheme Cards Grid */}
            <section
              aria-label={`${category.title} scheme listings`}
              className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
            >
              {visibleSchemes.map((item) => {
                const schemeStatus = resolveSchemeStatusLabel(item);
                const saved = isOpportunitySaved(item.id);
                const central = isCentralLevel(item);
                const stateLabel = central
                  ? 'Central Govt'
                  : `State Govt · ${item.state}`;

                return (
                  <article
                    key={item.id}
                    className="flex h-full flex-col justify-between rounded-[22px] border border-[#E5DEC9] bg-white p-5 shadow-[0_10px_26px_-18px_rgba(18,59,42,0.16)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#075B43] hover:shadow-[0_18px_32px_-16px_rgba(7,91,67,0.2)] dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
                  >
                    <div>
                      {/* Top Bar: Category Icon + Status + Save */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center justify-center rounded-[12px] bg-[#FAF8F0] p-2 dark:bg-[#0C261B]">
                            {renderWelfareCategoryIcon(
                              category.icon,
                              'h-5 w-5 text-[#075B43] dark:text-[#75B9B3]',
                              2.1,
                            )}
                          </span>

                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${getStatusBadgeClasses(schemeStatus)}`}
                          >
                            {schemeStatus}
                          </span>

                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F0] px-2.5 py-0.5 text-[11px] font-bold text-[#123B2A] dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                            {central ? (
                              <Building2 className="h-3 w-3 text-[#075B43]" aria-hidden="true" />
                            ) : (
                              <MapPin className="h-3 w-3 text-[#F5A623]" aria-hidden="true" />
                            )}
                            <span>{stateLabel}</span>
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSaveOpportunity(item)}
                          aria-pressed={saved}
                          aria-label={saved ? 'Remove from saved' : 'Save scheme'}
                          className={[
                            'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors',
                            saved
                              ? 'border-[#198754] bg-[#E8F5EE] text-[#198754]'
                              : 'border-[#E5DEC9] bg-white text-[#355E4B] hover:border-[#F5A623] hover:text-[#123B2A]',
                          ].join(' ')}
                        >
                          <Heart
                            className={saved ? 'h-4 w-4 fill-current' : 'h-4 w-4'}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      {/* Official Scheme Name */}
                      <h2 className="mt-3.5 font-display text-base font-extrabold leading-snug text-[#123B2A] dark:text-white">
                        {item.title}
                      </h2>

                      {/* Short Description */}
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
                        {item.shortDescription}
                      </p>

                      {/* Target Beneficiaries */}
                      <div className="mt-3 flex items-start gap-2 text-xs text-[#123B2A] dark:text-[#FAF8F0]">
                        <Users
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#075B43] dark:text-[#75B9B3]"
                          aria-hidden="true"
                        />
                        <p className="line-clamp-2 leading-snug">
                          <span className="font-bold">Target: </span>
                          <span className="text-[#355E4B] dark:text-[#FAF8F0]/80">
                            {item.targetBeneficiaries || item.eligibilityCriteria[0] || 'Eligible Indian citizens'}
                          </span>
                        </p>
                      </div>

                      {/* Benefit Summary */}
                      <div className="mt-3 rounded-[14px] border border-[#E5DEC9]/80 bg-[#FAF8F0] px-3 py-2.5 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#075B43] dark:text-[#75B9B3]">
                          Benefit Summary
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs font-bold text-[#123B2A] dark:text-white">
                          {item.stipendOrBenefit}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer: Eligibility badge + Action Buttons */}
                    <div className="mt-4 space-y-3 border-t border-[#E5DEC9]/75 pt-3.5 dark:border-[#75B9B3]/20">
                      {hasProfileContext && (
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${getEligibilityBadgeClasses(item.eligibilityStatus)}`}
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            <span>{item.eligibilityStatus}</span>
                          </span>
                          {item.matchScore !== undefined && (
                            <span className="text-[11px] font-bold text-[#355E4B] tabular-nums dark:text-[#75B9B3]">
                              {item.matchScore}% match
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <Link
                          to={`/opportunity/${encodeURIComponent(item.id)}`}
                          state={{ opportunity: item }}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-[#198754] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#146C43]"
                        >
                          <span>View Details</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>

                        <a
                          href={item.officialApplicationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] px-3 py-2 text-xs font-bold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                        >
                          <span>Apply Now</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Load More & Pagination Controls */}
            {(remainingAfterVisible > 0 || totalPages > 1) && (
              <div className="flex flex-col items-center justify-between gap-4 rounded-[20px] border border-[#E5DEC9] bg-white px-5 py-4 sm:flex-row dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
                <div className="flex flex-wrap items-center gap-2">
                  {remainingAfterVisible > 0 && (
                    <button
                      type="button"
                      onClick={() => setLoadedExtraCount((c) => c + PAGE_SIZE)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[12px] bg-[#123B2A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#075B43]"
                    >
                      <span>
                        Load More ({Math.min(PAGE_SIZE, remainingAfterVisible)} more)
                      </span>
                    </button>
                  )}
                  <span className="text-xs font-semibold text-[#355E4B] tabular-nums dark:text-[#FAF8F0]/80">
                    Showing {visibleLimit} of {totalItems} schemes
                  </span>
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Category pagination"
                    className="flex items-center gap-1.5"
                  >
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setCurrentPage((p) => Math.max(1, p - 1));
                        setLoadedExtraCount(0);
                      }}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-[#E5DEC9] bg-[#FAF8F0] text-[#123B2A] disabled:cursor-not-allowed disabled:opacity-45"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {Array.from({ length: totalPages }).map((_, idx) => {
                      const pageNum = idx + 1;
                      const active = pageNum === safePage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => {
                            setCurrentPage(pageNum);
                            setLoadedExtraCount(0);
                          }}
                          className={[
                            'inline-flex h-9 min-w-[36px] cursor-pointer items-center justify-center rounded-[10px] px-2.5 text-xs font-bold tabular-nums',
                            active
                              ? 'bg-[#198754] text-white'
                              : 'border border-[#E5DEC9] bg-[#FAF8F0] text-[#123B2A] hover:border-[#198754]',
                          ].join(' ')}
                        >
                          {pageNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setCurrentPage((p) => Math.min(totalPages, p + 1));
                        setLoadedExtraCount(0);
                      }}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-[#E5DEC9] bg-[#FAF8F0] text-[#123B2A] disabled:cursor-not-allowed disabled:opacity-45"
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </nav>
                )}
              </div>
            )}
          </>
        )}

        {/* Quick Switcher to Other 9 Welfare Categories */}
        <section
          aria-label="Browse other welfare categories"
          className="rounded-[22px] border border-[#E5DEC9] bg-[#FFF9EC] p-5 dark:border-[#75B9B3]/25 dark:bg-[#0C261B]"
        >
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#075B43] dark:text-[#75B9B3]">
            Explore Other Scheme Categories
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {WELFARE_SCHEME_CATEGORIES.map((cat) => {
              const isCurrent = cat.title === category.title;
              return (
                <Link
                  key={cat.title}
                  to={`/category/${getWelfareCategorySlug(cat.title)}`}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors',
                    isCurrent
                      ? 'bg-[#123B2A] text-white'
                      : 'border border-[#E5DEC9] bg-white text-[#123B2A] hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-white',
                  ].join(' ')}
                >
                  {renderWelfareCategoryIcon(cat.icon, 'h-3.5 w-3.5', 2)}
                  <span>{cat.shortTitle}</span>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <PortalFooter />
    </div>
  );
}
