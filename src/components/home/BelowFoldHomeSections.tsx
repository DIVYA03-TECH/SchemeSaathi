import { ArrowRight, ChevronRight, ExternalLink } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import saathiAvatarImg from '../../assets/images/saathi_assistant_avatar_1797491946154.jpg';
import {
  AshokaChakraWatermark,
  FaintIndiaMapWatermark,
  TricolourDivider,
} from './CivicVisualMotifs';
import {
  SchemeOfTheWeekSection,
  SuccessStoriesSection,
} from './FeaturedAndStoriesSection';
import IndiaMapSection from './IndiaMapSection';

function AnimatedCounter({
  target,
  suffix = '',
}: {
  target: number;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(ref, { once: true, margin: '-40px' });
  const [displayValue, setDisplayValue] = useState(target);
  const [hasAnimated, setHasAnimated] = useState(false);

  useEffect(() => {
    if (!isInView || hasAnimated) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplayValue(target);
      setHasAnimated(true);
      return;
    }

    setHasAnimated(true);
    const duration = 850;
    const start = performance.now();

    let rafId = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasAnimated, isInView, target]);

  return (
    <span ref={ref} className="tabular-nums">
      {displayValue}
      {suffix}
    </span>
  );
}

const TRUSTED_PORTALS = [
  { name: 'MyScheme', url: 'https://www.myscheme.gov.in/' },
  { name: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
  { name: 'Internshala', url: 'https://internshala.com/' },
  { name: 'PM Internship', url: 'https://pminternship.mca.gov.in/' },
  {
    name: 'Apprenticeship India',
    url: 'https://www.apprenticeshipindia.gov.in/',
  },
  { name: 'NATS', url: 'https://nats.education.gov.in/' },
  { name: 'Buddy4Study', url: 'https://www.buddy4study.com/' },
] as const;

export default function BelowFoldHomeSections() {
  const { t } = useTranslation();

  const STEPS = [
    {
      number: '1',
      title: t('howItWorks.step1Title'),
      description: t('howItWorks.step1Desc'),
    },
    {
      number: '2',
      title: t('howItWorks.step2Title'),
      description: t('howItWorks.step2Desc'),
    },
    {
      number: '3',
      title: t('howItWorks.step3Title'),
      description: t('howItWorks.step3Desc'),
    },
  ];

  const handleOpenAssistantChat = () => {
    window.dispatchEvent(new CustomEvent('schemesaathi:open-chat'));
  };

  return (
    <>
      {/* SECTION 6: SCHEME OF THE WEEK + COVERAGE STATS */}
      <SchemeOfTheWeekSection />

      <section
        aria-label="SchemeSaathi coverage statistics"
        className="border-y border-[#E5DEC9] bg-[#FAF8F0] py-12 text-[#123B2A] dark:border-[#75B9B3]/20 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-5 text-center sm:grid-cols-3">
            <div className="rounded-[20px] border border-[#F5A623]/40 bg-[#FEF0D1] px-6 py-6 shadow-2xs">
              <p className="font-display text-3xl font-extrabold text-[#123B2A] sm:text-4xl">
                <AnimatedCounter target={4} />
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#123B2A]">
                {t('stats.tracksLabel')}
              </p>
              <p className="mt-1 text-xs font-medium text-[#355E4B]">
                {t('stats.tracksSub')}
              </p>
            </div>

            <div className="rounded-[20px] border border-[#198754]/30 bg-[#E8F5EE] px-6 py-6 shadow-2xs">
              <p className="font-display text-3xl font-extrabold text-[#123B2A] sm:text-4xl">
                <AnimatedCounter target={36} />
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#123B2A]">
                {t('stats.statesLabel')}
              </p>
              <p className="mt-1 text-xs font-medium text-[#355E4B]">
                {t('stats.statesSub')}
              </p>
            </div>

            <div className="rounded-[20px] border border-[#F3A69A]/50 bg-[#FDEAE7] px-6 py-6 shadow-2xs">
              <p className="font-display text-3xl font-extrabold text-[#123B2A] sm:text-4xl">
                <AnimatedCounter target={100} suffix="%" />
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#123B2A]">
                {t('stats.rulesLabel')}
              </p>
              <p className="mt-1 text-xs font-medium text-[#355E4B]">
                {t('stats.rulesSub')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: HOW IT WORKS (Clean Horizontal 3-Step Bar + AI Assistant Card) */}
      <section
        id="how-it-works"
        className="scroll-mt-20 border-b border-[#E5DEC9] bg-[#FFF6E5] py-10 sm:py-12 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <TricolourDivider className="!px-0 mb-6" />

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.35 }}
            className="flex flex-col items-stretch justify-between gap-6 rounded-[24px] border border-[#E5DEC9] bg-[#FFFDF8] p-5 shadow-[0_12px_28px_-18px_rgba(18,59,42,0.16)] lg:flex-row lg:items-center lg:gap-5 lg:p-6 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
          >
            {/* Left heading block */}
            <div className="shrink-0 lg:border-r lg:border-[#F5A623]/45 lg:pr-6">
              <h2 className="font-display text-2xl font-bold text-[#123B2A] sm:text-3xl dark:text-white">
                {t('howItWorks.heading')}
              </h2>
              <p className="mt-1 text-sm font-medium text-[#355E4B] dark:text-[#FAF8F0]/85">
                {t('howItWorks.subtitle')}
              </p>
            </div>

            {/* Center 3 numbered horizontal steps */}
            <ol className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3 lg:flex lg:items-center lg:justify-between lg:gap-3">
              {STEPS.map((step, index) => (
                <li
                  key={step.number}
                  className="flex items-start gap-3 lg:flex-1 lg:items-center"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#123B2A] font-display text-sm font-bold text-white shadow-2xs dark:bg-[#198754]">
                    {step.number}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold leading-snug text-[#123B2A] sm:text-[13px] dark:text-white">
                      {step.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#355E4B] lg:hidden dark:text-[#FAF8F0]/80">
                      {step.description}
                    </p>
                  </div>
                  {index < STEPS.length - 1 && (
                    <ChevronRight
                      className="hidden h-4 w-4 shrink-0 text-[#355E4B]/60 lg:block dark:text-[#75B9B3]/70"
                      aria-hidden="true"
                    />
                  )}
                </li>
              ))}
            </ol>

            {/* Right AI Scheme Assistant CTA card */}
            <button
              type="button"
              onClick={handleOpenAssistantChat}
              className="group flex shrink-0 cursor-pointer items-center justify-between gap-3.5 rounded-[18px] border border-[#C6E2D1] bg-[#E6F4EC] p-3 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#198754] hover:bg-[#DCF0E4] hover:shadow-md dark:border-[#75B9B3]/35 dark:bg-[#0C261B] dark:hover:border-[#75B9B3]"
            >
              <div className="flex items-center gap-3">
                <img
                  src={saathiAvatarImg}
                  alt="SchemeSaathi AI Assistant"
                  className="h-14 w-14 shrink-0 rounded-[14px] border border-[#C6E2D1] object-cover shadow-2xs"
                />
                <div>
                  <p className="font-display text-sm font-bold leading-tight text-[#123B2A] dark:text-white">
                    Chat with
                    <br />
                    SchemeSaathi
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-[#355E4B] dark:text-[#75B9B3]">
                    Your AI Scheme Assistant
                  </p>
                </div>
              </div>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[#123B2A] transition-transform duration-200 group-hover:translate-x-0.5 dark:text-[#75B9B3]"
                aria-hidden="true"
              />
            </button>
          </motion.div>
        </div>
      </section>

      {/* SECTION 8: STATE-WISE OPPORTUNITIES (Explore by State) */}
      <IndiaMapSection />

      {/* SECTION 9: SUCCESS STORIES / COMMUNITY IMPACT */}
      <SuccessStoriesSection />

      {/* TRUSTED PORTALS STRIP */}
      <section
        id="trusted-portals"
        className="scroll-mt-20 border-y border-[#E5DEC9] bg-[#E8F5EE] py-12 dark:border-[#75B9B3]/20 dark:bg-[#123B2A]"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#123B2A] sm:text-xl dark:text-white">
                {t('trustedPortals.heading')}
              </h2>
              <p className="mt-1 text-xs font-medium text-[#355E4B] dark:text-[#FAF8F0]">
                {t('trustedPortals.subtitle')}
              </p>
            </div>
            <Link
              to="/select"
              className="text-xs font-bold text-[#198754] underline underline-offset-4 transition-colors hover:text-[#123B2A] dark:text-[#75B9B3]"
            >
              {t('trustedPortals.viewAllLink')}
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {TRUSTED_PORTALS.map((portal) => (
              <a
                key={portal.name}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#E5DEC9] bg-white px-4 py-2 text-xs font-bold text-[#123B2A] shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-[#198754] hover:bg-[#198754] hover:text-white dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-[#FAF8F0] dark:hover:border-[#198754] dark:hover:bg-[#198754] dark:hover:text-white"
              >
                <span>{portal.name}</span>
                <ExternalLink
                  className="h-3.5 w-3.5 opacity-80"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL ELIGIBILITY CTA BAND */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[28px] border border-[#E5DEC9] bg-gradient-to-br from-[#FAF8F0] via-[#E8F5EE] to-[#FEF0D1] px-6 py-12 text-center text-[#123B2A] shadow-[0_18px_40px_-20px_rgba(18,59,42,0.18)] sm:px-12 dark:border-[#75B9B3]/30 dark:bg-none dark:bg-[#123B2A] dark:text-white">
            <AshokaChakraWatermark className="pointer-events-none absolute -left-16 -top-16 h-60 w-60 text-[#123B2A]/[0.045] dark:text-[#75B9B3]/[0.08]" />
            <FaintIndiaMapWatermark className="pointer-events-none absolute -bottom-10 right-6 h-64 w-64 text-[#198754]/[0.05] dark:text-[#75B9B3]/[0.07]" />
            <div className="relative">
              <h2 className="headline-balance font-display text-3xl font-extrabold text-[#123B2A] sm:text-4xl dark:text-white">
                {t('cta.heading')}
              </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
              {t('cta.subtitle')}
            </p>
            <div className="mt-7 flex justify-center">
              <Link
                to="/profile"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-[14px] bg-[#198754] px-7 py-3 text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#146C43]"
              >
                <span>{t('cta.button')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <p className="mt-4 text-xs font-semibold text-[#355E4B] dark:text-[#FAF8F0]/80">
              {t('cta.note')}
            </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
