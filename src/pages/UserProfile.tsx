import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Loader2,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import CompletenessRing from '../components/form/CompletenessRing';
import CourseAutocompleteInput from '../components/form/CourseAutocompleteInput';
import FormField from '../components/form/FormField';
import MultiSelectChips from '../components/form/MultiSelectChips';
import SearchableSelect from '../components/form/SearchableSelect';
import SelectInput from '../components/form/SelectInput';
import SkillsInput from '../components/form/SkillsInput';
import TextInput from '../components/form/TextInput';
import TwoTapOnboarding from '../components/onboarding/TwoTapOnboarding';
import { usePortal } from '../context/PortalContext';
import {
  INDIA_STATES,
  INDIA_UNION_TERRITORIES,
  INITIAL_USER_PROFILE,
  INTEREST_OPTIONS,
  INTERNSHIP_MODES,
  OCCUPATION_OPTIONS,
  type AcademicYear,
  type AnnualIncomeRange,
  type DisabilityStatus,
  type ExperienceLevel,
  type FarmerStatusOption,
  type GenderOption,
  type HighestQualification,
  type InternshipMode,
  type OccupationOption,
  type OpportunityType,
  type ProfileErrors,
  type ProfileFieldKey,
  type SocialCategory,
  type UserProfileData,
} from '../types/portal';
import {
  FORM_CONFIG_BY_TYPE,
  validateProfileData,
} from '../utils/profileFormConfig';

interface LocationState {
  opportunityType?: OpportunityType;
}

const VALID_TYPES: OpportunityType[] = [
  'internships',
  'schemes',
  'scholarships',
  'apprenticeships',
  'all',
];

const LOCAL_DRAFT_KEY = 'schemesaathi_profile_draft_v1';

const STEP_INFO = [
  { step: 1 as const, label: 'Basic Information' },
  { step: 2 as const, label: 'Eligibility Information' },
  { step: 3 as const, label: 'Review' },
];

const STEP_1_FIELDS: ProfileFieldKey[] = [
  'age',
  'state',
  'district',
  'gender',
  'occupation',
  'farmerStatus',
  'highestQualification',
  'academicYear',
  'branchOrStream',
  'cgpaOrPercentage',
  'skills',
  'experience',
];

const SOCIAL_CATEGORIES: Exclude<SocialCategory, ''>[] = [
  'General',
  'OBC',
  'SC',
  'ST',
  'EWS',
];

const INCOME_RANGES: Exclude<AnnualIncomeRange, ''>[] = [
  'Below ₹1 Lakh',
  '₹1 Lakh – ₹2.5 Lakh',
  '₹2.5 Lakh – ₹5 Lakh',
  '₹5 Lakh – ₹8 Lakh',
  'Above ₹8 Lakh',
];

const DISABILITY_OPTIONS: Exclude<DisabilityStatus, ''>[] = [
  'None',
  'PwBD (40% or more)',
  'Other / Temporary',
];

const QUALIFICATION_OPTIONS: Exclude<HighestQualification, ''>[] = [
  '10th Pass (Secondary)',
  '12th Pass (Higher Secondary)',
  'ITI / Vocational Certificate',
  'Diploma',
  'Undergraduate (Pursuing)',
  'Undergraduate (Completed)',
  'Postgraduate (Pursuing)',
  'Postgraduate (Completed)',
  'Doctorate / PhD',
];

function detectScoreMode(rawValue: string): 'cgpa' | 'percentage' {
  const trimmed = rawValue.trim();
  if (!trimmed) return 'cgpa';
  if (trimmed.includes('%')) return 'percentage';
  const num = Number(trimmed);
  if (!Number.isNaN(num) && num > 10) return 'percentage';
  return 'cgpa';
}

function getNumericScoreDisplay(rawValue: string): string {
  return rawValue.trim().replace(/%$/, '');
}

export default function UserProfile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    opportunityType: contextType,
    setOpportunityType,
    profileData,
    setProfileData,
    updateProfileField,
    onboardingCompleted,
    completeOnboarding,
  } = usePortal();

  const state = (location.state as LocationState | null) ?? null;
  const queryType = searchParams.get('type') as OpportunityType | null;
  const candidateType = state?.opportunityType ?? queryType ?? contextType;
  const resolvedType: OpportunityType =
    candidateType && VALID_TYPES.includes(candidateType)
      ? candidateType
      : 'all';

  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [showAdditionalFields, setShowAdditionalFields] = useState(
    resolvedType === 'all' || resolvedType === 'internships' || resolvedType === 'apprenticeships',
  );
  const [scoreMode, setScoreMode] = useState<'cgpa' | 'percentage'>(() =>
    detectScoreMode(profileData.cgpaOrPercentage),
  );
  const [submitPhase, setSubmitPhase] = useState<'idle' | 'loading' | 'ready'>(
    'idle',
  );
  const [draftRestored, setDraftRestored] = useState(false);

  // Sync opportunityType from URL/state
  useEffect(() => {
    if (resolvedType !== contextType) {
      setOpportunityType(resolvedType);
    }
  }, [resolvedType, contextType, setOpportunityType]);

  // Restore local draft on initial mount if current profile is empty
  useEffect(() => {
    if (draftRestored) return;
    setDraftRestored(true);
    try {
      const savedRaw = localStorage.getItem(LOCAL_DRAFT_KEY);
      if (!savedRaw) return;
      const parsed = JSON.parse(savedRaw) as {
        profileData?: Partial<UserProfileData>;
        wizardStep?: 1 | 2 | 3;
      };
      const hasCurrentInput = Object.values(profileData).some((v) =>
        Array.isArray(v) ? v.length > 0 : String(v).trim().length > 0,
      );
      if (!hasCurrentInput && parsed.profileData) {
        const merged = { ...INITIAL_USER_PROFILE, ...parsed.profileData };
        setProfileData(merged);
        setScoreMode(detectScoreMode(merged.cgpaOrPercentage));
      }
    } catch {
      // Ignore storage errors
    }
  }, [draftRestored, profileData, setProfileData]);

  // Auto-save profile progress locally
  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_DRAFT_KEY,
        JSON.stringify({
          profileData,
          wizardStep,
          updatedAt: Date.now(),
        }),
      );
    } catch {
      // Ignore storage quota / private mode
    }
  }, [profileData, wizardStep]);

  const config = FORM_CONFIG_BY_TYPE[resolvedType];

  const isPrioritized = (field: ProfileFieldKey) =>
    config.prioritizedFields.includes(field);
  const isRequired = (field: ProfileFieldKey) =>
    config.requiredFields.includes(field);
  const shouldShowField = (field: ProfileFieldKey) =>
    isPrioritized(field) || showAdditionalFields;

  const clearFieldError = (field: ProfileFieldKey) => {
    if (!errors[field]) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleFieldChange = <K extends keyof UserProfileData>(
    field: K,
    value: UserProfileData[K],
  ) => {
    updateProfileField(field, value);
    clearFieldError(field);
  };

  const handleTrackChange = (nextType: OpportunityType) => {
    setOpportunityType(nextType);
    setSearchParams({ type: nextType }, { replace: true });
    setErrors({});
    if (
      nextType === 'all' ||
      nextType === 'internships' ||
      nextType === 'apprenticeships'
    ) {
      setShowAdditionalFields(true);
    }
  };

  const handleResetForm = () => {
    setProfileData(INITIAL_USER_PROFILE);
    setErrors({});
    setWizardStep(1);
    setScoreMode('cgpa');
    setSubmitPhase('idle');
    try {
      localStorage.removeItem(LOCAL_DRAFT_KEY);
    } catch {
      // Ignore
    }
    toast.success('Eligibility form cleared.');
  };

  // Profile completeness %
  const completenessPercent = useMemo(() => {
    const checks = [
      Boolean(profileData.age.trim()),
      Boolean(profileData.state),
      Boolean(profileData.district.trim()),
      Boolean(profileData.gender),
      Boolean(profileData.occupation),
      Boolean(profileData.farmerStatus),
      Boolean(profileData.highestQualification),
      Boolean(profileData.academicYear),
      Boolean(profileData.branchOrStream.trim()),
      Boolean(profileData.cgpaOrPercentage.trim()),
      profileData.skills.length > 0,
      Boolean(profileData.experience),
      Boolean(profileData.socialCategory),
      Boolean(profileData.annualFamilyIncome),
      Boolean(profileData.disabilityStatus),
      profileData.interests.length > 0,
      Boolean(profileData.preferredLocation.trim()),
      Boolean(profileData.preferredMode),
    ];
    const filled = checks.filter(Boolean).length;
    return Math.round((filled / checks.length) * 100);
  }, [profileData]);

  // CGPA > 10 smart prompt detection
  const rawScoreInput = getNumericScoreDisplay(profileData.cgpaOrPercentage);
  const parsedScoreNum = Number(rawScoreInput);
  const showCgpaSwitchPrompt =
    scoreMode === 'cgpa' &&
    rawScoreInput.length > 0 &&
    !Number.isNaN(parsedScoreNum) &&
    parsedScoreNum > 10 &&
    parsedScoreNum <= 100;

  const handleSwitchToPercentage = () => {
    setScoreMode('percentage');
    if (rawScoreInput) {
      handleFieldChange('cgpaOrPercentage', `${rawScoreInput}%`);
    }
  };

  const handleScoreModeToggle = (nextMode: 'cgpa' | 'percentage') => {
    setScoreMode(nextMode);
    const cleaned = getNumericScoreDisplay(profileData.cgpaOrPercentage);
    if (!cleaned) return;
    if (nextMode === 'percentage') {
      handleFieldChange('cgpaOrPercentage', `${cleaned}%`);
    } else {
      handleFieldChange('cgpaOrPercentage', cleaned);
    }
  };

  const handleScoreValueChange = (raw: string) => {
    const cleaned = raw.replace(/%/g, '');
    if (!cleaned.trim()) {
      handleFieldChange('cgpaOrPercentage', '');
      return;
    }
    handleFieldChange(
      'cgpaOrPercentage',
      scoreMode === 'percentage' ? `${cleaned}%` : cleaned,
    );
  };

  // Non-blocking consistency tips
  const consistencyTip = useMemo(() => {
    const qual = profileData.highestQualification;
    const year = profileData.academicYear;
    const ageNum = Number(profileData.age);

    if (
      (qual === '10th Pass (Secondary)' ||
        qual === '12th Pass (Higher Secondary)') &&
      (year === '2nd Year' ||
        year === '3rd Year' ||
        year === '4th Year' ||
        year === '5th Year / Integrated' ||
        year === 'Final Year')
    ) {
      return {
        message: `You selected ${year} with ${qual} — did you mean Undergraduate (Pursuing)?`,
        actionLabel: 'Set Undergraduate (Pursuing)',
        onFix: () =>
          handleFieldChange(
            'highestQualification',
            'Undergraduate (Pursuing)',
          ),
      };
    }

    if (
      qual === 'Doctorate / PhD' &&
      !Number.isNaN(ageNum) &&
      ageNum > 0 &&
      ageNum < 21
    ) {
      return {
        message: `Age ${ageNum} with Doctorate / PhD looks unusual — please double-check your qualification if needed.`,
      };
    }

    if (
      (qual === 'Undergraduate (Pursuing)' ||
        qual === 'Postgraduate (Pursuing)') &&
      year === 'Graduated / Not Enrolled'
    ) {
      return {
        message: `You selected "${qual}" alongside "Graduated / Not Enrolled" — did you mean Completed?`,
        actionLabel:
          qual === 'Undergraduate (Pursuing)'
            ? 'Set Undergraduate (Completed)'
            : 'Set Postgraduate (Completed)',
        onFix: () =>
          handleFieldChange(
            'highestQualification',
            qual === 'Undergraduate (Pursuing)'
              ? 'Undergraduate (Completed)'
              : 'Postgraduate (Completed)',
          ),
      };
    }

    return null;
  }, [
    profileData.academicYear,
    profileData.age,
    profileData.highestQualification,
  ]);

  const validateStepFields = (step: 1 | 2): boolean => {
    const allErrors = validateProfileData(resolvedType, profileData);
    // Also check CGPA <= 10 if user explicitly chose CGPA mode
    if (showCgpaSwitchPrompt) {
      allErrors.cgpaOrPercentage =
        'CGPA must be between 0 and 10. Switch to Percentage above if entering marks out of 100.';
    }

    const relevantErrors: ProfileErrors = {};
    for (const [key, msg] of Object.entries(allErrors) as [
      ProfileFieldKey,
      string,
    ][]) {
      const inStep1 = STEP_1_FIELDS.includes(key);
      if ((step === 1 && inStep1) || (step === 2 && !inStep1)) {
        relevantErrors[key] = msg;
      }
    }

    setErrors(relevantErrors);
    const keys = Object.keys(relevantErrors) as ProfileFieldKey[];
    if (keys.length > 0) {
      toast.error(
        `Please complete ${keys.length} highlighted ${keys.length === 1 ? 'field' : 'fields'} to continue.`,
      );
      const firstEl = document.getElementById(`field-${keys[0]}`);
      firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      firstEl?.focus();
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    if (wizardStep === 1) {
      if (!validateStepFields(1)) return;
      setWizardStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (wizardStep === 2) {
      if (!validateStepFields(2)) return;
      setWizardStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (wizardStep < 3) {
      handleNextStep();
      return;
    }

    const allErrors = validateProfileData(resolvedType, profileData);
    if (showCgpaSwitchPrompt) {
      allErrors.cgpaOrPercentage =
        'CGPA must be between 0 and 10. Switch to Percentage or update value.';
    }

    const errorKeys = Object.keys(allErrors) as ProfileFieldKey[];
    if (errorKeys.length > 0) {
      setErrors(allErrors);
      const firstInStep1 = errorKeys.some((k) => STEP_1_FIELDS.includes(k));
      setWizardStep(firstInStep1 ? 1 : 2);
      toast.error(
        `Please complete ${errorKeys.length} highlighted ${errorKeys.length === 1 ? 'field' : 'fields'}.`,
      );
      return;
    }

    setSubmitPhase('loading');
    window.setTimeout(() => {
      setSubmitPhase('ready');
      window.setTimeout(() => {
        navigate(`/recommendations?type=${encodeURIComponent(resolvedType)}`, {
          state: {
            opportunityType: resolvedType,
            profileData,
          },
        });
      }, 380);
    }, 360);
  };

  const stepProgressWidth =
    wizardStep === 1 ? '33.33%' : wizardStep === 2 ? '66.66%' : '100%';

  const isAgeValid =
    Boolean(profileData.age.trim()) &&
    Number.isInteger(Number(profileData.age)) &&
    Number(profileData.age) >= 14 &&
    Number(profileData.age) <= 99;

  const isScoreValid =
    Boolean(rawScoreInput) &&
    !Number.isNaN(parsedScoreNum) &&
    parsedScoreNum > 0 &&
    (scoreMode === 'cgpa' ? parsedScoreNum <= 10 : parsedScoreNum <= 100);

  if (!onboardingCompleted && !queryType && !state?.opportunityType) {
    return (
      <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
        <PortalHeader />
        <TwoTapOnboarding
          onComplete={({ opportunityType: pickedTrack, suggestedQualification }) => {
            setOpportunityType(pickedTrack);
            setSearchParams({ type: pickedTrack }, { replace: true });
            if (!profileData.highestQualification) {
              updateProfileField('highestQualification', suggestedQualification);
            }
            completeOnboarding();
          }}
          onSkip={completeOnboarding}
        />
        <PortalFooter />
      </div>
    );
  }

  return (
    <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
      <PortalHeader currentStep={wizardStep} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Track Pills + Reset Action */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Opportunity track focus"
            className="flex flex-wrap items-center gap-2"
          >
            {VALID_TYPES.map((typeOption) => {
              const active = typeOption === resolvedType;
              return (
                <button
                  key={typeOption}
                  type="button"
                  onClick={() => handleTrackChange(typeOption)}
                  className={[
                    'rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                    active
                      ? 'bg-[#198754] text-white shadow-xs'
                      : 'border border-[#E5DEC9] bg-white text-[#355E4B] hover:border-[#F5A623] hover:text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]',
                  ].join(' ')}
                >
                  {FORM_CONFIG_BY_TYPE[typeOption].label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleResetForm}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#123B2A] underline decoration-[#F5A623] underline-offset-4 hover:text-[#198754] dark:text-[#75B9B3] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('profilePage.resetForm')}</span>
          </button>
        </div>

        {/* Wizard Header + Progress Bar + Completeness Ring */}
        <div className="mb-8 rounded-[22px] border border-[#E5DEC9] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(18,59,42,0.14)] sm:p-6 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#198754] tabular-nums dark:text-[#75B9B3]">
                {t('profilePage.stepLabel', { step: wizardStep })} · {config.label}
              </p>
              <h1 className="headline-balance mt-1.5 font-display text-2xl font-extrabold text-[#123B2A] sm:text-3xl dark:text-white">
                {wizardStep === 1
                  ? config.headline
                  : wizardStep === 2
                    ? t('profilePage.step2Heading')
                    : t('profilePage.step3Heading')}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#355E4B] sm:text-sm dark:text-[#FAF8F0]/85">
                {config.subtitle}
              </p>
            </div>

            <CompletenessRing percentage={completenessPercent} />
          </div>

          {/* Step Labels */}
          <div className="mt-6 grid grid-cols-3 gap-2">
            {STEP_INFO.map((item) => {
              const isCurrent = item.step === wizardStep;
              const isCompleted = item.step < wizardStep;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => {
                    if (item.step < wizardStep) {
                      setWizardStep(item.step);
                    } else if (item.step === 2 && wizardStep === 1) {
                      handleNextStep();
                    }
                  }}
                  className={[
                    'flex items-center gap-2 rounded-[14px] px-3 py-2 text-left text-xs font-bold transition-colors',
                    item.step <= wizardStep ? 'cursor-pointer' : 'cursor-default',
                    isCurrent
                      ? 'bg-[#198754] text-white'
                      : isCompleted
                        ? 'bg-[#E8F5EE] text-[#123B2A] hover:bg-[#D5ECDF]'
                        : 'bg-[#FAF8F0] text-[#355E4B] dark:bg-[#0C261B] dark:text-[#75B9B3]/75',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold',
                      isCurrent
                        ? 'bg-[#FEF0D1] text-[#123B2A]'
                        : isCompleted
                          ? 'bg-[#198754] text-white'
                          : 'bg-white text-[#355E4B] dark:bg-[#123B2A] dark:text-[#75B9B3]',
                    ].join(' ')}
                  >
                    {isCompleted ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      item.step
                    )}
                  </span>
                  <span className="truncate">
                    {item.step}.{' '}
                    {item.step === 1
                      ? t('profilePage.step1Tab')
                      : item.step === 2
                        ? t('profilePage.step2Tab')
                        : t('profilePage.step3Tab')}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Progress Bar */}
          <div
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#FAF8F0] dark:bg-[#0C261B]"
            role="progressbar"
            aria-valuenow={wizardStep}
            aria-valuemin={1}
            aria-valuemax={3}
            aria-label={`Step ${wizardStep} of 3`}
          >
            <div
              className="h-full rounded-full bg-[#198754] transition-[width] duration-300 dark:bg-[#F5A623]"
              style={{ width: stepProgressWidth }}
            />
          </div>
        </div>

        {/* Form Error Summary */}
        {Object.keys(errors).length > 0 && (
          <div
            role="alert"
            className="ss-error-shake mb-6 flex items-start gap-3 rounded-[18px] border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-100"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-bold">
                Please fix {Object.keys(errors).length} highlighted{' '}
                {Object.keys(errors).length === 1 ? 'field' : 'fields'} to
                continue.
              </p>
              <p className="mt-0.5 text-xs opacity-90">
                Your progress is auto-saved locally as you type.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <AnimatePresence mode="wait">
            {wizardStep === 1 && (
              <motion.section
                key="wizard-step-1"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.22 }}
                aria-labelledby="step1-heading"
                className="rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-[0_10px_28px_-14px_rgba(18,59,42,0.12)] sm:p-8 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
              >
                <div className="border-b border-[#E5DEC9] pb-4 dark:border-[#75B9B3]/20">
                  <h2
                    id="step1-heading"
                    className="font-display text-xl font-extrabold text-[#123B2A] dark:text-white"
                  >
                    1. {t('profilePage.step1Tab')}
                  </h2>
                  <p className="mt-1 text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
                    Personal and academic details used to verify mandatory
                    eligibility conditions.
                  </p>
                </div>

                {/* Consistency Tip Box (Helpful, Never Blocks) */}
                {consistencyTip && (
                  <div
                    role="status"
                    className="mt-5 flex flex-col items-start justify-between gap-3 rounded-[16px] border border-[#F5A623] bg-[#FEF0D1] p-4 text-xs text-[#123B2A] sm:flex-row sm:items-center dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                  >
                    <div className="flex items-start gap-2.5">
                      <Lightbulb
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#123B2A] dark:text-[#F5A623]"
                        aria-hidden="true"
                      />
                      <span className="font-semibold leading-relaxed">
                        {consistencyTip.message}
                      </span>
                    </div>
                    {'actionLabel' in consistencyTip &&
                      consistencyTip.actionLabel && (
                        <button
                          type="button"
                          onClick={consistencyTip.onFix}
                          className="shrink-0 rounded-[12px] bg-[#198754] px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#146C43] cursor-pointer"
                        >
                          {consistencyTip.actionLabel}
                        </button>
                      )}
                  </div>
                )}

                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {/* Age (Floating label) */}
                  <FormField
                    id="field-age"
                    label="Age"
                    hideTopLabel
                    error={errors.age}
                  >
                    <TextInput
                      id="field-age"
                      type="number"
                      inputMode="numeric"
                      min={14}
                      max={99}
                      floatingLabel="Age"
                      requiredMark={isRequired('age')}
                      value={profileData.age}
                      onChange={(e) => handleFieldChange('age', e.target.value)}
                      hasError={Boolean(errors.age)}
                      isValid={isAgeValid}
                      placeholder="e.g., 21"
                    />
                  </FormField>

                  {/* State / UT Searchable Combobox */}
                  <FormField
                    id="field-state"
                    label="State / Union Territory"
                    hideTopLabel
                    error={errors.state}
                  >
                    <SearchableSelect
                      id="field-state"
                      label="State / Union Territory"
                      requiredMark={isRequired('state')}
                      value={profileData.state}
                      onChange={(nextVal) => handleFieldChange('state', nextVal)}
                      placeholder="Search State or UT..."
                      hasError={Boolean(errors.state)}
                      isValid={Boolean(profileData.state)}
                      groups={[
                        { label: 'States (28)', options: INDIA_STATES },
                        {
                          label: 'Union Territories (8)',
                          options: INDIA_UNION_TERRITORIES,
                        },
                      ]}
                    />
                  </FormField>

                  {/* District (Optional) */}
                  <FormField
                    id="field-district"
                    label="District / City"
                    required={isRequired('district')}
                    optionalHint="Optional"
                    hideTopLabel
                    error={errors.district}
                  >
                    <TextInput
                      id="field-district"
                      type="text"
                      floatingLabel="District / City (Optional)"
                      requiredMark={isRequired('district')}
                      value={profileData.district}
                      onChange={(e) =>
                        handleFieldChange('district', e.target.value)
                      }
                      hasError={Boolean(errors.district)}
                      isValid={Boolean(profileData.district.trim())}
                      placeholder="e.g., Bhopal, Pune, Indore"
                    />
                  </FormField>

                  {/* Gender */}
                  <FormField
                    id="field-gender"
                    label="Gender"
                    required={isRequired('gender')}
                    optionalHint="Optional"
                    isValid={Boolean(profileData.gender)}
                    error={errors.gender}
                  >
                    <SelectInput
                      id="field-gender"
                      value={profileData.gender}
                      onChange={(e) =>
                        handleFieldChange(
                          'gender',
                          e.target.value as GenderOption,
                        )
                      }
                      hasError={Boolean(errors.gender)}
                    >
                      <option value="">Select gender (optional)</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">
                        Prefer not to say
                      </option>
                    </SelectInput>
                  </FormField>

                  {shouldShowField('occupation') && (
                    <FormField
                      id="field-occupation"
                      label="Occupation / Citizen Role"
                      required={isRequired('occupation')}
                      optionalHint="Optional"
                      isValid={Boolean(profileData.occupation)}
                      error={errors.occupation}
                    >
                      <SelectInput
                        id="field-occupation"
                        value={profileData.occupation}
                        onChange={(e) => {
                          const nextOccupation = e.target.value as OccupationOption;
                          handleFieldChange('occupation', nextOccupation);
                          if (
                            nextOccupation === 'Farmer' &&
                            !profileData.farmerStatus
                          ) {
                            handleFieldChange('farmerStatus', 'Yes');
                          }
                        }}
                        hasError={Boolean(errors.occupation)}
                      >
                        <option value="">Select occupation (optional)</option>
                        {OCCUPATION_OPTIONS.map((occ) => (
                          <option key={occ} value={occ}>
                            {occ}
                          </option>
                        ))}
                      </SelectInput>
                    </FormField>
                  )}

                  {shouldShowField('farmerStatus') && (
                    <FormField
                      id="field-farmerStatus"
                      label="Farmer / Agricultural Cultivator Status"
                      required={isRequired('farmerStatus')}
                      optionalHint="Optional"
                      isValid={Boolean(profileData.farmerStatus)}
                      error={errors.farmerStatus}
                    >
                      <SelectInput
                        id="field-farmerStatus"
                        value={profileData.farmerStatus}
                        onChange={(e) =>
                          handleFieldChange(
                            'farmerStatus',
                            e.target.value as FarmerStatusOption,
                          )
                        }
                        hasError={Boolean(errors.farmerStatus)}
                      >
                        <option value="">Select farmer status (optional)</option>
                        <option value="Yes">
                          Yes — Farmer / Landholding Cultivator
                        </option>
                        <option value="No">No — Non-farmer</option>
                      </SelectInput>
                    </FormField>
                  )}

                  {/* Highest Qualification Searchable Combobox */}
                  <FormField
                    id="field-highestQualification"
                    label="Highest Qualification"
                    hideTopLabel
                    error={errors.highestQualification}
                  >
                    <SearchableSelect
                      id="field-highestQualification"
                      label="Highest Qualification"
                      requiredMark={isRequired('highestQualification')}
                      value={profileData.highestQualification}
                      onChange={(nextVal) =>
                        handleFieldChange(
                          'highestQualification',
                          nextVal as HighestQualification,
                        )
                      }
                      placeholder="Search qualification..."
                      hasError={Boolean(errors.highestQualification)}
                      isValid={Boolean(profileData.highestQualification)}
                      groups={[
                        {
                          label: 'Qualifications',
                          options: QUALIFICATION_OPTIONS,
                        },
                      ]}
                    />
                  </FormField>

                  {/* Current Academic Year */}
                  <FormField
                    id="field-academicYear"
                    label="Current Academic Year"
                    required={isRequired('academicYear')}
                    optionalHint="Optional"
                    isValid={Boolean(profileData.academicYear)}
                    error={errors.academicYear}
                  >
                    <SelectInput
                      id="field-academicYear"
                      value={profileData.academicYear}
                      onChange={(e) =>
                        handleFieldChange(
                          'academicYear',
                          e.target.value as AcademicYear,
                        )
                      }
                      hasError={Boolean(errors.academicYear)}
                    >
                      <option value="">Select academic year</option>
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="5th Year / Integrated">
                        5th Year / Integrated
                      </option>
                      <option value="Final Year">Final Year</option>
                      <option value="Graduated / Not Enrolled">
                        Graduated / Not Enrolled
                      </option>
                    </SelectInput>
                  </FormField>

                  {/* Course / Branch Autocomplete */}
                  <FormField
                    id="field-branchOrStream"
                    label={
                      resolvedType === 'scholarships'
                        ? 'Course / Degree / Stream'
                        : resolvedType === 'apprenticeships'
                          ? 'Trade / Degree / Branch'
                          : 'Degree / Branch / Stream'
                    }
                    hideTopLabel
                    error={errors.branchOrStream}
                  >
                    <CourseAutocompleteInput
                      id="field-branchOrStream"
                      label={
                        resolvedType === 'scholarships'
                          ? 'Course / Degree / Stream'
                          : resolvedType === 'apprenticeships'
                            ? 'Trade / Degree / Branch'
                            : 'Degree / Branch / Stream'
                      }
                      requiredMark={isRequired('branchOrStream')}
                      value={profileData.branchOrStream}
                      onChange={(nextVal) =>
                        handleFieldChange('branchOrStream', nextVal)
                      }
                      hasError={Boolean(errors.branchOrStream)}
                      isValid={Boolean(profileData.branchOrStream.trim())}
                      placeholder={
                        resolvedType === 'apprenticeships'
                          ? 'e.g., Electrician, Mechanical'
                          : 'e.g., B.Tech Computer Science, B.Com'
                      }
                    />
                  </FormField>

                  {/* CGPA / Percentage Segmented Toggle */}
                  <div className="sm:col-span-2">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="field-cgpaOrPercentage"
                        className="text-sm font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
                      >
                        Academic Score (CGPA or Percentage)
                        {isRequired('cgpaOrPercentage') && (
                          <span className="ml-1 text-[#198754]" aria-hidden="true">
                            *
                          </span>
                        )}
                      </label>

                      <div
                        role="group"
                        aria-label="Academic score scale"
                        className="inline-flex rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] p-1 dark:border-[#75B9B3]/25 dark:bg-[#0C261B]"
                      >
                        <button
                          type="button"
                          onClick={() => handleScoreModeToggle('cgpa')}
                          className={[
                            'rounded-[10px] px-3 py-1 text-xs font-bold transition-colors cursor-pointer',
                            scoreMode === 'cgpa'
                              ? 'bg-[#198754] text-white'
                              : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#75B9B3]',
                          ].join(' ')}
                        >
                          CGPA (0–10)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleScoreModeToggle('percentage')}
                          className={[
                            'rounded-[10px] px-3 py-1 text-xs font-bold transition-colors cursor-pointer',
                            scoreMode === 'percentage'
                              ? 'bg-[#198754] text-white'
                              : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#75B9B3]',
                          ].join(' ')}
                        >
                          Percentage (0–100%)
                        </button>
                      </div>
                    </div>

                    <TextInput
                      id="field-cgpaOrPercentage"
                      type="number"
                      step="any"
                      min={0}
                      max={scoreMode === 'cgpa' ? 10 : 100}
                      value={rawScoreInput}
                      onChange={(e) => handleScoreValueChange(e.target.value)}
                      hasError={
                        Boolean(errors.cgpaOrPercentage) || showCgpaSwitchPrompt
                      }
                      isValid={isScoreValid}
                      placeholder={
                        scoreMode === 'cgpa'
                          ? 'Enter CGPA out of 10 (e.g., 8.4)'
                          : 'Enter percentage out of 100 (e.g., 82)'
                      }
                    />

                    {showCgpaSwitchPrompt && (
                      <div className="ss-error-shake mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#F5A623] bg-[#FEF0D1] px-3.5 py-2 text-xs font-semibold text-[#123B2A] dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                        <span>
                          CGPA must be between 0 and 10. Switch to Percentage?
                        </span>
                        <button
                          type="button"
                          onClick={handleSwitchToPercentage}
                          className="rounded-[10px] bg-[#198754] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#146C43] cursor-pointer"
                        >
                          Switch to Percentage ({rawScoreInput}%)
                        </button>
                      </div>
                    )}

                    {errors.cgpaOrPercentage && !showCgpaSwitchPrompt && (
                      <p
                        role="alert"
                        className="ss-error-shake mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                      >
                        {errors.cgpaOrPercentage}
                      </p>
                    )}
                  </div>
                </div>

                {/* Experience & Skills (shown when prioritized or toggled) */}
                {resolvedType !== 'all' && (
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => setShowAdditionalFields((prev) => !prev)}
                      aria-expanded={showAdditionalFields}
                      className="inline-flex items-center gap-2 rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] px-4 py-2 text-xs font-bold text-[#123B2A] transition-colors hover:border-[#F5A623] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0] cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#198754] dark:text-[#75B9B3]" />
                      <span>
                        {showAdditionalFields
                          ? 'Hide skills & experience fields'
                          : 'Add skills & prior experience'}
                      </span>
                      {showAdditionalFields ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                )}

                {(shouldShowField('experience') || shouldShowField('skills')) && (
                  <div className="mt-6 grid grid-cols-1 gap-5 border-t border-[#E5DEC9] pt-6 sm:grid-cols-2 dark:border-[#75B9B3]/20">
                    {shouldShowField('experience') && (
                      <FormField
                        id="field-experience"
                        label="Prior Work / Training Experience"
                        required={isRequired('experience')}
                        optionalHint="Optional"
                        isValid={Boolean(profileData.experience)}
                        error={errors.experience}
                      >
                        <SelectInput
                          id="field-experience"
                          value={profileData.experience}
                          onChange={(e) =>
                            handleFieldChange(
                              'experience',
                              e.target.value as ExperienceLevel,
                            )
                          }
                          hasError={Boolean(errors.experience)}
                        >
                          <option value="">Select experience level</option>
                          <option value="Fresher / No prior experience">
                            Fresher / No prior experience
                          </option>
                          <option value="Less than 6 months">
                            Less than 6 months
                          </option>
                          <option value="6 – 12 months">6 – 12 months</option>
                          <option value="1 – 2 years">1 – 2 years</option>
                          <option value="More than 2 years">
                            More than 2 years
                          </option>
                        </SelectInput>
                      </FormField>
                    )}

                    {shouldShowField('skills') && (
                      <FormField
                        id="field-skills"
                        label="Technical & Domain Skills"
                        required={isRequired('skills')}
                        optionalHint="Optional"
                        helperText="Press Enter or comma after each skill."
                        isValid={profileData.skills.length > 0}
                        error={errors.skills}
                        className="sm:col-span-2"
                      >
                        <SkillsInput
                          id="field-skills"
                          skills={profileData.skills}
                          onChange={(nextSkills) =>
                            handleFieldChange('skills', nextSkills)
                          }
                          hasError={Boolean(errors.skills)}
                        />
                      </FormField>
                    )}
                  </div>
                )}
              </motion.section>
            )}

            {wizardStep === 2 && (
              <motion.section
                key="wizard-step-2"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.22 }}
                aria-labelledby="step2-heading"
                className="space-y-6"
              >
                <div className="rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-[0_10px_28px_-14px_rgba(18,59,42,0.12)] sm:p-8 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
                  <div className="border-b border-[#E5DEC9] pb-4 dark:border-[#75B9B3]/20">
                    <h2
                      id="step2-heading"
                      className="font-display text-xl font-extrabold text-[#123B2A] dark:text-white"
                    >
                      2. {t('profilePage.step2Tab')}
                    </h2>
                    <p className="mt-1 text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
                      Optional reservation and income slabs used by central and
                      state welfare schemes and scholarships.
                    </p>
                  </div>

                  <div className="mt-6 space-y-6">
                    {/* Social Category Pill Chips */}
                    <FormField
                      id="field-socialCategory"
                      label="Social Category"
                      optionalHint="Optional"
                      isValid={Boolean(profileData.socialCategory)}
                      error={errors.socialCategory}
                    >
                      <div
                        id="field-socialCategory"
                        role="radiogroup"
                        aria-label="Social Category"
                        className="flex flex-wrap gap-2.5"
                      >
                        {SOCIAL_CATEGORIES.map((category) => {
                          const active = profileData.socialCategory === category;
                          return (
                            <button
                              key={category}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() =>
                                handleFieldChange(
                                  'socialCategory',
                                  active ? '' : category,
                                )
                              }
                              className={[
                                'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                                active
                                  ? 'border-[#198754] bg-[#198754] text-white'
                                  : 'border-[#E5DEC9] bg-[#FAF8F0]/70 text-[#123B2A] hover:border-[#F5A623] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]',
                              ].join(' ')}
                            >
                              {active && (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{category}</span>
                            </button>
                          );
                        })}
                      </div>
                    </FormField>

                    {/* Annual Family Income Pill Chips */}
                    <FormField
                      id="field-annualFamilyIncome"
                      label="Annual Family Income"
                      optionalHint="Optional"
                      isValid={Boolean(profileData.annualFamilyIncome)}
                      error={errors.annualFamilyIncome}
                    >
                      <div
                        id="field-annualFamilyIncome"
                        role="radiogroup"
                        aria-label="Annual Family Income"
                        className="flex flex-wrap gap-2.5"
                      >
                        {INCOME_RANGES.map((income) => {
                          const active =
                            profileData.annualFamilyIncome === income;
                          return (
                            <button
                              key={income}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() =>
                                handleFieldChange(
                                  'annualFamilyIncome',
                                  active ? '' : income,
                                )
                              }
                              className={[
                                'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                                active
                                  ? 'border-[#198754] bg-[#198754] text-white'
                                  : 'border-[#E5DEC9] bg-[#FAF8F0]/70 text-[#123B2A] hover:border-[#F5A623] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]',
                              ].join(' ')}
                            >
                              {active && (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{income}</span>
                            </button>
                          );
                        })}
                      </div>
                    </FormField>

                    {/* Disability Status Pill Chips */}
                    <FormField
                      id="field-disabilityStatus"
                      label="Disability Status"
                      optionalHint="Optional"
                      isValid={Boolean(profileData.disabilityStatus)}
                      error={errors.disabilityStatus}
                    >
                      <div
                        id="field-disabilityStatus"
                        role="radiogroup"
                        aria-label="Disability Status"
                        className="flex flex-wrap gap-2.5"
                      >
                        {DISABILITY_OPTIONS.map((status) => {
                          const active = profileData.disabilityStatus === status;
                          return (
                            <button
                              key={status}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() =>
                                handleFieldChange(
                                  'disabilityStatus',
                                  active ? '' : status,
                                )
                              }
                              className={[
                                'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                                active
                                  ? 'border-[#198754] bg-[#198754] text-white'
                                  : 'border-[#E5DEC9] bg-[#FAF8F0]/70 text-[#123B2A] hover:border-[#F5A623] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]',
                              ].join(' ')}
                            >
                              {active && (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{status}</span>
                            </button>
                          );
                        })}
                      </div>
                    </FormField>
                  </div>
                </div>

                {/* Preferences Box inside Step 2 */}
                <div className="rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-[0_10px_28px_-14px_rgba(18,59,42,0.12)] sm:p-8 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
                  <div className="border-b border-[#E5DEC9] pb-4 dark:border-[#75B9B3]/20">
                    <h3 className="font-display text-lg font-extrabold text-[#123B2A] dark:text-white">
                      Preferences &amp; Interests
                    </h3>
                    <p className="mt-1 text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
                      Help SchemeSaathi rank roles and schemes aligned with your
                      interests and location.
                    </p>
                  </div>

                  <div className="mt-6 space-y-6">
                    <FormField
                      id="field-interests"
                      label="Areas of Interest"
                      required={isRequired('interests')}
                      optionalHint="Multi-select"
                      isValid={profileData.interests.length > 0}
                      error={errors.interests}
                    >
                      <div id="field-interests" tabIndex={-1}>
                        <MultiSelectChips
                          options={INTEREST_OPTIONS}
                          selected={profileData.interests}
                          onChange={(nextInterests) =>
                            handleFieldChange('interests', nextInterests)
                          }
                          ariaLabel="Areas of interest"
                        />
                      </div>
                    </FormField>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <FormField
                        id="field-preferredLocation"
                        label="Preferred Location"
                        hideTopLabel
                        error={errors.preferredLocation}
                      >
                        <TextInput
                          id="field-preferredLocation"
                          type="text"
                          floatingLabel="Preferred Location"
                          requiredMark={isRequired('preferredLocation')}
                          value={profileData.preferredLocation}
                          onChange={(e) =>
                            handleFieldChange(
                              'preferredLocation',
                              e.target.value,
                            )
                          }
                          hasError={Boolean(errors.preferredLocation)}
                          isValid={Boolean(profileData.preferredLocation.trim())}
                          placeholder="e.g., Bengaluru, Delhi NCR, Anywhere"
                        />
                      </FormField>

                      <FormField
                        id="field-preferredMode"
                        label="Preferred Work / Internship Mode"
                        required={isRequired('preferredMode')}
                        optionalHint="Optional"
                        isValid={Boolean(profileData.preferredMode)}
                        error={errors.preferredMode}
                      >
                        <div
                          id="field-preferredMode"
                          role="radiogroup"
                          aria-label="Preferred mode"
                          tabIndex={-1}
                          className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                        >
                          {INTERNSHIP_MODES.map((mode: InternshipMode) => {
                            const isSelected =
                              profileData.preferredMode === mode;
                            return (
                              <button
                                key={mode}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                onClick={() =>
                                  handleFieldChange('preferredMode', mode)
                                }
                                className={[
                                  'min-h-[42px] cursor-pointer rounded-[14px] border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors',
                                  isSelected
                                    ? 'border-[#198754] bg-[#198754] text-white'
                                    : 'border-[#E5DEC9] bg-white text-[#123B2A] hover:border-[#F5A623] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]',
                                ].join(' ')}
                              >
                                {mode}
                              </button>
                            );
                          })}
                        </div>
                      </FormField>
                    </div>
                  </div>
                </div>
              </motion.section>
            )}

            {wizardStep === 3 && (
              <motion.section
                key="wizard-step-3"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.22 }}
                aria-labelledby="step3-heading"
                className="space-y-6"
              >
                <div className="rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-[0_10px_28px_-14px_rgba(18,59,42,0.12)] sm:p-8 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
                  <div className="border-b border-[#E5DEC9] pb-4 dark:border-[#75B9B3]/20">
                    <h2
                      id="step3-heading"
                      className="font-display text-xl font-extrabold text-[#123B2A] dark:text-white"
                    >
                      3. {t('profilePage.step3Tab')}
                    </h2>
                    <p className="mt-1 text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
                      Verify your details before SchemeSaathi runs the official
                      eligibility screening rules.
                    </p>
                  </div>

                  {/* Basic Info Review Card */}
                  <div className="mt-6 rounded-[18px] border border-[#E5DEC9] bg-[#FAF8F0]/75 p-5 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/80">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#123B2A] dark:text-[#75B9B3]">
                        {t('profilePage.step1Tab')}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="inline-flex items-center gap-1 rounded-[12px] bg-white px-3 py-1 text-xs font-bold text-[#123B2A] shadow-xs hover:bg-[#E8F5EE] dark:bg-[#123B2A] dark:text-[#75B9B3] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>{t('profilePage.edit')}</span>
                      </button>
                    </div>

                    <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <ReviewItem label="Selected Track" value={config.label} />
                      <ReviewItem label="Age" value={profileData.age} />
                      <ReviewItem
                        label="State / UT"
                        value={profileData.state}
                      />
                      <ReviewItem
                        label="District / City"
                        value={profileData.district}
                      />
                      <ReviewItem label="Gender" value={profileData.gender} />
                      <ReviewItem
                        label="Occupation"
                        value={profileData.occupation}
                      />
                      <ReviewItem
                        label="Farmer Status"
                        value={profileData.farmerStatus}
                      />
                      <ReviewItem
                        label="Qualification"
                        value={profileData.highestQualification}
                      />
                      <ReviewItem
                        label="Academic Year"
                        value={profileData.academicYear}
                      />
                      <ReviewItem
                        label="Course / Branch"
                        value={profileData.branchOrStream}
                      />
                      <ReviewItem
                        label="Score"
                        value={profileData.cgpaOrPercentage}
                      />
                      <ReviewItem
                        label="Experience"
                        value={profileData.experience}
                      />
                      <ReviewItem
                        label="Skills"
                        value={
                          profileData.skills.length > 0
                            ? profileData.skills.join(', ')
                            : ''
                        }
                      />
                    </dl>
                  </div>

                  {/* Eligibility & Preferences Review Card */}
                  <div className="mt-5 rounded-[18px] border border-[#E5DEC9] bg-[#FAF8F0]/75 p-5 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/80">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#123B2A] dark:text-[#75B9B3]">
                        Eligibility &amp; Preferences
                      </h3>
                      <button
                        type="button"
                        onClick={() => setWizardStep(2)}
                        className="inline-flex items-center gap-1 rounded-[12px] bg-white px-3 py-1 text-xs font-bold text-[#123B2A] shadow-xs hover:bg-[#E8F5EE] dark:bg-[#123B2A] dark:text-[#75B9B3] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    </div>

                    <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <ReviewItem
                        label="Social Category"
                        value={profileData.socialCategory}
                      />
                      <ReviewItem
                        label="Family Income"
                        value={profileData.annualFamilyIncome}
                      />
                      <ReviewItem
                        label="Disability Status"
                        value={profileData.disabilityStatus}
                      />
                      <ReviewItem
                        label="Preferred Location"
                        value={profileData.preferredLocation}
                      />
                      <ReviewItem
                        label="Preferred Mode"
                        value={profileData.preferredMode}
                      />
                      <ReviewItem
                        label="Interests"
                        value={
                          profileData.interests.length > 0
                            ? profileData.interests.join(', ')
                            : ''
                        }
                      />
                    </dl>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Wizard Navigation Footer */}
          <div className="mt-8 flex flex-col-reverse items-stretch justify-between gap-4 border-t border-[#E5DEC9] pt-6 sm:flex-row sm:items-center dark:border-[#75B9B3]/20">
            <button
              type="button"
              onClick={() => {
                if (wizardStep === 1) {
                  navigate('/select');
                } else {
                  setWizardStep((prev) => (prev === 3 ? 2 : 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-[#E5DEC9] bg-white px-5 py-2.5 text-sm font-bold text-[#123B2A] transition-colors hover:border-[#F5A623] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#FAF8F0] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>
                {wizardStep === 1
                  ? t('profilePage.exploreTracks')
                  : t('profilePage.prevStep')}
              </span>
            </button>

            {wizardStep < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[#198754] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#146C43] active:translate-y-px whitespace-nowrap shrink-0"
              >
                <span>
                  {wizardStep === 1
                    ? t('profilePage.nextStep2')
                    : t('profilePage.nextStep3')}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitPhase !== 'idle'}
                className="inline-flex min-h-[48px] min-w-[200px] cursor-pointer items-center justify-center gap-2 rounded-[16px] bg-[#198754] px-7 py-2.5 text-sm font-extrabold text-white shadow-md transition-all hover:bg-[#146C43] disabled:opacity-90 whitespace-nowrap shrink-0"
              >
                {submitPhase === 'loading' ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin text-[#FEF0D1]"
                      aria-hidden="true"
                    />
                    <span>{t('profilePage.screening')}</span>
                  </>
                ) : submitPhase === 'ready' ? (
                  <>
                    <CheckCircle2
                      className="h-4 w-4 text-[#E8F5EE]"
                      aria-hidden="true"
                    />
                    <span>{t('profilePage.matchesReady')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('profilePage.findMatches')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </main>
      <PortalFooter />
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[12px] bg-white/85 px-3.5 py-2.5 dark:bg-[#123B2A]/80">
      <dt className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
        {label}
      </dt>
      <dd className="mt-0.5 font-bold text-[#123B2A] dark:text-white">
        {value.trim() ? value : 'Not specified'}
      </dd>
    </div>
  );
}
