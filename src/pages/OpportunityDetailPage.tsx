import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Flag,
  GitCompareArrows,
  Heart,
  Info,
  MapPin,
  Printer,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import CompareModalOrView from '../components/results/CompareModalOrView';
import StickyCompareBar from '../components/results/StickyCompareBar';
import { MAX_COMPARE_ITEMS, usePortal } from '../context/PortalContext';
import {
  portalToOpportunityRecord,
  RECOMMENDED_PORTALS,
} from '../data/recommendedPortals';
import { submitSaathiFeedback } from '../services/assistantService';
import {
  fetchPublicOpportunities,
  fetchRecommendedOpportunities,
} from '../services/opportunityService';
import {
  findWelfareCategoryBySlug,
  getWelfareCategorySlug,
  type ChecklistDocumentItem,
  type OpportunityRecord,
  type OpportunityStepItem,
  type OpportunityType,
  type SchemeStatusLabel,
  type UserProfileData,
} from '../types/portal';
import {
  getLocalizedOpportunityText,
  inferDocumentTip,
  isValidOfficialUrl,
} from '../utils/opportunityHelpers';

const CHECKLIST_V2_KEY = 'schemesaathi_docs_checklist_v2';
const REMINDERS_STORAGE_KEY = 'schemesaathi_reminders_v1';

interface SavedReminder {
  opportunityId: string;
  title: string;
  remindDateIso: string;
  deadlineLabel: string;
  officialUrl: string;
  createdAt: string;
}

type ChecklistV2Store = Record<string, string[]>;

function getChecklistUserSignature(profile: UserProfileData): string {
  const parts = [
    profile.state,
    profile.highestQualification,
    profile.socialCategory,
    profile.age,
  ]
    .map((val) => (val || '').trim().toLowerCase())
    .filter(Boolean);
  return parts.length > 0 ? parts.join('|') : 'guest';
}

function loadChecklistTicks(userSig: string, opportunityId: string): string[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_V2_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChecklistV2Store;
    const key = `${userSig}::${opportunityId}`;
    return Array.isArray(parsed[key]) ? parsed[key] : [];
  } catch {
    return [];
  }
}

function saveChecklistTicks(
  userSig: string,
  opportunityId: string,
  checkedTitles: string[],
) {
  try {
    const raw = localStorage.getItem(CHECKLIST_V2_KEY);
    const parsed: ChecklistV2Store = raw ? JSON.parse(raw) : {};
    parsed[`${userSig}::${opportunityId}`] = checkedTitles;
    localStorage.setItem(CHECKLIST_V2_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota issues
  }
}

function loadSavedReminders(): Record<string, SavedReminder> {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SavedReminder>;
  } catch {
    return {};
  }
}

function persistReminder(reminder: SavedReminder) {
  try {
    const current = loadSavedReminders();
    current[reminder.opportunityId] = reminder;
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage issues
  }
}

function hasCompletedEligibilityCheck(profile: UserProfileData): boolean {
  return Boolean(
    profile.state?.trim() && profile.highestQualification?.trim(),
  );
}

function categoryToTrack(category: OpportunityRecord['category']): OpportunityType {
  switch (category) {
    case 'Internships':
      return 'internships';
    case 'Scholarships':
      return 'scholarships';
    case 'Apprenticeships':
      return 'apprenticeships';
    default:
      return 'schemes';
  }
}

function parseRealDeadlineDate(opportunity: OpportunityRecord): Date | null {
  const candidates = [
    opportunity.rawDeadline,
    opportunity.deadline,
    opportunity.applicationDeadline,
  ];
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    if (
      !trimmed ||
      /open|rolling|ongoing|not specified|refer|check active|multiple/i.test(
        trimmed,
      )
    ) {
      continue;
    }
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed);
    }
  }
  if (
    typeof opportunity.deadlineTimestamp === 'number' &&
    !Number.isNaN(opportunity.deadlineTimestamp)
  ) {
    return new Date(opportunity.deadlineTimestamp);
  }
  return null;
}

function computeDeadlineInfo(opportunity: OpportunityRecord): {
  mode: 'countdown' | 'closed' | 'open_all_year';
  daysLeft: number | null;
  closingSoon: boolean;
  formattedDate: string | null;
  targetDate: Date | null;
} {
  const parsedDate = parseRealDeadlineDate(opportunity);
  if (!parsedDate) {
    if (opportunity.applicationStatus === 'Closed') {
      return {
        mode: 'closed',
        daysLeft: null,
        closingSoon: false,
        formattedDate: null,
        targetDate: null,
      };
    }
    return {
      mode: 'open_all_year',
      daysLeft: null,
      closingSoon: false,
      formattedDate:
        opportunity.deadline ||
        (opportunity.applicationDeadline &&
        !/not specified/i.test(opportunity.applicationDeadline)
          ? opportunity.applicationDeadline
          : null),
      targetDate: null,
    };
  }

  const now = new Date();
  const todayMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const targetMidnight = new Date(
    parsedDate.getFullYear(),
    parsedDate.getMonth(),
    parsedDate.getDate(),
  ).getTime();
  const diffDays = Math.round((targetMidnight - todayMidnight) / 86400000);
  const formattedDate = parsedDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  if (diffDays < 0 || opportunity.applicationStatus === 'Closed') {
    return {
      mode: 'closed',
      daysLeft: null,
      closingSoon: false,
      formattedDate,
      targetDate: parsedDate,
    };
  }

  return {
    mode: 'countdown',
    daysLeft: diffDays,
    closingSoon: diffDays <= 30,
    formattedDate,
    targetDate: parsedDate,
  };
}

function formatVerifiedInfo(opportunity: OpportunityRecord): {
  label: string;
  isStaleOver90Days: boolean;
} {
  const raw = opportunity.lastVerifiedRaw || opportunity.lastVerified || '';
  if (raw) {
    const ts = Date.parse(raw);
    if (!Number.isNaN(ts)) {
      const daysSince = Math.floor((Date.now() - ts) / 86400000);
      return {
        label: new Date(ts).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        isStaleOver90Days: daysSince > 90,
      };
    }
  }
  if (
    opportunity.lastVerifiedDate &&
    !/not specified/i.test(opportunity.lastVerifiedDate)
  ) {
    return {
      label: opportunity.lastVerifiedDate,
      isStaleOver90Days: false,
    };
  }
  return {
    label: 'See the official website',
    isStaleOver90Days: false,
  };
}

function extractDomain(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function formatIcsDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T090000Z`;
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function downloadReminderIcs(params: {
  opportunityId: string;
  title: string;
  remindDate: Date;
  officialUrl: string;
  deadlineLabel: string;
}) {
  const start = formatIcsDate(params.remindDate);
  const end = formatIcsDate(new Date(params.remindDate.getTime() + 3600000));
  const stamp = formatIcsDate(new Date());
  const uid = `schemesaathi-${params.opportunityId}-${Date.now()}@schemesaathi`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SchemeSaathi//Opportunity Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcsText(`Apply reminder: ${params.title}`)}`,
    `DESCRIPTION:${escapeIcsText(`Deadline: ${params.deadlineLabel}. Apply only on the official portal: ${params.officialUrl}`)}`,
    params.officialUrl ? `URL:${params.officialUrl}` : '',
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Reminder to apply for ${params.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = params.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  link.href = objectUrl;
  link.download = `${safeSlug || 'scheme'}-reminder.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export default function OpportunityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const decodedId = id ? decodeURIComponent(id) : '';
  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const prefersReducedMotion = useReducedMotion();

  const {
    profileData,
    savedOpportunities,
    isOpportunitySaved,
    toggleSaveOpportunity,
    compareOpportunities,
    isInCompare,
    toggleCompareOpportunity,
  } = usePortal();

  const hasCompletedCheck = hasCompletedEligibilityCheck(profileData);
  const stateOpportunity =
    (location.state as { opportunity?: OpportunityRecord } | null)?.opportunity ??
    null;

  const initialMatch = useMemo<OpportunityRecord | null>(() => {
    if (stateOpportunity && stateOpportunity.id === decodedId) {
      return stateOpportunity;
    }
    const savedHit = savedOpportunities.find((o) => o.id === decodedId);
    if (savedHit) return savedHit;
    const compareHit = compareOpportunities.find((o) => o.id === decodedId);
    if (compareHit) return compareHit;
    const portalHit = RECOMMENDED_PORTALS.find(
      (p) => `portal-${p.id}` === decodedId || p.id === decodedId,
    );
    if (portalHit) return portalToOpportunityRecord(portalHit);
    return null;
  }, [decodedId, stateOpportunity, savedOpportunities, compareOpportunities]);

  const [opportunity, setOpportunity] = useState<OpportunityRecord | null>(
    initialMatch,
  );
  const [isLoading, setIsLoading] = useState<boolean>(!initialMatch);
  const [compareOpen, setCompareOpen] = useState(false);

  // Sync opportunity when route param changes
  useEffect(() => {
    setOpportunity(initialMatch);
    setIsLoading(!initialMatch);
  }, [initialMatch]);

  // Load or enrich from backend when visited directly via URL or when profile is completed
  useEffect(() => {
    if (!decodedId) {
      setIsLoading(false);
      return;
    }

    // Curated portal cards don't have a numeric DB record, no backend fetch required
    if (
      decodedId.startsWith('portal-') &&
      initialMatch &&
      initialMatch.id === decodedId
    ) {
      setIsLoading(false);
      return;
    }

    const needsBackendFetch =
      !initialMatch ||
      (hasCompletedCheck &&
        !initialMatch.eligibilityValidated &&
        initialMatch.validatedConditions.length === 0);

    if (!needsBackendFetch) {
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    if (!initialMatch) {
      setIsLoading(true);
    }

    (async () => {
      try {
        let found: OpportunityRecord | undefined;

        if (hasCompletedCheck) {
          const recResult = await fetchRecommendedOpportunities({
            opportunityType: 'all',
            profileData,
            signal: controller.signal,
          });
          found = recResult.opportunities.find((o) => o.id === decodedId);
        }

        if (!found) {
          const pubResult = await fetchPublicOpportunities({
            verifiedOnly: false,
            limit: 300,
            signal: controller.signal,
          });
          found = pubResult.items.find((o) => o.id === decodedId);
        }

        if (active && found) {
          setOpportunity(found);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          // Retain initialMatch if available
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [decodedId, initialMatch, hasCompletedCheck, profileData]);

  // Dynamic <title> and <meta name="description">
  const localized = useMemo(
    () =>
      opportunity
        ? getLocalizedOpportunityText(opportunity, i18n.language)
        : null,
    [opportunity, i18n.language],
  );

  useEffect(() => {
    if (!localized || !opportunity) return;
    const prevTitle = document.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') ?? '';

    document.title = `${localized.title} — SchemeSaathi`;
    if (metaDesc && localized.shortDescription) {
      metaDesc.setAttribute(
        'content',
        localized.shortDescription.slice(0, 155),
      );
    }

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc) {
        metaDesc.setAttribute('content', prevDesc);
      }
    };
  }, [localized, opportunity]);

  // Document checklist persistence per scheme, per user
  const userSig = useMemo(
    () => getChecklistUserSignature(profileData),
    [profileData],
  );

  const checklistDocs = useMemo<ChecklistDocumentItem[]>(() => {
    if (!opportunity) return [];
    if (opportunity.documents && opportunity.documents.length > 0) {
      return opportunity.documents.map((d) => {
        const label = (d.title || d.name || '').trim();
        return {
          name: label,
          title: label,
          tip: d.tip || inferDocumentTip(label),
        };
      });
    }
    if (
      opportunity.requiredDocuments &&
      opportunity.requiredDocuments.length > 0
    ) {
      return opportunity.requiredDocuments
        .map((docName) => docName.trim())
        .filter(Boolean)
        .map((docName) => ({
          name: docName,
          title: docName,
          tip: inferDocumentTip(docName),
        }));
    }
    return [];
  }, [opportunity]);

  const [checkedDocs, setCheckedDocs] = useState<string[]>([]);
  const [progressMounted, setProgressMounted] = useState(false);

  useEffect(() => {
    if (!opportunity) return;
    setCheckedDocs(loadChecklistTicks(userSig, opportunity.id));
  }, [userSig, opportunity]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setProgressMounted(true);
      return;
    }
    setProgressMounted(false);
    const timer = window.setTimeout(() => setProgressMounted(true), 120);
    return () => window.clearTimeout(timer);
  }, [opportunity?.id, prefersReducedMotion]);

  const toggleDocument = (docLabel: string) => {
    if (!opportunity) return;
    setCheckedDocs((prev) => {
      const next = prev.includes(docLabel)
        ? prev.filter((item) => item !== docLabel)
        : [...prev, docLabel];
      saveChecklistTicks(userSig, opportunity.id, next);
      return next;
    });
  };

  // Application steps strictly from data (never fabricated)
  const applySteps = useMemo<OpportunityStepItem[]>(() => {
    if (!opportunity) return [];
    if (opportunity.steps && opportunity.steps.length > 0) {
      return opportunity.steps.filter((s) => s.title?.trim());
    }
    if (
      opportunity.applicationProcess &&
      opportunity.applicationProcess.length > 0
    ) {
      return opportunity.applicationProcess
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => ({ title: line }));
    }
    return [];
  }, [opportunity]);

  // Deadline computation + once-on-load days-left count-up
  const deadlineInfo = useMemo(
    () => (opportunity ? computeDeadlineInfo(opportunity) : null),
    [opportunity],
  );

  const [animatedDays, setAnimatedDays] = useState<number>(0);

  useEffect(() => {
    if (!deadlineInfo || deadlineInfo.daysLeft === null) return;
    const target = deadlineInfo.daysLeft;
    if (prefersReducedMotion || target === 0) {
      setAnimatedDays(target);
      return;
    }
    let rafId = 0;
    const duration = 650;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedDays(Math.round(target * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    setAnimatedDays(0);
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [deadlineInfo, prefersReducedMotion]);

  // Saved Reminder & Report Outdated Info state
  const [reminderSaved, setReminderSaved] = useState<SavedReminder | null>(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);

  useEffect(() => {
    if (!opportunity) return;
    const stored = loadSavedReminders();
    setReminderSaved(stored[opportunity.id] ?? null);
    setReportSubmitted(false);
  }, [opportunity]);

  const cardMotion = (index: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.28,
            delay: index * 0.06,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

  if (isLoading) {
    return (
      <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
        <PortalHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          <div className="space-y-3 rounded-[22px] border border-[#E5DEC9] bg-white p-6 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
            <div className="h-4 w-56 animate-pulse rounded-full bg-[#E8F5EE]" />
            <div className="h-10 w-3/4 animate-pulse rounded-[14px] bg-[#FEF0D1]" />
            <div className="flex gap-2">
              <div className="h-6 w-24 animate-pulse rounded-full bg-[#E8F5EE]" />
              <div className="h-6 w-24 animate-pulse rounded-full bg-[#FEF0D1]" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,63fr)_minmax(0,37fr)]">
            <div className="space-y-6">
              <div className="h-44 animate-pulse rounded-[22px] bg-[#FEF0D1]/70" />
              <div className="h-64 animate-pulse rounded-[22px] border border-[#E5DEC9] bg-white dark:bg-[#123B2A]" />
            </div>
            <div className="space-y-6">
              <div className="h-56 animate-pulse rounded-[22px] bg-[#123B2A]/80" />
              <div className="h-40 animate-pulse rounded-[22px] border border-[#E5DEC9] bg-white dark:bg-[#123B2A]" />
            </div>
          </div>
        </main>
        <PortalFooter />
      </div>
    );
  }

  if (!opportunity || !localized || !deadlineInfo) {
    return (
      <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
        <PortalHeader />
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-14 sm:px-6">
          <section className="rounded-[24px] border border-[#E5DEC9] bg-white p-8 text-center shadow-sm dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#FEF0D1] text-[#123B2A]">
              <Info className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="font-display mt-4 text-2xl font-extrabold text-[#123B2A] dark:text-white">
              Opportunity not found
            </h1>
            <p className="mt-2 text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
              This scheme or opportunity link may have moved or been archived.
              Browse all verified categories to discover active opportunities.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/select"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2.5 text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-[#146C43]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Explore</span>
              </Link>
              <Link
                to="/recommendations?type=all"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] px-5 py-2.5 text-sm font-bold text-[#123B2A] transition-colors hover:bg-[#E8F5EE]"
              >
                <span>Browse All Opportunities</span>
              </Link>
            </div>
          </section>
        </main>
        <PortalFooter />
      </div>
    );
  }

  const saved = isOpportunitySaved(opportunity.id);
  const inCompare = isInCompare(opportunity.id);
  const compareDisabled =
    !inCompare && compareOpportunities.length >= MAX_COMPARE_ITEMS;

  const officialUrl =
    opportunity.officialUrl || opportunity.officialApplicationUrl || '';
  const hasValidApplyUrl = isValidOfficialUrl(officialUrl);
  const sourceUrl = opportunity.officialSourceUrl || officialUrl;
  const sourceDomain =
    extractDomain(officialUrl) || extractDomain(sourceUrl) || opportunity.officialSource;

  const providerType: 'Government' | 'Private' =
    opportunity.type ??
    (opportunity.governmentLevel?.toLowerCase().includes('private')
      ? 'Private'
      : 'Government');

  const statesLabel =
    opportunity.states && opportunity.states.length > 0
      ? opportunity.states.join(', ')
      : opportunity.state || 'All India';

  const rawScore =
    typeof opportunity.matchScore === 'number'
      ? opportunity.matchScore
      : typeof opportunity.relevanceScore === 'number'
        ? Math.min(100, Math.max(0, Math.round(opportunity.relevanceScore)))
        : null;
  const showMatchBadge = hasCompletedCheck && rawScore !== null;

  const validatedReasons = opportunity.validatedConditions ?? [];
  const needsReasons = [
    ...(opportunity.missingRequirements ?? []),
    ...(opportunity.disqualifications ?? []),
  ].map((item) => (/^needs:/i.test(item) ? item : `Needs: ${item}`));

  const readyDocsCount = checklistDocs.filter((d) =>
    checkedDocs.includes(d.name),
  ).length;
  const totalDocsCount = checklistDocs.length;
  const progressPercent =
    totalDocsCount > 0 ? Math.round((readyDocsCount / totalDocsCount) * 100) : 0;

  const untickedDocs = checklistDocs.filter(
    (d) => !checkedDocs.includes(d.name),
  );
  const currentPageUrl =
    typeof window !== 'undefined' ? window.location.href : officialUrl;
  const whatsappText = encodeURIComponent(
    `${localized.title}\n` +
      `SchemeSaathi link: ${currentPageUrl}\n\n` +
      (untickedDocs.length > 0
        ? `Documents still needed (${untickedDocs.length}/${totalDocsCount}):\n` +
          untickedDocs
            .map(
              (d, idx) =>
                `• ${idx + 1}. ${d.name}${d.tip ? ` — ${d.tip}` : ''}`,
            )
            .join('\n')
        : `All ${totalDocsCount} required documents are ready!`) +
      '\n\nOfficial schemes never ask for money. Always verify on the official portal.',
  );

  const verifiedInfo = formatVerifiedInfo(opportunity);
  const trackKey = categoryToTrack(opportunity.category);

  const benefitText =
    opportunity.benefit ||
    (opportunity.stipendOrBenefit &&
    !/not specified|refer official/i.test(opportunity.stipendOrBenefit)
      ? opportunity.stipendOrBenefit
      : '');
  const eligibilityText =
    opportunity.eligibilitySummary ||
    (opportunity.eligibilityCriteria &&
    opportunity.eligibilityCriteria.length > 0
      ? opportunity.eligibilityCriteria.join(' • ')
      : '');
  const qualificationText =
    opportunity.requiredQualification &&
    !/refer official/i.test(opportunity.requiredQualification)
      ? opportunity.requiredQualification
      : '';
  const incomeText =
    opportunity.incomeLimit ||
    (opportunity.incomeCriteria &&
    !/not specified|refer official/i.test(opportunity.incomeCriteria)
      ? opportunity.incomeCriteria
      : '');

  const schemeStatusLabel: SchemeStatusLabel =
    opportunity.schemeStatusLabel ??
    (opportunity.sourceTrustStatus === 'Historical'
      ? 'Historical'
      : opportunity.sourceTrustStatus === 'Discontinued' ||
          opportunity.applicationStatus === 'Closed'
        ? /\bmerged\b/i.test(opportunity.title)
          ? 'Merged'
          : 'Closed'
        : 'Active');

  const matchedWelfareCategory = findWelfareCategoryBySlug(
    opportunity.schemeCategory,
  );
  const categoryHref = matchedWelfareCategory
    ? `/category/${getWelfareCategorySlug(matchedWelfareCategory.title)}`
    : `/recommendations?type=${encodeURIComponent(trackKey)}`;

  const hasAboutContent = Boolean(
    localized.fullDescription ||
      (opportunity.objectives && opportunity.objectives.length > 0) ||
      opportunity.targetBeneficiaries ||
      opportunity.importantDates ||
      benefitText ||
      eligibilityText ||
      opportunity.governmentLevel ||
      qualificationText ||
      incomeText,
  );

  const handleToggleSave = () => {
    toggleSaveOpportunity(opportunity);
    toast.success(
      saved
        ? 'Removed from your Saved opportunities.'
        : 'Added to your Saved opportunities.',
    );
  };

  const handleToggleCompare = () => {
    const outcome = toggleCompareOpportunity(opportunity);
    if (outcome === 'limit_reached') {
      toast.info(t('savedCompare.compareMaxHint'));
    } else if (outcome === 'added') {
      toast.success('Added to comparison bar.');
    } else {
      toast.success('Removed from comparison bar.');
    }
  };

  const handleRemindMe = () => {
    if (deadlineInfo.mode === 'closed') {
      toast.info('This deadline has already passed.');
      return;
    }

    const baseTarget =
      deadlineInfo.targetDate ?? new Date(Date.now() + 14 * 86400000);
    const sevenDaysBefore = new Date(baseTarget.getTime() - 7 * 86400000);
    const remindDate =
      sevenDaysBefore.getTime() > Date.now()
        ? sevenDaysBefore
        : new Date(Date.now() + 86400000);

    const reminder: SavedReminder = {
      opportunityId: opportunity.id,
      title: localized.title,
      remindDateIso: remindDate.toISOString(),
      deadlineLabel: deadlineInfo.formattedDate || 'Open all year',
      officialUrl: hasValidApplyUrl ? officialUrl : currentPageUrl,
      createdAt: new Date().toISOString(),
    };

    persistReminder(reminder);
    setReminderSaved(reminder);

    downloadReminderIcs({
      opportunityId: opportunity.id,
      title: localized.title,
      remindDate,
      officialUrl: hasValidApplyUrl ? officialUrl : currentPageUrl,
      deadlineLabel: deadlineInfo.formattedDate ?? 'Open all year',
    });

    toast.success(
      `Reminder saved for ${remindDate.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })} & calendar invite (.ics) downloaded.`,
    );
  };

  const handleReportOutdated = async () => {
    if (reportSubmitted || reportSubmitting) return;
    setReportSubmitting(true);
    try {
      await submitSaathiFeedback({
        rating: 'report',
        question: `Outdated info report: ${localized.title} (ID: ${opportunity.id})`,
        answer: `Source: ${opportunity.sourceName || opportunity.officialSource} | Verified: ${verifiedInfo.label} | URL: ${officialUrl || sourceUrl}`,
        sources: [
          {
            name: opportunity.sourceName || opportunity.officialSource,
            officialUrl: sourceUrl || officialUrl,
            lastVerifiedDate: verifiedInfo.label,
          },
        ],
        reason: `User reported outdated or incorrect information on /opportunity/${opportunity.id}`,
        language: i18n.language,
      });
      setReportSubmitted(true);
      toast.success('Thanks! Outdated info report sent to the Admin review queue.');
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Unable to submit report right now.',
      );
    } finally {
      setReportSubmitting(false);
    }
  };

  const mobileDeadlineBadge =
    deadlineInfo.mode === 'closed'
      ? 'Closed'
      : deadlineInfo.mode === 'open_all_year'
        ? 'Open all year'
        : deadlineInfo.daysLeft === 0
          ? 'Due today'
          : `${deadlineInfo.daysLeft} days left`;

  return (
    <div className="portal-backdrop flex min-h-screen flex-col overflow-x-hidden text-[#123B2A] dark:text-white">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 pt-6 pb-24 sm:px-6 sm:pt-8 lg:px-8 lg:pb-12">
        {/* Header Block */}
        <motion.header
          {...cardMotion(0)}
          className="rounded-[24px] border border-[#E5DEC9] bg-white p-5 shadow-[0_14px_34px_-18px_rgba(18,59,42,0.16)] sm:p-7 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
        >
          {/* Breadcrumb: Explore > Category > Scheme name */}
          <nav
            aria-label="Breadcrumb"
            className="no-print flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]"
          >
            <Link
              to="/select"
              className="rounded-md px-1 py-0.5 transition-colors hover:text-[#123B2A] dark:hover:text-white"
            >
              {t('nav.explore')}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
            <Link
              to={`/recommendations?type=${encodeURIComponent(trackKey)}`}
              className="rounded-md px-1 py-0.5 transition-colors hover:text-[#123B2A] dark:hover:text-white"
            >
              {opportunity.category}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
            <span
              aria-current="page"
              className="max-w-[260px] truncate font-bold text-[#123B2A] sm:max-w-md dark:text-white"
            >
              {localized.title}
            </span>
          </nav>

          {/* Badges */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#123B2A] px-3 py-1 text-xs font-bold text-white">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{providerType}</span>
            </span>

            <span
              className={[
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold',
                schemeStatusLabel === 'Active'
                  ? 'bg-[#E8F5EE] text-[#075B43]'
                  : schemeStatusLabel === 'Merged'
                    ? 'bg-[#FEF0D1] text-[#8A5300]'
                    : schemeStatusLabel === 'Historical'
                      ? 'bg-[#EEF2F6] text-[#334155]'
                      : 'bg-[#FDEAE7] text-[#9A2E20]',
              ].join(' ')}
            >
              <span>Status: {schemeStatusLabel}</span>
            </span>

            {opportunity.schemeCategory && (
              <Link
                to={categoryHref}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DEC9] bg-[#FEF0D1] px-3 py-1 text-xs font-bold text-[#123B2A] transition-colors hover:bg-[#F5A623]/30"
              >
                <span>{opportunity.schemeCategory}</span>
              </Link>
            )}

            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#123B2A]">
              <MapPin className="h-3.5 w-3.5 text-[#198754]" aria-hidden="true" />
              <span>{statesLabel}</span>
            </span>

            {opportunity.sourceTrustStatus &&
              opportunity.sourceTrustStatus !== 'Verified Official' && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-950">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                  <span>{opportunity.sourceTrustStatus} Scheme</span>
                </span>
              )}

            {showMatchBadge && rawScore !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF0D1] px-3 py-1 text-xs font-extrabold text-[#123B2A] tabular-nums">
                <Sparkles className="h-3.5 w-3.5 text-[#F5A623]" aria-hidden="true" />
                <span>{rawScore}% match</span>
              </span>
            )}
          </div>

          {opportunity.sourceTrustStatus &&
            (opportunity.sourceTrustStatus === 'Historical' ||
              opportunity.sourceTrustStatus === 'Discontinued' ||
              opportunity.sourceTrustStatus === 'Unverified') && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-[14px] border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <span>
                  Status notice: This programme is marked as{' '}
                  <strong>{opportunity.sourceTrustStatus}</strong>. Check the
                  official government portal linked here for successor or active
                  schemes before applying.
                </span>
              </div>
            )}

          {/* Title + Right Action Buttons */}
          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#123B2A] sm:text-[44px] sm:leading-[1.12] dark:text-white">
                {localized.title}
              </h1>
              <p className="mt-2 text-sm font-semibold text-[#355E4B] dark:text-[#FAF8F0]/85">
                {opportunity.organization}
              </p>
            </div>

            <div className="no-print flex shrink-0 flex-wrap items-center gap-2.5 lg:pt-1">
              <button
                type="button"
                aria-pressed={saved}
                onClick={handleToggleSave}
                className={[
                  'inline-flex min-h-[44px] items-center gap-2 rounded-[14px] border px-4 py-2 text-sm font-bold transition-all duration-200 hover:-translate-y-0.5 cursor-pointer',
                  saved
                    ? 'border-[#198754] bg-[#E8F5EE] text-[#123B2A] dark:bg-[#198754] dark:text-white'
                    : 'border-[#E5DEC9] bg-white text-[#123B2A] hover:border-[#F5A623] hover:bg-[#FEF0D1]/40 dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-white',
                ].join(' ')}
              >
                <Heart
                  className={saved ? 'h-4 w-4 fill-current text-[#198754] dark:text-white' : 'h-4 w-4'}
                  aria-hidden="true"
                />
                <span>{saved ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                disabled={compareDisabled}
                aria-pressed={inCompare}
                onClick={handleToggleCompare}
                title={
                  compareDisabled ? t('savedCompare.compareMaxHint') : undefined
                }
                className={[
                  'inline-flex min-h-[44px] items-center gap-2 rounded-[14px] border px-4 py-2 text-sm font-bold transition-all duration-200',
                  compareDisabled
                    ? 'border-[#E5DEC9]/70 bg-[#FAF8F0]/50 text-[#355E4B]/50 cursor-not-allowed'
                    : inCompare
                      ? 'border-[#198754] bg-[#E8F5EE] text-[#123B2A] hover:-translate-y-0.5 cursor-pointer'
                      : 'border-[#E5DEC9] bg-white text-[#123B2A] hover:-translate-y-0.5 hover:border-[#F5A623] hover:bg-[#FAF8F0] cursor-pointer dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-white',
                ].join(' ')}
              >
                <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                <span>{inCompare ? 'In Compare' : 'Compare'}</span>
              </button>
            </div>
          </div>
        </motion.header>

        {/* Two-column Desktop Layout (main ~63%, sidebar ~37%) */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,63fr)_minmax(0,37fr)]">
          {/* MAIN COLUMN (~63%) */}
          <div className="min-w-0 space-y-6">
            {/* 1. "Why you matched" Card */}
            <motion.section
              {...cardMotion(1)}
              aria-labelledby="why-matched-heading"
              className="rounded-[22px] border border-[#F5A623]/60 bg-[#FEF0D1]/70 p-6 text-[#123B2A] shadow-xs dark:border-[#75B9B3]/35 dark:bg-[#0C261B]/70 dark:text-white"
            >
              <h2
                id="why-matched-heading"
                className="font-display text-lg font-extrabold text-[#123B2A] sm:text-xl dark:text-[#FAF8F0]"
              >
                Why you matched
              </h2>

              {!hasCompletedCheck ? (
                <div className="mt-3 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <p className="text-sm leading-relaxed text-[#123B2A] dark:text-[#FAF8F0]">
                    Complete the Eligibility Check to see if you match
                  </p>
                  <Link
                    to={`/profile?type=${encodeURIComponent(trackKey)}`}
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2 text-xs font-bold text-white shadow-xs transition-all hover:-translate-y-0.5 hover:bg-[#146C43]"
                  >
                    <span>Complete Eligibility Check</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {validatedReasons.length === 0 && needsReasons.length === 0 ? (
                    <div className="flex items-start gap-2.5 rounded-[14px] bg-white/85 p-3.5 text-sm text-[#123B2A] dark:bg-[#123B2A]/80 dark:text-[#FAF8F0]">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#198754] dark:text-[#75B9B3]"
                        aria-hidden="true"
                      />
                      <p>
                        {opportunity.matchingExplanation ||
                          'Verify rule-by-rule eligibility criteria against your profile on the official site.'}
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      {validatedReasons.map((reason) => (
                        <li
                          key={reason}
                          className="flex items-start gap-2.5 rounded-[14px] bg-white/90 px-3.5 py-2.5 text-sm font-medium text-[#123B2A] dark:bg-[#123B2A]/85 dark:text-white"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#198754] dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{reason}</span>
                        </li>
                      ))}

                      {needsReasons.map((need) => (
                        <li
                          key={need}
                          className="flex items-start gap-2.5 rounded-[14px] border border-amber-300/80 bg-amber-50/90 px-3.5 py-2.5 text-sm font-semibold text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                            aria-hidden="true"
                          />
                          <span>{need}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </motion.section>

            {/* 2. "Documents you will need" Card (hidden completely if no document data) */}
            {checklistDocs.length > 0 && (
              <motion.section
                {...cardMotion(2)}
                aria-labelledby="documents-heading"
                className="print-checklist-card rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="documents-heading"
                    className="font-display text-lg font-extrabold text-[#123B2A] sm:text-xl dark:text-[#FAF8F0]"
                  >
                    Documents you will need
                  </h2>
                  <span className="rounded-full bg-[#FEF0D1] px-3 py-1 text-xs font-extrabold text-[#123B2A] tabular-nums">
                    {readyDocsCount} of {totalDocsCount} ready
                  </span>
                </div>

                {/* Progress Track + Green-to-Saffron Fill */}
                <div
                  className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#E8F5EE] dark:bg-[#0C261B]"
                  role="progressbar"
                  aria-valuenow={readyDocsCount}
                  aria-valuemin={0}
                  aria-valuemax={totalDocsCount}
                  aria-label={`${readyDocsCount} of ${totalDocsCount} ready`}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#198754] to-[#F5A623] transition-[width] duration-500 ease-out motion-reduce:transition-none"
                    style={{
                      width: `${progressMounted ? progressPercent : 0}%`,
                    }}
                  />
                </div>

                <ul className="mt-4 space-y-2.5">
                  {checklistDocs.map((doc, idx) => {
                    const checked = checkedDocs.includes(doc.name);
                    const inputId = `doc-check-${opportunity.id}-${idx}`;
                    return (
                      <li key={doc.name}>
                        <label
                          htmlFor={inputId}
                          className={[
                            'flex w-full cursor-pointer items-start gap-3 rounded-[16px] border p-3.5 transition-all duration-200 hover:translate-x-[6px] motion-reduce:transition-none motion-reduce:hover:translate-x-0 focus-within:ring-2 focus-within:ring-[#F5A623]',
                            checked
                              ? 'border-[#198754]/60 bg-[#E8F5EE] dark:border-[#75B9B3]/60 dark:bg-[#0C261B]/80'
                              : 'border-[#E5DEC9] bg-[#FAF8F0]/55 hover:border-[#F5A623] dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/70',
                          ].join(' ')}
                        >
                          <input
                            id={inputId}
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDocument(doc.name)}
                            className="sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className={[
                              'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2 transition-colors',
                              checked
                                ? 'border-[#198754] bg-[#198754] text-white'
                                : 'border-[#123B2A]/45 bg-white dark:border-[#75B9B3]/60 dark:bg-[#123B2A]',
                            ].join(' ')}
                          >
                            {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                          </span>

                          <div className="min-w-0 flex-1">
                            <span
                              className={[
                                'block text-sm font-bold',
                                checked
                                  ? 'text-[#123B2A] line-through dark:text-[#FAF8F0]'
                                  : 'text-[#123B2A] dark:text-white',
                              ].join(' ')}
                            >
                              {doc.title || doc.name}
                            </span>
                            {doc.tip && (
                              <span className="mt-0.5 block text-xs leading-snug text-[#355E4B] dark:text-[#FAF8F0]/80">
                                {doc.tip}
                              </span>
                            )}
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                <div className="no-print mt-5 flex flex-wrap items-center gap-3 border-t border-[#E5DEC9] pt-4 dark:border-[#75B9B3]/20">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-[14px] border border-[#198754]/30 bg-[#FAF8F0] px-4 py-2 text-xs font-bold text-[#123B2A] transition-all hover:-translate-y-0.5 hover:bg-[#E8F5EE] cursor-pointer dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>Save as PDF</span>
                  </button>

                  <a
                    href={`https://wa.me/?text=${whatsappText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-[14px] bg-[#198754] px-4 py-2 text-xs font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-[#146C43]"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>Share on WhatsApp</span>
                  </a>
                </div>
              </motion.section>
            )}

            {/* 3. "How to apply" Card (hidden if no steps/applicationProcess data) */}
            {applySteps.length > 0 && (
              <motion.section
                {...cardMotion(3)}
                aria-labelledby="how-to-apply-heading"
                className="rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
              >
                <h2
                  id="how-to-apply-heading"
                  className="font-display text-lg font-extrabold text-[#123B2A] sm:text-xl dark:text-[#FAF8F0]"
                >
                  How to apply
                </h2>

                <ol className="mt-4 space-y-4">
                  {applySteps.map((stepItem, index) => (
                    <li
                      key={`${stepItem.title}-${index}`}
                      className="flex items-start gap-3.5"
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#198754] text-xs font-extrabold text-white tabular-nums"
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <h3 className="text-sm font-bold text-[#123B2A] dark:text-white">
                          {stepItem.title}
                        </h3>
                        {stepItem.description && (
                          <p className="mt-1 text-xs leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
                            {stepItem.description}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="mt-5 flex items-center gap-2.5 rounded-[14px] border border-[#F5A623]/50 bg-[#FEF0D1]/75 px-4 py-3 text-xs font-bold text-[#123B2A] dark:border-[#F5A623]/40 dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#F5A623]" aria-hidden="true" />
                  <span>Never share your OTP with anyone.</span>
                </div>
              </motion.section>
            )}

            {/* 4. Optional "About this scheme" Card */}
            {hasAboutContent && (
              <motion.section
                {...cardMotion(4)}
                aria-labelledby="about-scheme-heading"
                className="rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
              >
                <h2
                  id="about-scheme-heading"
                  className="font-display text-lg font-extrabold text-[#123B2A] sm:text-xl dark:text-[#FAF8F0]"
                >
                  About this scheme
                </h2>

                {localized.fullDescription && (
                  <p className="mt-3 text-sm leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/90">
                    {localized.fullDescription}
                  </p>
                )}

                {opportunity.objectives && opportunity.objectives.length > 0 && (
                  <div className="mt-4 rounded-[18px] border border-[#E5DEC9] bg-[#FFF9EC]/80 p-4 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/60">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#075B43] dark:text-[#75B9B3]">
                      Scheme Objectives
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {opportunity.objectives.map((obj, idx) => (
                        <li
                          key={`${obj}-${idx}`}
                          className="flex items-start gap-2 text-xs leading-relaxed text-[#123B2A] sm:text-sm dark:text-[#FAF8F0]/90"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#198754]"
                            aria-hidden="true"
                          />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <dl className="mt-5 grid grid-cols-1 gap-4 rounded-[18px] border border-[#E5DEC9] bg-[#FAF8F0]/75 p-4 sm:grid-cols-2 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/80">
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                      Benefits / Stipend
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-[#123B2A] dark:text-white">
                      {benefitText || 'See the official website'}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                      Provider & Level
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-[#123B2A] dark:text-white">
                      {opportunity.governmentLevel || `${providerType} Portal`}
                    </dd>
                  </div>

                  {opportunity.targetBeneficiaries && (
                    <div className="sm:col-span-2">
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                        Target Beneficiaries
                      </dt>
                      <dd className="mt-1 text-sm font-medium leading-relaxed text-[#123B2A] dark:text-[#FAF8F0]">
                        {opportunity.targetBeneficiaries}
                      </dd>
                    </div>
                  )}

                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                      Important Dates
                    </dt>
                    <dd className="mt-1 text-xs font-semibold text-[#123B2A] dark:text-white">
                      {opportunity.importantDates ||
                        deadlineInfo.formattedDate ||
                        'Open all year'}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                      Scheme Status
                    </dt>
                    <dd className="mt-1 text-xs font-bold text-[#123B2A] dark:text-white">
                      {schemeStatusLabel}
                    </dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                      Eligibility Summary
                    </dt>
                    <dd className="mt-1 text-sm leading-relaxed text-[#123B2A] dark:text-[#FAF8F0]">
                      {eligibilityText || 'See the official website'}
                    </dd>
                  </div>

                  {(qualificationText || incomeText) && (
                    <>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                          Qualification
                        </dt>
                        <dd className="mt-1 text-xs font-semibold text-[#123B2A] dark:text-white">
                          {qualificationText || 'See the official website'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                          Income Limit
                        </dt>
                        <dd className="mt-1 text-xs font-semibold text-[#123B2A] dark:text-white">
                          {incomeText || 'See the official website'}
                        </dd>
                      </div>
                    </>
                  )}

                  {(opportunity.occupationEligibility?.length ||
                    opportunity.farmerStatusRequired ||
                    opportunity.districtEligibility) && (
                    <>
                      {opportunity.occupationEligibility &&
                        opportunity.occupationEligibility.length > 0 && (
                          <div>
                            <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                              Eligible Occupation / Group
                            </dt>
                            <dd className="mt-1 text-xs font-semibold text-[#123B2A] dark:text-white">
                              {opportunity.occupationEligibility.join(', ')}
                            </dd>
                          </div>
                        )}
                      {(opportunity.farmerStatusRequired ||
                        opportunity.districtEligibility) && (
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                            Target Scope
                          </dt>
                          <dd className="mt-1 text-xs font-semibold text-[#123B2A] dark:text-white">
                            {[
                              opportunity.farmerStatusRequired
                                ? 'Farmers / Cultivators'
                                : '',
                              opportunity.districtEligibility
                                ? `Districts: ${opportunity.districtEligibility}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </dd>
                        </div>
                      )}
                    </>
                  )}
                </dl>
              </motion.section>
            )}
          </div>

          {/* SIDEBAR (~37%) */}
          <aside className="min-w-0 space-y-5 lg:sticky lg:top-24">
            {/* 1. Deadline Card */}
            <motion.section
              {...cardMotion(1)}
              aria-labelledby="deadline-card-heading"
              className="rounded-[24px] bg-gradient-to-br from-[#123B2A] to-[#0C261B] p-6 text-white shadow-[0_18px_38px_-14px_rgba(12,38,27,0.55)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="deadline-card-heading"
                  className={
                    deadlineInfo.closingSoon
                      ? 'inline-flex items-center gap-1.5 rounded-full bg-[#F5A623] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#123B2A]'
                      : 'text-xs font-extrabold uppercase tracking-wider text-[#FAF8F0]'
                  }
                >
                  {deadlineInfo.closingSoon ? 'CLOSING SOON' : 'Deadline'}
                </h2>
                <Calendar
                  className="h-4 w-4 text-[#F5A623]"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-4">
                {deadlineInfo.mode === 'closed' ? (
                  <p className="font-display text-4xl font-extrabold text-[#FEF0D1]">
                    Closed
                  </p>
                ) : deadlineInfo.mode === 'open_all_year' ? (
                  <p className="font-display text-3xl font-extrabold text-[#FEF0D1] sm:text-4xl">
                    Open all year
                  </p>
                ) : (
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-5xl font-extrabold text-[#FEF0D1] tabular-nums">
                      {animatedDays}
                    </span>
                    <span className="text-sm font-bold text-[#FAF8F0]">
                      {deadlineInfo.daysLeft === 0
                        ? 'Due today'
                        : deadlineInfo.daysLeft === 1
                          ? 'day left'
                          : 'days left'}
                    </span>
                  </div>
                )}

                {deadlineInfo.formattedDate && (
                  <p className="mt-1.5 text-xs font-medium text-[#FAF8F0]">
                    {deadlineInfo.mode === 'open_all_year'
                      ? `Schedule: ${deadlineInfo.formattedDate}`
                      : `Last date: ${deadlineInfo.formattedDate}`}
                  </p>
                )}
              </div>

              <div className="no-print mt-5 space-y-3">
                {hasValidApplyUrl ? (
                  <a
                    href={officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ss-cta-pulse flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[16px] bg-[#F5A623] px-5 py-3 text-sm font-extrabold text-[#123B2A] shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#FEF0D1]"
                  >
                    <span>Apply on official site</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="flex min-h-[48px] w-full cursor-not-allowed items-center justify-center rounded-[16px] bg-white/15 px-5 py-3 text-sm font-bold text-white/65"
                  >
                    Official link unavailable
                  </button>
                )}

                {deadlineInfo.mode !== 'closed' && (
                  <button
                    type="button"
                    onClick={handleRemindMe}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[14px] border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-white/20 cursor-pointer"
                  >
                    {reminderSaved ? (
                      <BellRing className="h-4 w-4 text-[#F5A623]" aria-hidden="true" />
                    ) : (
                      <Bell className="h-4 w-4 text-[#F5A623]" aria-hidden="true" />
                    )}
                    <span>
                      {reminderSaved
                        ? 'Reminder saved (download .ics again)'
                        : 'Remind me 7 days before'}
                    </span>
                  </button>
                )}
              </div>
            </motion.section>

            {/* 2. "Source and trust" Card */}
            <motion.section
              {...cardMotion(2)}
              aria-labelledby="source-trust-heading"
              className="rounded-[22px] border border-[#E5DEC9] bg-white p-5 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-5 w-5 text-[#198754] dark:text-[#75B9B3]"
                  aria-hidden="true"
                />
                <h2
                  id="source-trust-heading"
                  className="font-display text-base font-extrabold text-[#123B2A] dark:text-[#FAF8F0]"
                >
                  Source and trust
                </h2>
              </div>

              <dl className="mt-3.5 space-y-2.5 text-xs">
                <div>
                  <dt className="font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                    Official source
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#123B2A] dark:text-white">
                    {opportunity.sourceName || opportunity.officialSource}
                    {sourceDomain && (
                      <span className="ml-1.5 font-medium text-[#355E4B] dark:text-[#FAF8F0]/75">
                        ({sourceDomain})
                      </span>
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                    Last verified
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#123B2A] tabular-nums dark:text-white">
                    Last verified: {verifiedInfo.label}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                    Verification status
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#123B2A] dark:text-white">
                    {opportunity.sourceTrustStatus || 'Verified Official'}
                  </dd>
                </div>
              </dl>

              {verifiedInfo.isStaleOver90Days && (
                <div
                  role="note"
                  className="mt-3.5 flex items-start gap-2 rounded-[14px] border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span>May be out of date, check the official site</span>
                </div>
              )}

              <div className="no-print mt-4 border-t border-[#E5DEC9] pt-3.5 dark:border-[#75B9B3]/20">
                <button
                  type="button"
                  disabled={reportSubmitting || reportSubmitted}
                  onClick={handleReportOutdated}
                  className={[
                    'inline-flex items-center gap-1.5 text-xs font-bold underline-offset-4 transition-colors cursor-pointer',
                    reportSubmitted
                      ? 'text-emerald-700 dark:text-emerald-400 cursor-default'
                      : 'text-[#355E4B] underline hover:text-[#123B2A] dark:text-[#75B9B3]',
                  ].join(' ')}
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {reportSubmitted
                      ? 'Outdated info reported — Admin notified'
                      : reportSubmitting
                        ? 'Submitting report...'
                        : 'Report outdated info'}
                  </span>
                </button>
              </div>
            </motion.section>

            {/* 3. Disclaimer Card (Soft coral tint) */}
            <motion.section
              {...cardMotion(3)}
              aria-label="Independent guide notice"
              className="rounded-[20px] border border-[#F3A69A]/70 bg-[#FDEAE7]/65 p-4 text-xs leading-relaxed font-medium text-[#123B2A] dark:border-[#F3A69A]/30 dark:bg-[#0C261B]/65 dark:text-[#FAF8F0]"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#123B2A] dark:text-[#F3A69A]"
                  aria-hidden="true"
                />
                <p>
                  SchemeSaathi is an independent guide, not a government website.
                  Official schemes never ask for money to apply. Always verify
                  details on the official portal.
                </p>
              </div>
            </motion.section>

            {/* 4. Optional Help-Centre CTA */}
            <motion.div {...cardMotion(4)} className="no-print">
              <a
                href="https://locator.csccloud.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[18px] border border-[#E5DEC9] bg-[#E8F5EE]/75 px-4 py-3 text-xs font-bold text-[#123B2A] transition-all hover:-translate-y-0.5 hover:bg-[#E8F5EE]"
              >
                <span>Need help applying? Find a help centre near you</span>
                <ExternalLink
                  className="h-4 w-4 shrink-0 text-[#198754]"
                  aria-hidden="true"
                />
              </a>
            </motion.div>
          </aside>
        </div>
      </main>

      {/* Mobile Sticky Apply Bottom Bar */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#F5A623]/40 bg-[#0C261B]/95 px-4 py-2.5 text-white backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FEF0D1] tabular-nums">
              {mobileDeadlineBadge}
            </p>
            <p className="truncate text-xs font-semibold text-white">
              {localized.title}
            </p>
          </div>
          {hasValidApplyUrl ? (
            <a
              href={officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-[14px] bg-[#F5A623] px-4 py-2 text-xs font-extrabold text-[#123B2A] shadow-sm hover:bg-[#FEF0D1]"
            >
              <span>Apply on official site</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex min-h-[42px] shrink-0 cursor-not-allowed items-center rounded-[14px] bg-white/15 px-4 py-2 text-xs font-bold text-white/60"
            >
              Link unavailable
            </button>
          )}
        </div>
      </div>

      <StickyCompareBar
        bottomClassName="bottom-[72px] lg:bottom-3"
        onOpenCompare={() => setCompareOpen(true)}
      />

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
