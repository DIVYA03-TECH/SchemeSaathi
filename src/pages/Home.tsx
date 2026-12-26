import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  Home as HomeIcon,
  Landmark,
  Search,
  ShieldCheck,
  Sprout,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import VoiceSearchButton from '../components/common/VoiceSearchButton';
import {
  AshokaLionOrnament,
  EligibilityChecklistIllustration,
  FaintIndiaMapWatermark,
  HeroRashtrapatiBackdrop,
  SectorCivicIllustrationsBand,
  TricolourDivider,
} from '../components/home/CivicVisualMotifs';
import WelfareCategoriesSection from '../components/home/WelfareCategoriesSection';
import { Skeleton } from '../components/ui/skeleton';
import {
  fetchPublicOpportunities,
  type PublicOpportunityRecord,
} from '../services/opportunityService';

const BelowFoldHomeSections = lazy(
  () => import('../components/home/BelowFoldHomeSections'),
);

const FLAGSHIP_SCHEME_MATCHERS = [
  'pm-kisan',
  'ayushman bharat',
  'awas yojana',
  'mudra',
];

function selectFlagshipSchemes(
  items: PublicOpportunityRecord[],
): PublicOpportunityRecord[] {
  const picked: PublicOpportunityRecord[] = [];
  const usedIds = new Set<string>();

  for (const keyword of FLAGSHIP_SCHEME_MATCHERS) {
    const match = items.find(
      (item) =>
        !usedIds.has(item.id) &&
        item.title.toLowerCase().includes(keyword),
    );
    if (match) {
      picked.push(match);
      usedIds.add(match.id);
    }
  }

  for (const item of items) {
    if (picked.length >= 4) break;
    if (!usedIds.has(item.id)) {
      picked.push(item);
      usedIds.add(item.id);
    }
  }

  return picked.slice(0, 4);
}

export default function Home() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const [heroSearchQuery, setHeroSearchQuery] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [popularSchemes, setPopularSchemes] = useState<
    PublicOpportunityRecord[]
  >([]);
  const [loadingPopularSchemes, setLoadingPopularSchemes] = useState(true);

  // Smooth scroll to hash anchors (#how-it-works, #trusted-portals, #explore-by-state)
  useEffect(() => {
    const hashId = location.hash.replace(/^#/, '').trim();
    if (!hashId) return;

    let attempts = 0;
    const maxAttempts = 15;
    let timerId = 0;

    const tryScroll = () => {
      const target = document.getElementById(hashId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      attempts += 1;
      if (attempts < maxAttempts) {
        timerId = window.setTimeout(tryScroll, 100);
      }
    };

    tryScroll();
    return () => window.clearTimeout(timerId);
  }, [location.hash]);

  // Load 4 flagship Popular Government Schemes from live database
  useEffect(() => {
    const controller = new AbortController();
    setLoadingPopularSchemes(true);
    fetchPublicOpportunities({
      opportunityType: 'schemes',
      limit: 40,
      signal: controller.signal,
    })
      .then((res) => {
        setPopularSchemes(selectFlagshipSchemes(res.items));
      })
      .catch(() => {
        setPopularSchemes([]);
      })
      .finally(() => {
        setLoadingPopularSchemes(false);
      });

    return () => controller.abort();
  }, []);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = heroSearchQuery.trim();
    if (q) {
      navigate(`/recommendations?type=all&q=${encodeURIComponent(q)}`);
    } else {
      navigate('/recommendations?type=all');
    }
  };

  return (
    <div className="portal-backdrop flex min-h-screen flex-col">
      {/* SECTION 1: NAVBAR */}
      <PortalHeader />

      <main className="flex-1">
        {/* SECTION 2: HERO SECTION (Balanced Two-Column Layout, Cream-to-Light-Green Gradient + Rounded White Hero Card) */}
        <section className="relative overflow-hidden border-b border-[#E5DEC9] bg-gradient-to-br from-[#FFF9EC] via-[#F7F8EF] to-[#E6F4EC] py-10 text-[#123B2A] sm:py-14 lg:py-16 dark:border-[#75B9B3]/20 dark:bg-gradient-to-br dark:from-[#0C261B] dark:via-[#0F2F21] dark:to-[#123B2A] dark:text-[#FAF8F0]">
          <HeroRashtrapatiBackdrop />

          <div className="relative mx-auto flex max-w-7xl flex-col gap-9 px-4 sm:px-6 lg:flex-row lg:items-center lg:gap-10 lg:px-8">
            {/* Left Column: Tagline, Two-Line Heading, Description, Search, CTAs & Trust Row */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="w-full lg:w-[47%] lg:shrink-0"
            >
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.05 }}
              >
                <span className="inline-flex items-center gap-2 rounded-full border border-[#198754]/25 bg-gradient-to-r from-[#FF9933]/18 via-white to-[#138808]/18 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#123B2A] shadow-2xs dark:border-[#75B9B3]/35 dark:from-[#FF9933]/25 dark:via-[#123B2A] dark:to-[#138808]/25 dark:text-[#FAF8F0]">
                  <span
                    aria-hidden="true"
                    className="flex h-3 w-3 overflow-hidden rounded-full ring-1 ring-[#123B2A]/20"
                  >
                    <span className="flex-1 bg-[#FF9933]" />
                    <span className="flex-1 bg-white" />
                    <span className="flex-1 bg-[#138808]" />
                  </span>
                  <span>{t('hero.badge')}</span>
                </span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.12 }}
                className="mt-4 font-display text-[2.2rem] font-bold tracking-tight text-[#123B2A] sm:text-5xl lg:text-[2.6rem] xl:text-[2.95rem] leading-[1.1] dark:text-white"
              >
                <span className="block sm:whitespace-nowrap">
                  {t('hero.headlinePart1')}
                </span>
                <span className="block text-[#123B2A] dark:text-[#75B9B3]">
                  {t('hero.headlinePart2')}
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.2 }}
                className="mt-4 max-w-xl text-base leading-relaxed text-[#2C5240] sm:text-[1.0625rem] dark:text-[#FAF8F0]/90"
              >
                {t('hero.subtext')}
              </motion.p>

              {/* Hero Search Form */}
              <motion.form
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.24 }}
                onSubmit={handleHeroSearch}
                className="mt-6 flex flex-col gap-2 rounded-[18px] border border-[#E5DEC9] bg-white p-1.5 shadow-[0_14px_32px_-16px_rgba(18,59,42,0.18)] sm:flex-row sm:items-center dark:border-[#75B9B3]/30 dark:bg-[#123B2A]"
              >
                <div className="relative flex flex-1 items-center">
                  <Search
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#355E4B] dark:text-[#75B9B3]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={heroSearchQuery}
                    onChange={(e) => setHeroSearchQuery(e.target.value)}
                    placeholder={t('hero.searchPlaceholder')}
                    aria-label={t('hero.searchPlaceholder')}
                    className="h-11 w-full rounded-[14px] bg-transparent pr-2 pl-10 text-sm font-medium text-[#123B2A] placeholder:text-[#355E4B]/70 focus:outline-none dark:text-white dark:placeholder:text-[#FAF8F0]/60"
                  />
                </div>
                <div className="flex items-center justify-end gap-1.5">
                  <VoiceSearchButton
                    size="sm"
                    onTranscript={(text) => {
                      setHeroSearchQuery(text);
                      navigate(
                        `/recommendations?type=all&q=${encodeURIComponent(text)}`,
                      );
                    }}
                  />
                  <button
                    type="submit"
                    className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[14px] bg-[#123B2A] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#198754]"
                  >
                    <span>{t('hero.searchButton')}</span>
                  </button>
                </div>
              </motion.form>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.28 }}
                className="mt-5 flex flex-wrap items-center gap-3"
              >
                <Link
                  to="/profile"
                  className="ss-cta-pulse inline-flex h-[46px] items-center gap-2 rounded-[14px] bg-[#198754] px-6 text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#146C43]"
                >
                  <span>{t('hero.ctaPrimary')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <Link
                  to="/categories"
                  className="inline-flex h-[46px] items-center gap-2 rounded-[14px] border border-[#123B2A]/20 bg-white px-5 text-sm font-semibold text-[#123B2A] shadow-2xs transition-all hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/35 dark:bg-[#123B2A] dark:text-[#FAF8F0]"
                >
                  <span>{t('hero.ctaSecondary')}</span>
                </Link>
              </motion.div>

              {/* Trust Indicators — Single Horizontal Row */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.45, delay: 0.36 }}
                className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] font-semibold text-[#355E4B] sm:flex-nowrap xl:text-xs dark:text-[#FAF8F0]/85"
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#198754]"
                    aria-hidden="true"
                  />
                  <span>Official Portal Links Only</span>
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#F5A623]"
                    aria-hidden="true"
                  />
                  <span>28 States &amp; 8 Union Territories</span>
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#198754]"
                    aria-hidden="true"
                  />
                  <span>Verified Dates &amp; Zero Ads</span>
                </span>
              </motion.div>
            </motion.div>

            {/* Right Column: Prominent Rounded White Card with Parliament & Citizens Illustration */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="w-full lg:w-[53%]"
            >
              <div className="relative overflow-hidden rounded-[26px] border border-[#E5DEC9] bg-white p-3 shadow-[0_24px_54px_-20px_rgba(18,59,42,0.20)] dark:border-[#75B9B3]/30 dark:bg-[#123B2A]">
                <div
                  aria-hidden="true"
                  className="mb-2.5 flex h-1.5 w-full overflow-hidden rounded-full"
                >
                  <span className="flex-1 bg-[#FF9933]" />
                  <span className="flex-1 bg-[#FAF8F0]" />
                  <span className="flex-1 bg-[#138808]" />
                </div>

                {!heroImgFailed ? (
                  <div className="flex min-h-[240px] flex-col justify-end overflow-hidden rounded-[18px] bg-gradient-to-b from-[#FAF7EC] via-[#EEF5F7] to-[#FFFFFF] pt-4 sm:min-h-[300px] lg:min-h-[330px] xl:min-h-[355px]">
                    <img
                      src="/assets/aistudio/1f39bb5f-4dde-44b8-9e26-62a6f424828b_4b80a89a.png"
                      alt="Parliament Bhavan with the Indian flag, flowing tricolour ribbons, young woman holding SchemeSaathi folder, farmer, schoolboy, and elderly woman"
                      onError={() => setHeroImgFailed(true)}
                      className="ss-hero-top-feather h-auto w-full object-contain object-bottom"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[16/10] w-full flex-col items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FAF8F0] via-[#E8F5EE] to-[#FEF0D1] p-6 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#198754] shadow-xs">
                        <Sprout className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#123B2A] shadow-xs">
                        <GraduationCap className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#F5A623] shadow-xs">
                        <Users className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#198754] shadow-xs">
                        <HeartHandshake
                          className="h-6 w-6"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                    <p className="mt-4 font-display text-base font-bold text-[#123B2A] dark:text-white">
                      Serving Every Indian Citizen
                    </p>
                    <p className="mt-1 text-xs text-[#355E4B] dark:text-[#FAF8F0]/80">
                      Farmers · Students · Healthcare · Women · Senior Citizens
                    </p>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[#FAF8F0] px-3.5 py-2 text-[11px] font-semibold text-[#123B2A] dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                  <div className="flex items-center gap-2">
                    <AshokaLionOrnament className="h-6 w-5 shrink-0 text-[#B3783A] dark:text-[#F5A623]" />
                    <span>myScheme · NSP · PM-KISAN · NATS</span>
                  </div>
                  <span className="text-[11px] font-bold text-[#198754] dark:text-[#75B9B3]">
                    Verified Official Portals
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SECTION 3: UNIFIED CATEGORY SECTION (10 Welfare Categories + 3 Education & Career Tracks) */}
        <WelfareCategoriesSection />

        {/* SECTION 4: SOFT MINT-GREEN SMART ELIGIBILITY BANNER */}
        <section
          aria-labelledby="smart-assistant-banner-heading"
          className="border-t border-[#E5DEC9] bg-[#FAF8F0] py-10 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/65"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-[26px] border border-[#C6E2D1] bg-gradient-to-r from-[#E6F4EC] via-[#EDF7F1] to-[#E2F1E8] px-6 py-7 text-[#123B2A] shadow-[0_16px_38px_-22px_rgba(18,59,42,0.28)] sm:px-9 sm:py-8 dark:border-[#75B9B3]/30 dark:from-[#123B2A] dark:via-[#154833] dark:to-[#123B2A] dark:text-white">
              <FaintIndiaMapWatermark className="pointer-events-none absolute -bottom-8 right-2 h-56 w-56 text-[#123B2A]/[0.06] dark:text-[#75B9B3]/[0.12]" />

              <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                  <div className="shrink-0 rounded-[20px] border border-[#C6E2D1] bg-white/85 p-2 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#0C261B]/80">
                    <EligibilityChecklistIllustration className="h-20 w-24 sm:h-24 sm:w-28" />
                  </div>

                  <div className="max-w-xl">
                    <span className="inline-flex items-center rounded-md bg-[#F58220] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-2xs">
                      Smart Assistant
                    </span>
                    <h2
                      id="smart-assistant-banner-heading"
                      className="mt-2.5 font-display text-2xl font-bold tracking-tight text-[#123B2A] sm:text-[1.75rem] dark:text-white"
                    >
                      Not sure which scheme suits you?
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/90">
                      Answer a few simple questions and let SchemeSaathi match
                      your profile to verified Central and State opportunities.
                    </p>
                  </div>
                </div>

                <Link
                  to="/profile"
                  className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#F97316] px-7 py-3 text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:brightness-105"
                >
                  <span>Check My Eligibility</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: POPULAR GOVERNMENT SCHEMES (4 Flagship Cards) */}
        <section
          aria-labelledby="popular-schemes-heading"
          className="relative overflow-hidden border-t border-[#E5DEC9] bg-[#FFF9EC] py-14 sm:py-16 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]"
        >
          <FaintIndiaMapWatermark className="pointer-events-none absolute -right-10 top-6 h-80 w-80 text-[#123B2A]/[0.04] dark:text-[#75B9B3]/[0.06]" />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <h2
                  id="popular-schemes-heading"
                  className="font-display text-3xl font-bold text-[#123B2A] sm:text-4xl dark:text-white"
                >
                  Popular Government Schemes
                </h2>
                <p className="mt-2 text-sm text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
                  Flagship Central &amp; State welfare schemes with verified
                  benefits, eligibility rules, and official application links.
                </p>
              </div>

              <Link
                to="/recommendations?type=schemes"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#146C43]"
              >
                <span>Explore All Government Schemes</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <TricolourDivider className="!px-0 mt-6" />

            <SectorCivicIllustrationsBand />

            {loadingPopularSchemes ? (
              <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-64 w-full rounded-[20px]" />
                ))}
              </div>
            ) : popularSchemes.length > 0 ? (
              <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {popularSchemes.map((scheme) => {
                  const titleLower = scheme.title.toLowerCase();
                  const SchemeIcon = titleLower.includes('ayushman')
                    ? HeartPulse
                    : titleLower.includes('awas')
                      ? HomeIcon
                      : titleLower.includes('mudra')
                        ? Landmark
                        : Sprout;
                  return (
                  <article
                    key={scheme.id}
                    className="group flex h-full flex-col justify-between rounded-[22px] border border-[#E5DEC9] bg-white p-5 shadow-[0_12px_28px_-16px_rgba(18,59,42,0.14)] transition-all duration-200 hover:-translate-y-1 hover:border-[#198754] hover:shadow-[0_20px_38px_-14px_rgba(18,59,42,0.2)] dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E8F5EE] text-[#198754] transition-transform duration-200 group-hover:scale-105 dark:bg-[#0C261B] dark:text-[#75B9B3]">
                          <SchemeIcon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="flex flex-col items-end gap-0.5 text-[11px] font-semibold">
                          <span className="inline-flex items-center gap-1 text-[#198754] dark:text-[#75B9B3]">
                            <ShieldCheck
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>
                              {scheme.isVerified ? 'Verified' : 'Official Source'}
                            </span>
                          </span>
                          <span className="max-w-[140px] truncate text-[#355E4B] dark:text-[#FAF8F0]/75">
                            {scheme.schemeCategory || scheme.state}
                          </span>
                        </div>
                      </div>

                      <h3 className="mt-3.5 line-clamp-2 font-display text-base font-bold leading-snug text-[#123B2A] dark:text-white">
                        <Link
                          to={`/opportunity/${scheme.id}`}
                          className="hover:text-[#198754] dark:hover:text-[#75B9B3]"
                        >
                          {scheme.title}
                        </Link>
                      </h3>

                      <p className="mt-1 line-clamp-1 text-[11px] font-medium text-[#355E4B] dark:text-[#75B9B3]">
                        {scheme.organization}
                      </p>

                      <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
                        {scheme.shortDescription}
                      </p>

                      {scheme.stipendOrBenefit && (
                        <div className="mt-3.5 rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] px-3 py-2.5 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#355E4B] dark:text-[#75B9B3]">
                            Key Benefit
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-[#123B2A] dark:text-white">
                            {scheme.stipendOrBenefit}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#E5DEC9]/80 pt-4 dark:border-[#75B9B3]/20">
                      <Link
                        to={`/opportunity/${scheme.id}`}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#198754] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#146C43]"
                      >
                        <span>Explore</span>
                        <ArrowRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </Link>

                      {scheme.officialApplicationUrl && (
                        <a
                          href={scheme.officialApplicationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] px-3 py-1.5 text-xs font-semibold text-[#123B2A] transition-colors hover:border-[#198754] hover:text-[#198754] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                        >
                          <span>Portal</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                  );
                })}
              </div>
            ) : null}
          </div>
        </section>

        {/* SECTIONS 6–9: SCHEME OF THE WEEK -> HOW IT WORKS -> STATE-WISE OPPORTUNITIES -> SUCCESS STORIES -> FOOTER CTA */}
        <Suspense
          fallback={
            <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
              <Skeleton className="h-44 w-full rounded-[24px]" />
              <Skeleton className="h-56 w-full rounded-[24px]" />
            </div>
          }
        >
          <BelowFoldHomeSections />
        </Suspense>
      </main>

      {/* SECTION 11: FOOTER (Global AI Scheme Assistant stays mounted in App.tsx) */}
      <PortalFooter />
    </div>
  );
}
