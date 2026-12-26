import {
  Accessibility,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  HeartPulse,
  Home,
  Rocket,
  ShieldCheck,
  Sprout,
  Trees,
  Umbrella,
  Users,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePortal } from '../../context/PortalContext';
import type { TrackKey } from '../../data/recommendedPortals';
import { fetchPortalHealth } from '../../services/opportunityService';
import {
  WELFARE_SCHEME_CATEGORIES,
  getWelfareCategorySlug,
  type WelfareCategoryIconKey,
} from '../../types/portal';
import {
  FaintIndiaMapWatermark,
  TricolourDivider,
} from './CivicVisualMotifs';
import RecommendedWebsitesPanel from './RecommendedWebsitesPanel';
import RotatingCube3D from './RotatingCube3D';

const ICON_BY_KEY: Record<WelfareCategoryIconKey, typeof Sprout> = {
  Sprout,
  HeartPulse,
  Users,
  ShieldCheck,
  Briefcase,
  Home,
  Rocket,
  Trees,
  Accessibility,
  Umbrella,
};

export function renderWelfareCategoryIcon(
  iconKey: WelfareCategoryIconKey,
  className = 'h-5 w-5',
  strokeWidth = 2.1,
) {
  const Icon = ICON_BY_KEY[iconKey] ?? Sprout;
  return (
    <Icon
      className={className}
      strokeWidth={strokeWidth}
      aria-hidden="true"
    />
  );
}

interface EducationCareerTrackCard {
  id: TrackKey;
  title: string;
  to: string;
  highlights: readonly [string, string, string];
  icon: typeof Award;
  iconBg: string;
}

const EDUCATION_CAREER_TRACKS: readonly EducationCareerTrackCard[] = [
  {
    id: 'scholarships',
    title: 'Scholarships',
    to: '/recommendations?type=scholarships',
    highlights: [
      'Central and State Scholarships',
      'Merit-based and Need-based',
      'Pre-Matric and Post-Matric',
    ],
    icon: Award,
    iconBg: 'bg-[#E8F5EE]',
  },
  {
    id: 'internships',
    title: 'Internships',
    to: '/recommendations?type=internships',
    highlights: [
      'PM Internship Scheme',
      'Government and Ministry Internships',
      'Research and Industry Internships',
    ],
    icon: Briefcase,
    iconBg: 'bg-[#FEF0D1]',
  },
  {
    id: 'apprenticeships',
    title: 'Apprenticeships',
    to: '/recommendations?type=apprenticeships',
    highlights: [
      'NAPS',
      'NATS',
      'Graduate, Diploma and ITI Opportunities',
    ],
    icon: Wrench,
    iconBg: 'bg-[#E6F4F2]',
  },
] as const;

export default function WelfareCategoriesSection() {
  const { setOpportunityType } = usePortal();
  const [countsByCategory, setCountsByCategory] = useState<
    Record<string, number>
  >({});
  const [selectedPortalTrack, setSelectedPortalTrack] =
    useState<TrackKey | null>(null);
  const portalDrawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchPortalHealth(controller.signal)
      .then((health) => {
        if (health.bySchemeCategory) {
          setCountsByCategory(health.bySchemeCategory);
        }
      })
      .catch(() => {
        // Silent fallback when health stats unavailable
      });
    return () => controller.abort();
  }, []);

  const handleOpenPortals = (track: TrackKey) => {
    const nextTrack = selectedPortalTrack === track ? null : track;
    setSelectedPortalTrack(nextTrack);
    if (nextTrack) {
      setOpportunityType(nextTrack);
      requestAnimationFrame(() => {
        portalDrawerRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      });
    }
  };

  return (
    <>
      {/* SECTION 3A: UNIFIED CITIZEN WELFARE CATEGORIES (5 x 2 on Desktop) */}
      <section
        aria-labelledby="welfare-categories-heading"
        className="border-t border-[#E5DEC9] bg-[#FAF8F0] py-14 sm:py-16 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/65"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <h2
                id="welfare-categories-heading"
                className="font-display text-3xl font-bold tracking-tight text-[#123B2A] sm:text-4xl dark:text-white"
              >
                What are you looking for?
              </h2>
              <p className="mt-2 text-sm text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
                Find government benefits and opportunities designed around your
                needs.
              </p>
            </div>

            <Link
              to="/categories"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-[14px] border border-[#E5DEC9] bg-white px-4 py-2 text-xs font-semibold text-[#123B2A] shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#FAF8F0]"
            >
              <span>View All Categories</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {WELFARE_SCHEME_CATEGORIES.map((category, index) => {
              const count = countsByCategory[category.title];
              return (
                <motion.div
                  key={category.title}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-30px' }}
                  transition={{
                    duration: 0.24,
                    delay: Math.min(index * 0.03, 0.2),
                  }}
                  className="h-full"
                >
                  <Link
                    to={`/category/${getWelfareCategorySlug(category.title)}`}
                    className="group flex h-full flex-col justify-between rounded-[20px] border border-[#E5DEC9] bg-white p-5 text-center shadow-[0_8px_22px_-16px_rgba(18,59,42,0.16)] transition-all duration-200 hover:-translate-y-1 hover:border-[#075B43] hover:shadow-[0_18px_32px_-16px_rgba(7,91,67,0.22)] dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
                  >
                    <div>
                      <div className="flex justify-center pt-1">
                        {renderWelfareCategoryIcon(
                          category.icon,
                          'h-10 w-10 text-[#075B43] transition-transform duration-200 group-hover:scale-110 dark:text-[#75B9B3]',
                          2.2,
                        )}
                      </div>

                      <h3 className="mt-4 font-display text-base font-bold leading-snug text-[#123B2A] dark:text-white">
                        {category.title}
                      </h3>

                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/80">
                        {category.description}
                      </p>

                      <p className="mt-2.5 line-clamp-1 text-[11px] font-medium text-[#123B2A]/80 dark:text-[#75B9B3]">
                        {category.examples.join(' · ')}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E5DEC9]/75 pt-3 dark:border-[#75B9B3]/20">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#075B43] group-hover:text-[#123B2A] dark:text-[#75B9B3]">
                        <span>Explore Schemes</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                      {typeof count === 'number' && count > 0 && (
                        <span className="text-[11px] font-semibold text-[#355E4B] tabular-nums dark:text-[#75B9B3]">
                          {count}
                        </span>
                      )}
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3B: EDUCATION & CAREER OPPORTUNITIES (3 Independent Horizontal Cards) */}
      <section
        aria-labelledby="education-career-heading"
        className="relative overflow-hidden border-t border-[#E5DEC9] bg-[#FFF9EC] py-14 sm:py-16 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]"
      >
        <FaintIndiaMapWatermark className="pointer-events-none absolute -left-10 bottom-0 h-72 w-72 text-[#123B2A]/[0.035] dark:text-[#75B9B3]/[0.05]" />
        <TricolourDivider className="mb-10" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-2xl">
              <h2
                id="education-career-heading"
                className="font-display text-2xl font-bold tracking-tight text-[#123B2A] sm:text-3xl dark:text-white"
              >
                Education &amp; Career Opportunities
              </h2>
              <p className="mt-2 text-sm text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
                Independent scholarship, internship, and apprenticeship tracks
                with dedicated official portals, listings, and eligibility
                filters.
              </p>
            </div>

            <RotatingCube3D />
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {EDUCATION_CAREER_TRACKS.map((track) => {
              const Icon = track.icon;
              const isPortalsOpen = selectedPortalTrack === track.id;
              return (
                <article
                  key={track.id}
                  className="group flex h-full flex-col justify-between rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-[0_12px_28px_-16px_rgba(18,59,42,0.14)] transition-all duration-200 hover:-translate-y-1 hover:border-[#198754] hover:shadow-[0_20px_38px_-16px_rgba(25,135,84,0.22)] dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] ${track.iconBg} text-[#123B2A] transition-transform duration-200 group-hover:scale-105`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>

                      <span className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                        Independent Track
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-xl font-bold text-[#123B2A] dark:text-white">
                      {track.title}
                    </h3>

                    <ul className="mt-3.5 space-y-2">
                      {track.highlights.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-xs font-medium leading-relaxed text-[#355E4B] sm:text-sm dark:text-[#FAF8F0]/85"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#198754] dark:text-[#75B9B3]"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E5DEC9]/80 pt-4 dark:border-[#75B9B3]/20">
                    <Link
                      to={track.to}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[12px] bg-[#198754] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#146C43]"
                    >
                      <span>Explore {track.title}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleOpenPortals(track.id)}
                      aria-expanded={isPortalsOpen}
                      className={[
                        'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border px-3.5 py-2 text-xs font-semibold transition-colors',
                        isPortalsOpen
                          ? 'border-[#198754] bg-[#E8F5EE] text-[#123B2A]'
                          : 'border-[#E5DEC9] bg-[#FAF8F0] text-[#123B2A] hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white',
                      ].join(' ')}
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Official Portals</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div ref={portalDrawerRef}>
            <AnimatePresence mode="wait">
              {selectedPortalTrack && (
                <RecommendedWebsitesPanel
                  selectedTrack={selectedPortalTrack}
                  onSelectTrack={(next) => {
                    setSelectedPortalTrack(next);
                    setOpportunityType(next);
                  }}
                  onClose={() => setSelectedPortalTrack(null)}
                />
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>
    </>
  );
}
