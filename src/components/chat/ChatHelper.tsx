import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Flag,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { usePortal } from '../../context/PortalContext';
import { SUPPORTED_LANGUAGES } from '../../i18n';
import {
  askSaathiAssistantStream,
  submitSaathiFeedback,
  type AssistantSourceCard,
} from '../../services/assistantService';
import { fetchRecommendedOpportunities } from '../../services/opportunityService';
import {
  INDIA_STATES,
  INDIA_UNION_TERRITORIES,
  INITIAL_USER_PROFILE,
  type HighestQualification,
  type OpportunityRecord,
  type OpportunityType,
  type SocialCategory,
  type UserProfileData,
} from '../../types/portal';
import { getLocalizedOpportunityText } from '../../utils/opportunityHelpers';
import VoiceSearchButton from '../common/VoiceSearchButton';

type ChatStep =
  | 'role'
  | 'state'
  | 'qualification'
  | 'category'
  | 'track'
  | 'loading'
  | 'done';

type ChatMode = 'guided' | 'ask';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  kind?: 'guided' | 'ai' | 'documents';
  questionForFeedback?: string;
  sources?: AssistantSourceCard[];
  feedbackSent?: 'up' | 'down' | 'report';
  isStreaming?: boolean;
}

interface PersistedChatState {
  step: ChatStep;
  mode: ChatMode;
  selectedTrack: OpportunityType;
  draftProfile: UserProfileData;
  messages: ChatMessage[];
  matches: OpportunityRecord[];
}

const CHAT_STORAGE_KEY = 'schemesaathi_saathi_chat_v1';
const ALL_REGIONS = [...INDIA_STATES, ...INDIA_UNION_TERRITORIES];

const POPULAR_STATES = [
  'Maharashtra',
  'Madhya Pradesh',
  'Uttar Pradesh',
  'Tamil Nadu',
  'Karnataka',
  'Delhi (NCT of Delhi)',
];

const QUICK_QUALIFICATIONS: Array<{
  label: string;
  value: HighestQualification;
}> = [
  { label: '10th Pass', value: '10th Pass (Secondary)' },
  { label: '12th Pass', value: '12th Pass (Higher Secondary)' },
  { label: 'ITI', value: 'ITI / Vocational Certificate' },
  { label: 'Diploma', value: 'Diploma' },
  { label: 'UG (Pursuing)', value: 'Undergraduate (Pursuing)' },
  { label: 'UG (Completed)', value: 'Undergraduate (Completed)' },
  { label: 'PG (Pursuing)', value: 'Postgraduate (Pursuing)' },
];

const CATEGORIES: Array<{ label: string; value: SocialCategory }> = [
  { label: 'General', value: 'General' },
  { label: 'OBC', value: 'OBC' },
  { label: 'SC', value: 'SC' },
  { label: 'ST', value: 'ST' },
  { label: 'EWS', value: 'EWS' },
];

function matchRegionInput(raw: string): string {
  const needle = raw.trim().toLowerCase();
  if (!needle) return '';
  if (needle.includes('delhi')) return 'Delhi (NCT of Delhi)';
  const exact = ALL_REGIONS.find((r) => r.toLowerCase() === needle);
  if (exact) return exact;
  const partial = ALL_REGIONS.find((r) => r.toLowerCase().includes(needle));
  return partial ?? raw.trim();
}

function loadSavedChatState(
  initialProfile: UserProfileData,
  greetingText: string,
): PersistedChatState {
  const fallback: PersistedChatState = {
    step: 'role',
    mode: 'guided',
    selectedTrack: 'all',
    draftProfile: {
      ...INITIAL_USER_PROFILE,
      ...initialProfile,
      age: initialProfile.age || '20',
    },
    messages: [
      { id: 'init-role', sender: 'bot', text: greetingText, kind: 'guided' },
    ],
    matches: [],
  };

  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedChatState>;
    const cleanMessages = Array.isArray(parsed.messages)
      ? parsed.messages
          .filter((m) => m && typeof m.text === 'string' && m.text.trim())
          .map((m) => ({ ...m, isStreaming: false }))
      : [];
    if (cleanMessages.length === 0) return fallback;

    return {
      step:
        parsed.step && parsed.step !== 'loading' ? parsed.step : 'role',
      mode: parsed.mode === 'ask' ? 'ask' : 'guided',
      selectedTrack: parsed.selectedTrack ?? 'all',
      draftProfile: parsed.draftProfile
        ? { ...fallback.draftProfile, ...parsed.draftProfile }
        : fallback.draftProfile,
      messages: cleanMessages.slice(-40),
      matches: Array.isArray(parsed.matches) ? parsed.matches.slice(0, 3) : [],
    };
  } catch {
    return fallback;
  }
}

export default function ChatHelper() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const {
    profileData,
    setProfileData,
    setOpportunityType,
    compareOpportunities,
  } = usePortal();

  const initialStateRef = useRef<PersistedChatState | null>(null);
  if (!initialStateRef.current) {
    initialStateRef.current = loadSavedChatState(profileData, t('chat.qRole'));
  }

  const [isOpen, setIsOpen] = useState(false);
  const [chatMode, setChatMode] = useState<ChatMode>(
    initialStateRef.current.mode,
  );
  const [step, setStep] = useState<ChatStep>(initialStateRef.current.step);
  const [isTyping, setIsTyping] = useState(false);
  const [isStreamingAi, setIsStreamingAi] = useState(false);
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(
    initialStateRef.current.messages,
  );
  const [draftProfile, setDraftProfile] = useState<UserProfileData>(
    initialStateRef.current.draftProfile,
  );
  const [selectedTrack, setSelectedTrack] = useState<OpportunityType>(
    initialStateRef.current.selectedTrack,
  );
  const [matches, setMatches] = useState<OpportunityRecord[]>(
    initialStateRef.current.matches,
  );

  const panelRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const streamAbortRef = useRef<AbortController | null>(null);

  // Persist conversation state locally
  useEffect(() => {
    try {
      const payload: PersistedChatState = {
        step: step === 'loading' ? 'done' : step,
        mode: chatMode,
        selectedTrack,
        draftProfile,
        messages: messages
          .filter((m) => !m.isStreaming || m.text.trim().length > 0)
          .slice(-40),
        matches: matches.slice(0, 3),
      };
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [step, chatMode, selectedTrack, draftProfile, messages, matches]);

  // Smooth scroll while open
  useEffect(() => {
    if (!isOpen) return;
    scrollEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [messages, isTyping, matches, isOpen, prefersReducedMotion]);

  // Keep initial greeting localized when at initial single-message state
  useEffect(() => {
    const nextGreeting = t('chat.qRole');
    setMessages((prev) => {
      if (
        prev.length === 1 &&
        prev[0].id === 'init-role' &&
        prev[0].text !== nextGreeting
      ) {
        return [
          {
            id: 'init-role',
            sender: 'bot',
            text: nextGreeting,
            kind: 'guided',
          },
        ];
      }
      return prev;
    });
  }, [i18n.language, t]);

  // Allow inline homepage CTA cards to open the live assistant drawer
  useEffect(() => {
    const handleExternalOpen = () => {
      setIsOpen(true);
    };
    window.addEventListener('schemesaathi:open-chat', handleExternalOpen);
    return () => {
      window.removeEventListener('schemesaathi:open-chat', handleExternalOpen);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      streamAbortRef.current?.abort();
    };
  }, []);

  const handleClosePanel = useCallback(() => {
    setIsOpen(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, []);

  // Keyboard accessibility: Esc to close + focus trap inside panel while open
  useEffect(() => {
    if (!isOpen) return;

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClosePanel();
        return;
      }

      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);

      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || !panelRef.current.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !panelRef.current.contains(document.activeElement)
      ) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleClosePanel]);

  const queueBotTurn = (nextStep: ChatStep, text: string) => {
    setIsTyping(true);
    const id = window.setTimeout(() => {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}-${Math.random()}`,
          sender: 'bot',
          text,
          kind: 'guided',
        },
      ]);
      setStep(nextStep);
    }, prefersReducedMotion ? 50 : 380);
    timersRef.current.push(id);
  };

  const pushUserMessage = (text: string) => {
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}-${Math.random()}`, sender: 'user', text },
    ]);
  };

  const handleStartOver = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    streamAbortRef.current?.abort();
    setIsTyping(false);
    setIsStreamingAi(false);
    setChatMode('guided');
    setStep('role');
    setMatches([]);
    setInputText('');
    const resetProfile: UserProfileData = {
      ...INITIAL_USER_PROFILE,
      age: profileData.age || '20',
    };
    setDraftProfile(resetProfile);
    setMessages([
      {
        id: 'init-role',
        sender: 'bot',
        text: t('chat.qRole'),
        kind: 'guided',
      },
    ]);
    try {
      localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const runBackendMatching = async (
    track: OpportunityType,
    profileForMatch: UserProfileData,
  ) => {
    setStep('loading');
    setIsTyping(true);
    setMessages((prev) => [
      ...prev,
      {
        id: `bot-finding-${Date.now()}`,
        sender: 'bot',
        text: t('chat.finding'),
        kind: 'guided',
      },
    ]);

    try {
      const res = await fetchRecommendedOpportunities({
        opportunityType: track,
        profileData: profileForMatch,
      });

      const topThree = res.opportunities.slice(0, 3);
      setMatches(topThree);
      setIsTyping(false);
      setStep('done');
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-res-${Date.now()}`,
          sender: 'bot',
          text:
            topThree.length > 0
              ? t('chat.resultsHeader')
              : t('chat.noResults'),
          kind: 'guided',
        },
      ]);
    } catch {
      setIsTyping(false);
      setMatches([]);
      setStep('done');
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-err-${Date.now()}`,
          sender: 'bot',
          text: t('chat.noResults'),
          kind: 'guided',
        },
      ]);
    }
  };

  const handleAskAiQuestion = async (rawQuestion: string) => {
    const cleanQuestion = rawQuestion.trim();
    if (!cleanQuestion || isStreamingAi) return;

    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;

    setChatMode('ask');
    pushUserMessage(cleanQuestion);
    setIsTyping(true);
    setIsStreamingAi(true);

    const aiMsgId = `ai-${Date.now()}-${Math.random()}`;
    let hasCreatedBubble = false;

    const ensureAiBubble = (initialChunk: string) => {
      if (!hasCreatedBubble) {
        hasCreatedBubble = true;
        setIsTyping(false);
        setMessages((prev) => [
          ...prev,
          {
            id: aiMsgId,
            sender: 'bot',
            text: initialChunk,
            kind: 'ai',
            questionForFeedback: cleanQuestion,
            isStreaming: true,
          },
        ]);
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId ? { ...m, text: m.text + initialChunk } : m,
          ),
        );
      }
    };

    try {
      await askSaathiAssistantStream({
        question: cleanQuestion,
        language: i18n.language,
        savedState: draftProfile.state || profileData.state,
        savedCategory:
          draftProfile.socialCategory || profileData.socialCategory,
        signal: controller.signal,
        onChunk: (tokenText) => {
          ensureAiBubble(tokenText);
        },
        onSources: (sources) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId
                ? { ...m, sources, isStreaming: false }
                : m,
            ),
          );
        },
        onError: (errMsg) => {
          setIsTyping(false);
          if (!hasCreatedBubble) {
            hasCreatedBubble = true;
            setMessages((prev) => [
              ...prev,
              {
                id: aiMsgId,
                sender: 'bot',
                text: errMsg,
                kind: 'ai',
                questionForFeedback: cleanQuestion,
                isStreaming: false,
              },
            ]);
          } else {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? { ...m, text: `${m.text}\n${errMsg}`, isStreaming: false }
                  : m,
              ),
            );
          }
        },
      });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setIsTyping(false);
        ensureAiBubble(
          'Unable to reach Saathi Assistant right now. Please verify details on the official portal.',
        );
      }
    } finally {
      setIsTyping(false);
      setIsStreamingAi(false);
      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false } : m)),
      );
    }
  };

  const handleFeedbackAction = async (
    msg: ChatMessage,
    rating: 'up' | 'down' | 'report',
  ) => {
    if (msg.feedbackSent) return;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id ? { ...m, feedbackSent: rating } : m,
      ),
    );
    try {
      await submitSaathiFeedback({
        rating,
        question: msg.questionForFeedback || 'User question',
        answer: msg.text,
        sources: msg.sources ?? [],
        reason:
          rating === 'report'
            ? 'User reported wrong/outdated scheme details.'
            : undefined,
        language: i18n.language,
      });
      toast.success(
        rating === 'report'
          ? t('chat.reported')
          : t('chat.thanksFeedback'),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to submit feedback.',
      );
    }
  };

  const handlePickRole = (roleLabel: string, defaultAge: string) => {
    setChatMode('guided');
    pushUserMessage(roleLabel);
    setDraftProfile((prev) => ({
      ...prev,
      age: prev.age || defaultAge,
    }));
    queueBotTurn('state', t('chat.qState'));
  };

  const handlePickState = (rawState: string) => {
    const resolvedState = matchRegionInput(rawState);
    if (!resolvedState) return;
    pushUserMessage(resolvedState);
    setDraftProfile((prev) => ({
      ...prev,
      state: resolvedState,
    }));
    queueBotTurn('qualification', t('chat.qQualification'));
  };

  const handlePickQualification = (
    label: string,
    val: HighestQualification,
  ) => {
    pushUserMessage(label);
    setDraftProfile((prev) => ({
      ...prev,
      highestQualification: val,
    }));
    queueBotTurn('category', t('chat.qCategory'));
  };

  const handlePickCategory = (label: string, val: SocialCategory) => {
    pushUserMessage(label);
    setDraftProfile((prev) => ({
      ...prev,
      socialCategory: val,
    }));
    queueBotTurn('track', t('chat.qTrack'));
  };

  const handlePickTrack = (label: string, track: OpportunityType) => {
    pushUserMessage(label);
    setSelectedTrack(track);
    const completedProfile: UserProfileData = {
      ...draftProfile,
      age: draftProfile.age || '20',
    };
    setProfileData(completedProfile);
    setOpportunityType(track);
    void runBackendMatching(track, completedProfile);
  };

  const handleShowDocuments = () => {
    if (matches.length === 0) {
      void handleAskAiQuestion(
        'What documents are commonly needed for government scholarships and schemes?',
      );
      return;
    }

    pushUserMessage(t('chat.showDocuments'));
    const lines = matches.map((m) => {
      const docs =
        m.requiredDocuments && m.requiredDocuments.length > 0
          ? m.requiredDocuments.slice(0, 4).join(', ')
          : 'Aadhaar Card, Marksheets, Bank Passbook';
      return `• ${getLocalizedOpportunityText(m, i18n.language).title}: ${docs}`;
    });
    setMessages((prev) => [
      ...prev,
      {
        id: `docs-${Date.now()}`,
        sender: 'bot',
        text: `${t('chat.documentsReplyHeader')}\n${lines.join('\n')}`,
        kind: 'documents',
      },
    ]);
  };

  const handleTextSubmit = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isTyping || isStreamingAi) return;
    setInputText('');
    const lower = trimmed.toLowerCase();

    // Free-form questions OR Ask mode OR post-guided chat always route to Ask AI (RAG)
    const isLikelyQuestion =
      chatMode === 'ask' ||
      step === 'done' ||
      trimmed.includes('?') ||
      trimmed.split(/\s+/).length >= 4 ||
      /\b(what|when|how|which|who|where|eligib|document|deadline|stipend|amount|benefit|scholarship|scheme|intern|apprentice)\b/i.test(
        lower,
      );

    if (isLikelyQuestion && step !== 'state') {
      void handleAskAiQuestion(trimmed);
      return;
    }

    if (step === 'role') {
      if (lower.includes('grad')) {
        handlePickRole(t('chat.roles.graduate'), '22');
      } else if (lower.includes('job') || lower.includes('work')) {
        handlePickRole(t('chat.roles.jobSeeker'), '23');
      } else if (lower.includes('stud')) {
        handlePickRole(t('chat.roles.student'), '19');
      } else {
        void handleAskAiQuestion(trimmed);
      }
      return;
    }

    if (step === 'state') {
      handlePickState(trimmed);
      return;
    }

    if (step === 'qualification') {
      const found = QUICK_QUALIFICATIONS.find(
        (q) =>
          q.label.toLowerCase().includes(lower) ||
          q.value.toLowerCase().includes(lower),
      );
      if (found) {
        handlePickQualification(found.label, found.value);
      } else {
        void handleAskAiQuestion(trimmed);
      }
      return;
    }

    if (step === 'category') {
      if (lower.includes('skip') || lower.includes('छोड़')) {
        handlePickCategory(t('chat.skip'), '');
        return;
      }
      const found = CATEGORIES.find((c) =>
        lower.includes(c.value.toLowerCase()),
      );
      if (found) {
        handlePickCategory(found.label, found.value);
      } else {
        void handleAskAiQuestion(trimmed);
      }
      return;
    }

    if (step === 'track') {
      if (lower.includes('schol') || lower.includes('छात्र')) {
        handlePickTrack(t('tracks.scholarships.title'), 'scholarships');
      } else if (lower.includes('intern') || lower.includes('इंटर्न')) {
        handlePickTrack(t('tracks.internships.title'), 'internships');
      } else if (lower.includes('appren') || lower.includes('अप्रेंट')) {
        handlePickTrack(t('tracks.apprenticeships.title'), 'apprenticeships');
      } else if (lower.includes('scheme') || lower.includes('योज')) {
        handlePickTrack(t('tracks.schemes.title'), 'schemes');
      } else {
        handlePickTrack(t('tracks.all'), 'all');
      }
      return;
    }

    void handleAskAiQuestion(trimmed);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleTextSubmit(inputText);
  };

  const handleOpenFullMatches = () => {
    setIsOpen(false);
    navigate(`/recommendations?type=${encodeURIComponent(selectedTrack)}`, {
      state: {
        opportunityType: selectedTrack,
        profileData: draftProfile,
      },
    });
  };

  const hasCompareBar = compareOpportunities.length > 0;
  const isDetailPage = location.pathname.startsWith('/opportunity/');
  const fabBottomClass = isDetailPage
    ? hasCompareBar
      ? 'bottom-36 lg:bottom-20'
      : 'bottom-20 lg:bottom-5'
    : hasCompareBar
      ? 'bottom-20 sm:bottom-20'
      : 'bottom-5';

  return (
    <>
      <div
        className={`no-print fixed right-4 z-40 sm:right-6 ${fabBottomClass}`}
      >
        <AnimatePresence>
          {isOpen && (
            <motion.section
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label={t('chat.title')}
              initial={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: 18, scale: 0.96 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 16, scale: 0.96 }
              }
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white shadow-[0_28px_60px_-14px_rgba(18,59,42,0.45)] sm:static sm:mb-3 sm:h-[600px] sm:max-h-[82vh] sm:w-[400px] sm:rounded-[22px] sm:border sm:border-[#E5DEC9] dark:bg-[#123B2A] dark:sm:border-[#75B9B3]/35"
            >
              {/* Forest Green Header */}
              <div className="bg-gradient-to-r from-[#123B2A] to-[#0C261B] px-4 py-3 text-white">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#198754] text-sm font-extrabold text-white shadow-xs ring-1 ring-white/20">
                      S
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2 className="font-display truncate text-sm font-extrabold leading-tight">
                          {t('chat.title')}
                        </h2>
                        <span
                          aria-label={t('chat.online')}
                          title={t('chat.online')}
                          className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[#198754] ring-2 ring-[#75B9B3]/40"
                        />
                      </div>
                      <p className="truncate text-[11px] text-[#FAF8F0]/85">
                        {t('chat.subtitle')}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <label className="sr-only" htmlFor="saathi-chat-lang">
                      {t('nav.language')}
                    </label>
                    <select
                      id="saathi-chat-lang"
                      value={i18n.language}
                      onChange={(e) => void i18n.changeLanguage(e.target.value)}
                      aria-label={t('nav.language')}
                      className="h-7 rounded-[10px] border border-white/25 bg-white/15 px-1.5 text-[11px] font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#F5A623] cursor-pointer"
                    >
                      {SUPPORTED_LANGUAGES.map((lang) => (
                        <option
                          key={lang.code}
                          value={lang.code}
                          className="bg-[#123B2A] text-white"
                        >
                          {lang.nativeLabel}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleClosePanel}
                      aria-label={t('chat.close')}
                      title={t('chat.close')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#FAF8F0] hover:bg-white/15 hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Mode Switch: Guided Check vs Ask AI */}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div
                    role="tablist"
                    aria-label="Assistant mode"
                    className="inline-flex rounded-[12px] bg-black/25 p-0.5 text-[11px] font-bold"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={chatMode === 'guided'}
                      onClick={() => setChatMode('guided')}
                      className={`rounded-[10px] px-2.5 py-1 transition-colors cursor-pointer ${
                        chatMode === 'guided'
                          ? 'bg-[#198754] text-white'
                          : 'text-[#FAF8F0] hover:text-white'
                      }`}
                    >
                      {t('chat.modeGuided')}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={chatMode === 'ask'}
                      onClick={() => {
                        setChatMode('ask');
                        window.requestAnimationFrame(() =>
                          inputRef.current?.focus(),
                        );
                      }}
                      className={`inline-flex items-center gap-1 rounded-[10px] px-2.5 py-1 transition-colors cursor-pointer ${
                        chatMode === 'ask'
                          ? 'bg-[#FEF0D1] text-[#123B2A]'
                          : 'text-[#FAF8F0] hover:text-white'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>{t('chat.modeAsk')}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartOver}
                    title={t('chat.startOver')}
                    aria-label={t('chat.startOver')}
                    className="inline-flex items-center gap-1 rounded-[10px] px-2 py-1 text-[11px] font-bold text-[#FAF8F0] hover:bg-white/15 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>{t('chat.startOver')}</span>
                  </button>
                </div>
              </div>

              {/* Conversation Thread */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-[#FFF9EC] p-3.5 dark:bg-[#0C261B]">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={[
                      'flex flex-col',
                      msg.sender === 'user' ? 'items-end' : 'items-start',
                    ].join(' ')}
                  >
                    <div
                      className={[
                        'max-w-[88%] whitespace-pre-line rounded-[18px] px-3.5 py-2.5 text-xs leading-relaxed shadow-xs sm:text-[13px]',
                        msg.sender === 'user'
                          ? 'rounded-br-xs bg-[#198754] text-white'
                          : 'rounded-bl-xs border border-[#E5DEC9] bg-white font-medium text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]',
                      ].join(' ')}
                    >
                      {msg.text}
                    </div>

                    {/* Cited Source Cards & Feedback Actions on AI Messages */}
                    {msg.sender === 'bot' &&
                      msg.kind === 'ai' &&
                      !msg.isStreaming && (
                        <div className="mt-1.5 max-w-[88%] space-y-1.5">
                          {msg.sources && msg.sources.length > 0 && (
                            <div className="space-y-1">
                              {msg.sources.map((src) => (
                                <a
                                  key={`${msg.id}-${src.officialUrl}-${src.name}`}
                                  href={src.officialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center justify-between gap-2 rounded-[12px] border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-[11px] text-[#123B2A] transition-colors hover:border-[#198754] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-white"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-bold text-[#123B2A] dark:text-[#E8F5EE]">
                                      {src.name}
                                    </p>
                                    <p className="text-[10px] text-[#355E4B] dark:text-[#75B9B3]/80">
                                      {t('chat.lastVerified')}:{' '}
                                      {src.lastVerifiedDate}
                                    </p>
                                  </div>
                                  <ExternalLink
                                    className="h-3.5 w-3.5 shrink-0 text-[#198754] dark:text-[#75B9B3]"
                                    aria-hidden="true"
                                  />
                                </a>
                              ))}
                            </div>
                          )}

                          {/* Feedback Bar: Thumbs Up / Thumbs Down / Report Wrong Info */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              disabled={Boolean(msg.feedbackSent)}
                              onClick={() => handleFeedbackAction(msg, 'up')}
                              aria-label={t('chat.helpful')}
                              title={t('chat.helpful')}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                msg.feedbackSent === 'up'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-[#E5DEC9] bg-white text-[#355E4B] hover:border-[#198754] hover:text-[#123B2A] disabled:opacity-50 dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]'
                              }`}
                            >
                              {msg.feedbackSent === 'up' ? (
                                <Check className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{t('chat.helpful')}</span>
                            </button>

                            <button
                              type="button"
                              disabled={Boolean(msg.feedbackSent)}
                              onClick={() => handleFeedbackAction(msg, 'down')}
                              aria-label={t('chat.notHelpful')}
                              title={t('chat.notHelpful')}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                msg.feedbackSent === 'down'
                                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                                  : 'border-[#E5DEC9] bg-white text-[#355E4B] hover:border-[#198754] hover:text-[#123B2A] disabled:opacity-50 dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]'
                              }`}
                            >
                              <ThumbsDown className="h-3 w-3" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              disabled={Boolean(msg.feedbackSent)}
                              onClick={() => handleFeedbackAction(msg, 'report')}
                              aria-label={t('chat.reportWrong')}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                msg.feedbackSent === 'report'
                                  ? 'border-rose-300 bg-rose-50 text-rose-800'
                                  : 'border-[#E5DEC9] bg-white text-[#355E4B] hover:border-[#123B2A] disabled:opacity-50 dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#F3A69A]'
                              }`}
                            >
                              <Flag className="h-3 w-3" aria-hidden="true" />
                              <span>
                                {msg.feedbackSent === 'report'
                                  ? t('chat.reported')
                                  : t('chat.reportWrong')}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                  </div>
                ))}

                {/* Interactive Guided Step Buttons */}
                {chatMode === 'guided' && !isTyping && step === 'state' && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {POPULAR_STATES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handlePickState(st)}
                        className="rounded-full border border-[#198754]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:bg-[#E8F5EE] cursor-pointer"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}

                {chatMode === 'guided' &&
                  !isTyping &&
                  step === 'qualification' && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {QUICK_QUALIFICATIONS.map((q) => (
                        <button
                          key={q.value}
                          type="button"
                          onClick={() =>
                            handlePickQualification(q.label, q.value)
                          }
                          className="rounded-full border border-[#198754]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:bg-[#E8F5EE] cursor-pointer"
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  )}

                {chatMode === 'guided' && !isTyping && step === 'category' && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => handlePickCategory(cat.label, cat.value)}
                        className="rounded-full border border-[#198754]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:bg-[#E8F5EE] cursor-pointer"
                      >
                        {cat.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handlePickCategory(t('chat.skip'), '')}
                      className="rounded-full border border-[#355E4B]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#355E4B] hover:bg-[#FAF8F0] cursor-pointer"
                    >
                      {t('chat.skip')}
                    </button>
                  </div>
                )}

                {chatMode === 'guided' && !isTyping && step === 'track' && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(
                      [
                        ['schemes', t('tracks.schemes.title')],
                        ['scholarships', t('tracks.scholarships.title')],
                        ['internships', t('tracks.internships.title')],
                        ['apprenticeships', t('tracks.apprenticeships.title')],
                        ['all', t('tracks.all')],
                      ] as const
                    ).map(([trackKey, trackLabel]) => (
                      <button
                        key={trackKey}
                        type="button"
                        onClick={() => handlePickTrack(trackLabel, trackKey)}
                        className="rounded-full border border-[#198754]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:bg-[#E8F5EE] cursor-pointer"
                      >
                        {trackLabel}
                      </button>
                    ))}
                  </div>
                )}

                {/* Animated Typing Indicator */}
                {isTyping && (
                  <div className="flex justify-start">
                    <div
                      aria-label="Saathi Assistant is typing"
                      className="inline-flex items-center gap-1 rounded-[16px] rounded-bl-xs border border-[#E5DEC9] bg-white px-3.5 py-2.5"
                    >
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#198754]" />
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#198754]"
                        style={{ animationDelay: '0.15s' }}
                      />
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#198754]"
                        style={{ animationDelay: '0.3s' }}
                      />
                    </div>
                  </div>
                )}

                {/* Top 3 Guided Match Cards (Name, Match %, Deadline, View details & Open full matches) */}
                {step === 'done' && matches.length > 0 && (
                  <div className="space-y-2.5 pt-1">
                    {matches.map((item) => {
                      const localized = getLocalizedOpportunityText(
                        item,
                        i18n.language,
                      );
                      const pct = Math.round(
                        item.matchScore ?? item.relevanceScore ?? 0,
                      );
                      return (
                        <div
                          key={item.id}
                          className="rounded-[16px] border border-[#E5DEC9] bg-white p-3 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="rounded-full bg-[#E8F5EE] px-2 py-0.5 text-[10px] font-bold text-[#123B2A]">
                              {item.category}
                            </span>
                            <span className="rounded-full bg-[#FEF0D1] px-2 py-0.5 text-[10px] font-extrabold text-[#123B2A] dark:text-[#123B2A]">
                              {t('chat.matchPct', { pct })}
                            </span>
                          </div>
                          <h3 className="mt-1.5 font-display text-xs font-extrabold text-[#123B2A] dark:text-white">
                            {localized.title}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-[#355E4B] dark:text-[#FAF8F0]/80">
                            {item.stipendOrBenefit}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false);
                                navigate(
                                  `/opportunity/${encodeURIComponent(item.id)}`,
                                  { state: { opportunity: item } },
                                );
                              }}
                              className="rounded-[10px] bg-[#198754] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#146C43] cursor-pointer"
                            >
                              {t('chat.viewDetails')}
                            </button>
                            <span className="truncate text-[10px] font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
                              {item.applicationDeadline}
                            </span>
                          </div>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={handleOpenFullMatches}
                      className="flex w-full items-center justify-center gap-1.5 rounded-[14px] bg-[#198754] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#146C43] cursor-pointer"
                    >
                      <span>{t('chat.openFullMatches')}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>

              {/* Fixed Safety & Privacy Note */}
              <div className="border-t border-[#E5DEC9] bg-[#FAF8F0] px-3 py-2 text-[11px] text-[#123B2A] dark:border-[#75B9B3]/20 dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                <div className="flex items-start gap-1.5 font-semibold">
                  <ShieldAlert
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F5A623]"
                    aria-hidden="true"
                  />
                  <p>{t('chat.fixedNotice')}</p>
                </div>
                <p className="mt-0.5 pl-5 text-[10px] text-[#355E4B] dark:text-[#FAF8F0]/75">
                  {t('chat.privacyNote')}
                </p>
              </div>

              {/* Quick-Reply Chips Above Input */}
              <div
                aria-label="Quick actions"
                className="flex items-center gap-1.5 overflow-x-auto border-t border-[#E5DEC9]/70 bg-white px-3 py-2 dark:border-[#75B9B3]/15 dark:bg-[#123B2A]"
              >
                {step === 'role' && !isTyping && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handlePickRole(t('chat.roles.student'), '19')
                      }
                      className="shrink-0 rounded-full border border-[#198754]/30 bg-[#FAF8F0] px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:bg-[#E8F5EE] cursor-pointer"
                    >
                      {t('chat.roles.student')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handlePickRole(t('chat.roles.graduate'), '22')
                      }
                      className="shrink-0 rounded-full border border-[#198754]/30 bg-[#FAF8F0] px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:bg-[#E8F5EE] cursor-pointer"
                    >
                      {t('chat.roles.graduate')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handlePickRole(t('chat.roles.jobSeeker'), '24')
                      }
                      className="shrink-0 rounded-full border border-[#198754]/30 bg-[#FAF8F0] px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:bg-[#E8F5EE] cursor-pointer"
                    >
                      {t('chat.roles.jobSeeker')}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleShowDocuments}
                  disabled={isStreamingAi}
                  className="shrink-0 rounded-full border border-[#E5DEC9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:border-[#198754] hover:bg-[#E8F5EE] disabled:opacity-50 cursor-pointer dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                >
                  {t('chat.showDocuments')}
                </button>

                <button
                  type="button"
                  onClick={handleOpenFullMatches}
                  className="shrink-0 rounded-full border border-[#E5DEC9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:border-[#198754] hover:bg-[#E8F5EE] cursor-pointer dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                >
                  {t('chat.openFullMatches')}
                </button>

                <button
                  type="button"
                  onClick={handleStartOver}
                  className="shrink-0 rounded-full border border-[#E5DEC9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#123B2A] hover:bg-[#FDEAE7] cursor-pointer dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-[#F3A69A]"
                >
                  {t('chat.startOver')}
                </button>
              </div>

              {/* Input Row + Mic + Send */}
              <form
                onSubmit={handleFormSubmit}
                className="flex items-center gap-2 border-t border-[#E5DEC9] bg-white px-3 py-2.5 dark:border-[#75B9B3]/20 dark:bg-[#123B2A]"
              >
                <VoiceSearchButton
                  size="sm"
                  onTranscript={(transcript) => handleTextSubmit(transcript)}
                />
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={500}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={step === 'loading' || isStreamingAi}
                  placeholder={
                    chatMode === 'ask' || step === 'done'
                      ? t('chat.askPlaceholder')
                      : t('chat.typeOrVoice')
                  }
                  aria-label={t('chat.askPlaceholder')}
                  className="h-9 flex-1 rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] px-3 text-xs text-[#123B2A] placeholder:text-[#355E4B]/65 focus:border-[#198754] focus:bg-white focus:outline-none dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                />
                <button
                  type="submit"
                  disabled={
                    !inputText.trim() || step === 'loading' || isStreamingAi
                  }
                  aria-label="Send message"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#198754] text-white transition-colors hover:bg-[#146C43] disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Floating Primary Green Chat Trigger ("S" + soft pulse) */}
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={isOpen ? t('chat.close') : t('chat.open')}
          className={[
            'ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#198754] text-lg font-extrabold text-white shadow-[0_14px_30px_-8px_rgba(18,59,42,0.45)] ring-2 ring-[#FFF9EC] transition-transform hover:scale-105 hover:bg-[#146C43] cursor-pointer',
            !isOpen ? 'ss-cta-pulse' : '',
          ].join(' ')}
        >
          {isOpen ? (
            <X className="h-6 w-6" aria-hidden="true" />
          ) : (
            <span aria-hidden="true" className="font-display tracking-tight">
              S
            </span>
          )}
        </button>
      </div>
    </>
  );
}
