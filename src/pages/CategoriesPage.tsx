import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import { renderWelfareCategoryIcon } from '../components/home/WelfareCategoriesSection';
import { fetchPortalHealth } from '../services/opportunityService';
import {
  WELFARE_SCHEME_CATEGORIES,
  getWelfareCategorySlug,
  type OpportunityType,
} from '../types/portal';

interface CoreTrackSummary {
  type: OpportunityType;
  title: string;
  subtitle: string;
  highlights: string[];
  icon: typeof Building2;
  badgeBg: string;
}

const CORE_TRACKS: CoreTrackSummary[] = [
  {
    type: 'schemes',
    title: 'Government Schemes & Citizen Welfare',
    subtitle:
      'Central & State welfare yojanas covering farmers, healthcare, women, senior citizens, housing, MSMEs, and social security.',
    highlights: ['PM-KISAN', 'Ayushman Bharat', 'PM Awas & Mudra'],
    icon: Building2,
    badgeBg: 'bg-[#FDEAE7] text-[#123B2A]',
  },
  {
    type: 'scholarships',
    title: 'Scholarships',
    subtitle:
      'Pre-matric, post-matric, merit-cum-means, AICTE Pragati, INSPIRE, and state education scholarships.',
    highlights: ['NSP Central Sector', 'Post-Matric SC/OBC', 'MP Medhavi (MMVY)'],
    icon: Award,
    badgeBg: 'bg-[#E8F5EE] text-[#123B2A]',
  },
  {
    type: 'internships',
    title: 'Internships',
    subtitle:
      'PM Internship Scheme (MCA), NITI Aayog, AICTE National Internship Portal, and research fellowships.',
    highlights: ['PM Internship Scheme', 'NITI Aayog', 'AICTE Portal'],
    icon: Briefcase,
    badgeBg: 'bg-[#FEF0D1] text-[#123B2A]',
  },
  {
    type: 'apprenticeships',
    title: 'Apprenticeships',
    subtitle:
      'Official NAPS (MSDE), NATS 2.0 Graduate/Diploma, Indian Railways, and DRDO paid technical apprenticeships.',
    highlights: ['NAPS (Apprenticeship India)', 'NATS 2.0', 'Railway & DRDO'],
    icon: Wrench,
    badgeBg: 'bg-[#FAF8F0] text-[#123B2A] border border-[#E5DEC9]',
  },
];

const QUICK_STATE_FILTERS = [
  'Madhya Pradesh',
  'Maharashtra',
  'Uttar Pradesh',
  'Rajasthan',
  'Karnataka',
  'Tamil Nadu',
];

export default function CategoriesPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [countsByCategory, setCountsByCategory] = useState<
    Record<string, number>
  >({});
  const [countsByType, setCountsByType] = useState<Record<string, number>>({});

  useEffect(() => {
    const controller = new AbortController();
    fetchPortalHealth(controller.signal)
      .then((health) => {
        setCountsByCategory(health.bySchemeCategory ?? {});
        setCountsByType(health.byType ?? {});
      })
      .catch(() => {
        // Silent fallback
      });
    return () => controller.abort();
  }, []);

  const filteredWelfareCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return WELFARE_SCHEME_CATEGORIES;
    return WELFARE_SCHEME_CATEGORIES.filter((cat) =>
      [cat.title, cat.description, ...cat.examples]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [searchQuery]);

  const handleGlobalSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      navigate('/recommendations?type=all');
      return;
    }
    navigate(`/recommendations?type=all&q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Header & Unified Search */}
        <section className="rounded-[24px] border border-[#E5DEC9] bg-white p-6 shadow-[0_14px_34px_-18px_rgba(18,59,42,0.14)] sm:p-8 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#355E4B] hover:text-[#198754] dark:text-[#FEF0D1]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
            <Link
              to="/profile?type=all"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3.5 py-1.5 text-xs font-extrabold text-[#123B2A] transition-colors hover:bg-[#FEF0D1]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#198754]" aria-hidden="true" />
              <span>Run Full Eligibility Check</span>
            </Link>
          </div>

          <h1 className="headline-balance mt-4 font-display text-3xl font-extrabold tracking-tight text-[#123B2A] sm:text-4xl dark:text-white">
            All Scheme Categories &amp; Opportunity Tracks
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
            Explore dedicated tracks for Scholarships, Internships, and
            Apprenticeships alongside all 10 Central &amp; State Citizen Welfare
            Yojana categories.
          </p>

          <form
            onSubmit={handleGlobalSearchSubmit}
            className="mt-6 flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter categories or search schemes (e.g., PM-KISAN, Ayushman, Mudra, NATS, Madhya Pradesh)..."
                aria-label="Search schemes and categories"
                className="min-h-[46px] w-full rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] pr-4 pl-10 text-sm text-[#123B2A] placeholder:text-[#355E4B]/70 focus-visible:border-[#198754] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/25 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[46px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#146C43]"
            >
              <span>Search All Listings</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#355E4B] dark:text-[#75B9B3]">
              Quick state filters:
            </span>
            {QUICK_STATE_FILTERS.map((stateName) => (
              <Link
                key={stateName}
                to={`/recommendations?type=all&state=${encodeURIComponent(stateName)}`}
                className="rounded-full border border-[#E5DEC9] bg-[#FAF8F0] px-3 py-1 text-xs font-bold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
              >
                {stateName}
              </Link>
            ))}
          </div>
        </section>

        {/* Section A: 4 Core Opportunity Tracks (Kept Independent) */}
        <section aria-labelledby="core-tracks-heading">
          <div className="mb-5">
            <span className="inline-flex items-center rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#123B2A]">
              A. Independent Opportunity Tracks
            </span>
            <h2
              id="core-tracks-heading"
              className="mt-2 font-display text-2xl font-extrabold text-[#123B2A] dark:text-white"
            >
              Core Opportunity Portals
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {CORE_TRACKS.map((track) => {
              const Icon = track.icon;
              const typeKey =
                track.type === 'schemes'
                  ? 'scheme'
                  : track.type === 'scholarships'
                    ? 'scholarship'
                    : track.type === 'internships'
                      ? 'internship'
                      : 'apprenticeship';
              const count = countsByType[typeKey];

              return (
                <div
                  key={track.type}
                  className="flex flex-col justify-between rounded-[22px] border border-[#E5DEC9] bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#198754] dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={[
                          'flex h-11 w-11 items-center justify-center rounded-[14px]',
                          track.badgeBg,
                        ].join(' ')}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      {typeof count === 'number' && count > 0 && (
                        <span className="rounded-full bg-[#FAF8F0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#123B2A] tabular-nums dark:bg-[#0C261B] dark:text-[#FEF0D1]">
                          {count} active
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 font-display text-base font-extrabold text-[#123B2A] dark:text-white">
                      {track.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/80">
                      {track.subtitle}
                    </p>

                    <ul className="mt-3 space-y-1 text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]">
                      {track.highlights.map((item) => (
                        <li key={item} className="flex items-center gap-1.5">
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0 text-[#198754]"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-[#E5DEC9] pt-3.5 dark:border-[#75B9B3]/15">
                    <Link
                      to={`/recommendations?type=${encodeURIComponent(track.type)}`}
                      className="flex-1 rounded-[12px] bg-[#198754] px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-[#146C43]"
                    >
                      Browse Listings
                    </Link>
                    <Link
                      to={`/profile?type=${encodeURIComponent(track.type)}`}
                      className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] px-3 py-2 text-xs font-bold text-[#123B2A] transition-colors hover:bg-[#E8F5EE]"
                    >
                      Check Fit
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section B: 10 Citizen Welfare Scheme Categories */}
        <section aria-labelledby="welfare-domains-heading">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center rounded-full bg-[#FDEAE7] px-3 py-1 text-xs font-bold text-[#123B2A]">
                B. Citizen Welfare Yojanas
              </span>
              <h2
                id="welfare-domains-heading"
                className="mt-2 font-display text-2xl font-extrabold text-[#123B2A] dark:text-white"
              >
                10 Government Scheme Categories
              </h2>
            </div>
            <p className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]">
              Showing {filteredWelfareCategories.length} of{' '}
              {WELFARE_SCHEME_CATEGORIES.length} welfare categories
            </p>
          </div>

          {filteredWelfareCategories.length === 0 ? (
            <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-8 text-center dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
              <p className="text-sm font-bold text-[#123B2A] dark:text-white">
                No category matches &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-3 cursor-pointer rounded-[12px] bg-[#198754] px-4 py-2 text-xs font-bold text-white"
              >
                Clear Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredWelfareCategories.map((category) => {
                const count = countsByCategory[category.title];
                return (
                  <Link
                    key={category.title}
                    to={`/category/${getWelfareCategorySlug(category.title)}`}
                    className={[
                      'group flex flex-col justify-between rounded-[22px] border bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#198754] hover:shadow-md dark:bg-[#123B2A]',
                      category.borderTint,
                    ].join(' ')}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={[
                            'flex h-12 w-12 items-center justify-center rounded-[16px] text-[#123B2A]',
                            category.pastelBg,
                          ].join(' ')}
                        >
                          {renderWelfareCategoryIcon(category.icon, 'h-6 w-6')}
                        </span>
                        {typeof count === 'number' && count > 0 && (
                          <span className="rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-extrabold text-[#123B2A] tabular-nums">
                            {count} schemes
                          </span>
                        )}
                      </div>

                      <h3 className="mt-4 font-display text-lg font-extrabold text-[#123B2A] dark:text-white">
                        {category.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#355E4B] sm:text-sm dark:text-[#FAF8F0]/85">
                        {category.description}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {category.examples.map((ex) => (
                          <span
                            key={ex}
                            className="rounded-full border border-[#E5DEC9] bg-[#FAF8F0] px-2.5 py-0.5 text-[11px] font-bold text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                          >
                            {ex}
                          </span>
                        ))}
                      </div>
                    </div>

                    <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#198754] group-hover:text-[#146C43] dark:text-[#FEF0D1]">
                      <span>Explore {category.shortTitle} Schemes</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <PortalFooter />
    </div>
  );
}
