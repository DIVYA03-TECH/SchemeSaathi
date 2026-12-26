import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  GraduationCap,
  SearchCheck,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { HighestQualification, OpportunityType } from '../../types/portal';

export type OnboardingRole = 'student' | 'graduate' | 'job_seeker';

interface TwoTapOnboardingProps {
  userName?: string;
  onComplete: (result: {
    role: OnboardingRole;
    opportunityType: OpportunityType;
    suggestedQualification: HighestQualification;
  }) => void;
  onSkip: () => void;
}

const ROLE_CARDS: Array<{
  id: OnboardingRole;
  titleKey: string;
  descKey: string;
  suggestedQualification: HighestQualification;
  icon: typeof GraduationCap;
  iconBg: string;
  iconText: string;
}> = [
  {
    id: 'student',
    titleKey: 'onboarding.roles.student',
    descKey: 'onboarding.roles.studentDesc',
    suggestedQualification: 'Undergraduate (Pursuing)',
    icon: GraduationCap,
    iconBg: 'bg-[#198754]',
    iconText: 'text-white',
  },
  {
    id: 'graduate',
    titleKey: 'onboarding.roles.graduate',
    descKey: 'onboarding.roles.graduateDesc',
    suggestedQualification: 'Undergraduate (Completed)',
    icon: UserCheck,
    iconBg: 'bg-[#F3A69A]',
    iconText: 'text-[#123B2A]',
  },
  {
    id: 'job_seeker',
    titleKey: 'onboarding.roles.jobSeeker',
    descKey: 'onboarding.roles.jobSeekerDesc',
    suggestedQualification: 'ITI / Vocational Certificate',
    icon: SearchCheck,
    iconBg: 'bg-[#FEF0D1]',
    iconText: 'text-[#123B2A]',
  },
];

const TRACK_CHOICES: Array<{
  id: Exclude<OpportunityType, 'all'>;
  titleKey: string;
  descKey: string;
  icon: typeof Building2;
  accentBg: string;
}> = [
  {
    id: 'schemes',
    titleKey: 'tracks.schemes.title',
    descKey: 'tracks.schemes.desc',
    icon: Building2,
    accentBg: 'bg-[#FDEAE7] text-[#123B2A]',
  },
  {
    id: 'scholarships',
    titleKey: 'tracks.scholarships.title',
    descKey: 'tracks.scholarships.desc',
    icon: Award,
    accentBg: 'bg-[#E8F5EE] text-[#123B2A]',
  },
  {
    id: 'internships',
    titleKey: 'tracks.internships.title',
    descKey: 'tracks.internships.desc',
    icon: Briefcase,
    accentBg: 'bg-[#FEF0D1] text-[#123B2A]',
  },
  {
    id: 'apprenticeships',
    titleKey: 'tracks.apprenticeships.title',
    descKey: 'tracks.apprenticeships.desc',
    icon: Wrench,
    accentBg: 'bg-[#FAF8F0] text-[#123B2A] border border-[#E5DEC9]',
  },
];

function TiltRoleCard({
  title,
  description,
  icon: Icon,
  iconBg,
  iconText,
  onClick,
}: {
  title: string;
  description: string;
  icon: typeof GraduationCap;
  iconBg: string;
  iconText: string;
  onClick: () => void;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false });

  const handleMouseMove = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -relY * 12,
      ry: relX * 14,
      hovered: true,
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0, hovered: false })}
      style={{
        transform: tilt.hovered
          ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-6px)`
          : 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)',
      }}
      className="ss-tilt-card group flex h-full min-h-[220px] flex-col justify-between rounded-[22px] border border-[#E5DEC9] bg-white p-7 text-left shadow-[0_14px_30px_-14px_rgba(18,59,42,0.16)] transition-all duration-200 hover:border-[#198754] hover:shadow-[0_24px_42px_-16px_rgba(18,59,42,0.28)] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] cursor-pointer"
    >
      <div>
        <span
          className={[
            'inline-flex h-12 w-12 items-center justify-center rounded-[16px] shadow-xs transition-transform duration-200 group-hover:scale-105',
            iconBg,
            iconText,
          ].join(' ')}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-5 font-display text-xl font-extrabold text-[#123B2A] dark:text-white">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
          {description}
        </p>
      </div>

      <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[#198754] group-hover:text-[#146C43] dark:text-[#F5A623]">
        <span>Continue</span>
        <ArrowRight
          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
          aria-hidden="true"
        />
      </div>
    </button>
  );
}

export default function TwoTapOnboarding({
  userName,
  onComplete,
  onSkip,
}: TwoTapOnboardingProps) {
  const { t } = useTranslation();
  const [selectedRole, setSelectedRole] = useState<OnboardingRole | null>(null);

  const chosenRoleObj = ROLE_CARDS.find((r) => r.id === selectedRole);

  const handleTrackPick = (track: Exclude<OpportunityType, 'all'>) => {
    const role = chosenRoleObj ?? ROLE_CARDS[0];
    onComplete({
      role: role.id,
      opportunityType: track,
      suggestedQualification: role.suggestedQualification,
    });
  };

  return (
    <section
      aria-label={t('onboarding.title')}
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#198754] text-base font-extrabold text-white shadow-xs ring-2 ring-[#F5A623]/70"
            >
              S
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#123B2A] dark:text-white">
              {t('brand', 'SchemeSaathi')}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3.5 py-1 text-xs font-bold text-[#123B2A]">
            <Sparkles className="h-3.5 w-3.5 text-[#198754]" aria-hidden="true" />
            <span>
              {userName ? `${t('onboarding.title')} • ${userName}` : t('onboarding.title')}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="text-xs font-bold text-[#198754] underline decoration-[#F5A623] underline-offset-4 hover:text-[#123B2A] dark:text-[#FEF0D1] cursor-pointer"
        >
          {t('onboarding.skip')}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {!selectedRole ? (
          <motion.div
            key="onboarding-tap-1"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24 }}
          >
            <h1 className="headline-balance font-display text-3xl font-extrabold text-[#123B2A] sm:text-4xl dark:text-white">
              {t('onboarding.step1Title')}
            </h1>
            <p className="mt-2 text-sm text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
              {t('onboarding.step1Subtitle')}
            </p>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              {ROLE_CARDS.map((card) => (
                <TiltRoleCard
                  key={card.id}
                  title={t(card.titleKey)}
                  description={t(card.descKey)}
                  icon={card.icon}
                  iconBg={card.iconBg}
                  iconText={card.iconText}
                  onClick={() => setSelectedRole(card.id)}
                />
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="onboarding-tap-2"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24 }}
          >
            <button
              type="button"
              onClick={() => setSelectedRole(null)}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#123B2A] hover:text-[#198754] dark:text-[#F5A623] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('onboarding.changeRole')}</span>
            </button>

            <h1 className="headline-balance font-display text-3xl font-extrabold text-[#123B2A] sm:text-4xl dark:text-white">
              {t('onboarding.step2Title')}
            </h1>
            <p className="mt-2 text-sm text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
              {t('onboarding.step2Subtitle')}
            </p>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {TRACK_CHOICES.map((track) => {
                const Icon = track.icon;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => handleTrackPick(track.id)}
                    className="group flex items-start gap-4 rounded-[20px] border border-[#E5DEC9] bg-white p-5 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#198754] hover:shadow-md dark:border-[#75B9B3]/25 dark:bg-[#123B2A] cursor-pointer"
                  >
                    <span
                      className={[
                        'flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]',
                        track.accentBg,
                      ].join(' ')}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-lg font-bold text-[#123B2A] dark:text-white">
                        {t(track.titleKey)}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
                        {t(track.descKey)}
                      </p>
                    </div>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-[#198754] transition-transform group-hover:translate-x-1 dark:text-[#F5A623]"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
