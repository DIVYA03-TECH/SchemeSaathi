import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../../context/PortalContext';
import {
  getLocalizedPortal,
  portalToOpportunityRecord,
  RECOMMENDED_PORTALS,
  SUCCESS_STORY_TEMPLATES,
} from '../../data/recommendedPortals';
import {
  AshokaChakraWatermark,
  AshokaLionOrnament,
  FaintIndiaMapWatermark,
  TricolourDivider,
} from './CivicVisualMotifs';

export function SchemeOfTheWeekSection() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { featuredSchemeId } = usePortal();

  const featuredPortal = useMemo(() => {
    if (featuredSchemeId) {
      const matched = RECOMMENDED_PORTALS.find(
        (p) => p.id === featuredSchemeId,
      );
      if (matched) return matched;
    }
    return (
      RECOMMENDED_PORTALS.find((p) => p.featured) ?? RECOMMENDED_PORTALS[0]
    );
  }, [featuredSchemeId]);

  const localizedFeatured = getLocalizedPortal(featuredPortal, i18n.language);

  return (
    <section
      aria-labelledby="scheme-of-week-heading"
      className="py-12 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <article className="relative overflow-hidden rounded-[26px] border-2 border-[#198754]/25 bg-white p-6 shadow-[0_18px_40px_-18px_rgba(18,59,42,0.16)] sm:p-8 lg:p-10 dark:border-[#75B9B3]/35 dark:bg-[#123B2A]">
          <AshokaChakraWatermark className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 text-[#123B2A]/[0.04] dark:text-[#75B9B3]/[0.07]" />
          <FaintIndiaMapWatermark className="pointer-events-none absolute -bottom-8 left-1/3 h-64 w-64 text-[#198754]/[0.04] dark:text-[#75B9B3]/[0.05]" />
          <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF0D1] px-3 py-1 text-xs font-bold text-[#123B2A]">
                  <Sparkles
                    className="h-3.5 w-3.5 text-[#F5A623]"
                    aria-hidden="true"
                  />
                  <span>{t('featured.badge')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#198754] dark:text-[#75B9B3]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{featuredPortal.ownership}</span>
                </span>
                <span className="text-xs font-medium text-[#355E4B] dark:text-[#FAF8F0]/75">
                  · {featuredPortal.domain}
                </span>
              </div>

              <h2
                id="scheme-of-week-heading"
                className="mt-4 font-display text-2xl font-bold text-[#123B2A] sm:text-3xl dark:text-white"
              >
                {localizedFeatured.name}
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
                {localizedFeatured.description}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const record = portalToOpportunityRecord(featuredPortal);
                    navigate(`/opportunity/${encodeURIComponent(record.id)}`, {
                      state: { opportunity: record },
                    });
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#146C43]"
                >
                  <span>{t('featured.learnMore')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <a
                  href={featuredPortal.officialUrl || featuredPortal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] px-5 py-2.5 text-xs font-semibold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-[#E8F5EE]"
                >
                  <span>{t('tracks.visitSite')}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <dl className="grid grid-cols-1 gap-4 rounded-[20px] border border-[#E5DEC9] bg-[#FAF8F0] p-5 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/85">
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-[#355E4B] dark:text-[#75B9B3]">
                    {t('featured.whoFor')}
                  </dt>
                  <dd className="mt-1.5 text-sm font-semibold leading-snug text-[#123B2A] dark:text-white">
                    {localizedFeatured.whoItIsFor}
                  </dd>
                </div>

                <div className="border-t border-[#E5DEC9] pt-3.5 dark:border-[#75B9B3]/20">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-[#355E4B] dark:text-[#75B9B3]">
                    {t('featured.deadline')}
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-2 text-sm font-bold text-[#123B2A] dark:text-white">
                    <Calendar
                      className="h-4 w-4 text-[#198754] dark:text-[#75B9B3]"
                      aria-hidden="true"
                    />
                    <span>{featuredPortal.deadline || 'Open'}</span>
                  </dd>
                  <p className="mt-1.5 text-xs text-[#355E4B] tabular-nums dark:text-[#FAF8F0]/75">
                    {t('tracks.lastVerified')}:{' '}
                    {featuredPortal.lastVerified || '2026-12-01'}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-[#E5DEC9] pt-3 text-[11px] font-medium text-[#355E4B] dark:border-[#75B9B3]/20 dark:text-[#75B9B3]">
                  <span>Verified Public Interest Highlight</span>
                  <AshokaLionOrnament className="h-6 w-5 text-[#B3783A]/75 dark:text-[#F5A623]/80" />
                </div>
              </dl>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

export function SuccessStoriesSection() {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const totalStories = SUCCESS_STORY_TEMPLATES.length;

  useEffect(() => {
    if (isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalStories);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [isPaused, totalStories]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + totalStories) % totalStories);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % totalStories);
  };

  const currentStory = SUCCESS_STORY_TEMPLATES[activeIndex];

  return (
    <section
      aria-labelledby="success-stories-heading"
      className="border-t border-[#E5DEC9] bg-[#FAF8F0] py-14 sm:py-16 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/65"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const delta =
              (e.changedTouches[0]?.clientX ?? touchStartX.current) -
              touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(delta) > 40) {
              if (delta > 0) goPrev();
              else goNext();
            }
          }}
          className="rounded-[26px] border border-[#E5DEC9] bg-[#E8F5EE] p-6 shadow-xs sm:p-8 lg:p-10 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#123B2A] dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                <Users
                  className="h-3.5 w-3.5 text-[#198754] dark:text-[#75B9B3]"
                  aria-hidden="true"
                />
                <span>{t('featured.storiesBadge')}</span>
              </span>
              <h2
                id="success-stories-heading"
                className="mt-3 font-display text-2xl font-bold text-[#123B2A] sm:text-3xl dark:text-white"
              >
                {t('featured.storiesHeading')}
              </h2>
              <p className="mt-1 text-xs font-medium text-[#355E4B] sm:text-sm dark:text-[#FAF8F0]/80">
                {t('featured.storiesPlaceholderNote')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                aria-label={t('featured.prevStory')}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E5DEC9] bg-white text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label={t('featured.nextStory')}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E5DEC9] bg-white text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <TricolourDivider className="!px-0 mt-5" />

          <div className="mt-6">
            <AnimatePresence mode="wait">
              <motion.article
                key={currentStory.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 items-center gap-6 rounded-[20px] border border-[#E5DEC9] bg-white p-6 shadow-xs lg:grid-cols-12 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]"
              >
                <div className="flex items-center gap-4 lg:col-span-4">
                  <span
                    aria-hidden="true"
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#FEF0D1] font-display text-base font-extrabold text-[#123B2A] ring-2 ring-[#198754]/25"
                  >
                    {currentStory.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold text-[#123B2A] dark:text-white">
                      {currentStory.namePlaceholder}
                    </p>
                    <p className="text-xs font-semibold text-[#198754] dark:text-[#75B9B3]">
                      {currentStory.state}
                    </p>
                    <p className="mt-1.5 inline-block rounded-[10px] bg-[#FAF8F0] px-2.5 py-1 text-[11px] font-bold text-[#123B2A] dark:bg-[#123B2A] dark:text-[#E8F5EE]">
                      {t('featured.received')}: {currentStory.received}
                    </p>
                  </div>
                </div>

                <blockquote className="text-sm leading-relaxed text-[#355E4B] sm:text-base lg:col-span-8 dark:text-[#FAF8F0]/90">
                  “{currentStory.quote}”
                </blockquote>
              </motion.article>
            </AnimatePresence>
          </div>

          <div className="mt-5 flex items-center justify-center gap-2">
            {SUCCESS_STORY_TEMPLATES.map((story, idx) => (
              <button
                key={story.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Story ${idx + 1}`}
                aria-pressed={idx === activeIndex}
                className={[
                  'h-2.5 cursor-pointer rounded-full transition-all',
                  idx === activeIndex
                    ? 'w-7 bg-[#198754] dark:bg-[#75B9B3]'
                    : 'w-2.5 bg-[#123B2A]/25 hover:bg-[#198754]/60 dark:bg-[#75B9B3]/40',
                ].join(' ')}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function FeaturedAndStoriesSection() {
  return (
    <>
      <SchemeOfTheWeekSection />
      <SuccessStoriesSection />
    </>
  );
}
