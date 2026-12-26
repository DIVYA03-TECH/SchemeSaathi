import { Mic, MicOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { getSpeechLocaleForLang } from '../../i18n';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  readonly length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

interface VoiceSearchButtonProps {
  onTranscript: (text: string) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export default function VoiceSearchButton({
  onTranscript,
  size = 'md',
  className = '',
}: VoiceSearchButtonProps) {
  const { t, i18n } = useTranslation();
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  if (!SpeechRecognitionCtor) {
    return null;
  }

  const handleToggle = () => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = getSpeechLocaleForLang(i18n.language);
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscript(transcript);
        }
        setIsListening(false);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        setIsListening(false);
        if (
          event.error === 'not-allowed' ||
          event.error === 'service-not-allowed'
        ) {
          toast.error(t('voice.denied'));
        } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
          toast.error(t('voice.error'));
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      toast.error(t('voice.error'));
    }
  };

  const dims = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isListening ? t('voice.listening') : t('voice.start')}
      title={isListening ? t('voice.listening') : t('voice.start')}
      aria-pressed={isListening}
      className={[
        'inline-flex shrink-0 items-center justify-center rounded-full border transition-all cursor-pointer',
        dims,
        isListening
          ? 'ss-cta-pulse border-[#198754] bg-[#198754] text-white ring-2 ring-[#F5A623]/60'
          : 'border-[#E5DEC9] bg-white text-[#123B2A] hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#FAF8F0]',
        className,
      ].join(' ')}
    >
      {isListening ? (
        <MicOff className="h-4 w-4 animate-pulse" aria-hidden="true" />
      ) : (
        <Mic className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
