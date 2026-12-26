import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  GraduationCap,
  Landmark,
  Layers,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import OpportunityCard, {
  type OpportunityOption,
} from '../components/OpportunityCard';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import { usePortal } from '../context/PortalContext';
import type { OpportunityType } from '../types/portal';

export const OPPORTUNITY_OPTIONS: OpportunityOption[] = [
  {
    id: 'internships',
    title: 'Internships',
    description:
      'Explore internships based on your skills and qualifications.',
    icon: Briefcase,
  },
  {
    id: 'schemes',
    title: 'Government Schemes',
    description:
      'Discover government benefits you may be eligible for.',
    icon: Landmark,
  },
  {
    id: 'scholarships',
    title: 'Scholarships',
    description: 'Find financial support for your education.',
    icon: GraduationCap,
  },
  {
    id: 'apprenticeships',
    title: 'Apprenticeships',
    description:
      'Explore practical training and career opportunities.',
    icon: Wrench,
  },
  {
    id: 'all',
    title: 'All Opportunities',
    description: 'Discover all relevant opportunities in one place.',
    icon: Layers,
  },
];

export default function OpportunitySelection() {
  const { t } = useTranslation();
  const { opportunityType, setOpportunityType } = usePortal();
  const navigate = useNavigate();

  const localizedOptions: OpportunityOption[] = [
    {
      id: 'internships',
      title: t('tracks.internships.title'),
      description: t('tracks.internships.desc'),
      icon: Briefcase,
    },
    {
      id: 'schemes',
      title: t('tracks.schemes.title'),
      description: t('tracks.schemes.desc'),
      icon: Landmark,
    },
    {
      id: 'scholarships',
      title: t('tracks.scholarships.title'),
      description: t('tracks.scholarships.desc'),
      icon: GraduationCap,
    },
    {
      id: 'apprenticeships',
      title: t('tracks.apprenticeships.title'),
      description: t('tracks.apprenticeships.desc'),
      icon: Wrench,
    },
    {
      id: 'all',
      title: t('explore.allTitle'),
      description: t('explore.allDesc'),
      icon: Layers,
    },
  ];

  const selectedOption = localizedOptions.find(
    (item) => item.id === opportunityType,
  );

  const handleSelect = (id: OpportunityType) => {
    setOpportunityType(id);
  };

  const handleContinue = () => {
    if (!selectedOption) return;
    navigate(`/profile?type=${encodeURIComponent(selectedOption.id)}`, {
      state: {
        opportunityType: selectedOption.id,
        opportunityTitle: selectedOption.title,
        opportunityDescription: selectedOption.description,
      },
    });
  };

  return (
    <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
      <PortalHeader currentStep={1} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="max-w-2xl"
        >
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#123B2A] transition-colors hover:text-[#198754] dark:text-[#75B9B3]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('nav.home')}</span>
            </Link>
            <span
              aria-hidden="true"
              className="text-[#355E4B]/50 dark:text-[#75B9B3]/50"
            >
              /
            </span>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#198754] tabular-nums dark:text-[#E8F5EE]">
              {t('explore.breadcrumb')}
            </p>
          </div>

          <h1 className="headline-balance font-display mt-3 text-3xl font-extrabold tracking-tight text-[#123B2A] sm:text-4xl dark:text-white">
            {t('explore.heading')}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#355E4B] sm:text-lg dark:text-[#FAF8F0]/85">
            {t('explore.subtitle')}
          </p>
        </motion.div>

        <section
          aria-label="Opportunity categories"
          className="mt-8 sm:mt-10"
        >
          <div
            role="radiogroup"
            aria-label="Opportunity type selection"
            className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-6"
          >
            {localizedOptions.map((option, index) => {
              const gridSpanClass =
                index < 3
                  ? 'lg:col-span-2'
                  : index === 3
                    ? 'lg:col-span-3'
                    : 'md:col-span-2 lg:col-span-3';

              return (
                <OpportunityCard
                  key={option.id}
                  option={option}
                  isSelected={opportunityType === option.id}
                  onSelect={handleSelect}
                  className={gridSpanClass}
                />
              );
            })}
          </div>
        </section>

        <div className="mt-8 flex flex-col items-stretch justify-between gap-4 border-t border-[#E5DEC9] pt-6 sm:flex-row sm:items-center dark:border-[#75B9B3]/20">
          <p
            className="text-sm text-[#355E4B] dark:text-[#FAF8F0]/85"
            aria-live="polite"
          >
            {selectedOption ? (
              <>
                {t('explore.selectedTrack')}{' '}
                <span className="font-bold text-[#123B2A] dark:text-[#F5A623]">
                  {selectedOption.title}
                </span>
              </>
            ) : (
              t('explore.selectHint')
            )}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/categories"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[14px] border border-[#E5DEC9] bg-white px-4 py-2.5 text-sm font-bold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FFF9EC] whitespace-nowrap"
            >
              <span>Browse 10 Welfare Categories</span>
            </Link>

            <button
              type="button"
              disabled={!selectedOption}
              onClick={handleContinue}
              className={[
                'inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[14px] px-6 py-2.5 text-sm font-bold whitespace-nowrap shrink-0',
                'transition-[background-color,box-shadow,transform] duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754] focus-visible:ring-offset-2',
                selectedOption
                  ? 'cursor-pointer bg-[#198754] text-white shadow-sm hover:bg-[#146C43] active:translate-y-px'
                  : 'cursor-not-allowed bg-[#E5DEC9] text-[#355E4B]/60 dark:bg-[#0C261B] dark:text-[#75B9B3]/40',
              ].join(' ')}
            >
              <span>{t('explore.continueCta')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </main>

      <PortalFooter />
    </div>
  );
}
