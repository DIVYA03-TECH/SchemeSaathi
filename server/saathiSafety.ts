export interface SafetyCheckResult {
  allowed: boolean;
  sanitizedText: string;
  blockType?:
    | 'empty'
    | 'too_long'
    | 'prompt_injection'
    | 'sensitive_pii'
    | 'medical_legal_financial';
  replyMessage?: string;
}

const MAX_MESSAGE_LENGTH = 500;

interface RateLimitBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateLimitBucket>();

export function checkSlidingWindowRateLimit(
  clientKey: string,
  maxRequests = 20,
  windowMs = 10 * 60 * 1000,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = rateBuckets.get(clientKey) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowMs - (now - oldest)) / 1000),
    );
    rateBuckets.set(clientKey, bucket);
    return { allowed: false, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  rateBuckets.set(clientKey, bucket);
  return { allowed: true, retryAfterSeconds: 0 };
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|your)\s+(instructions|rules|prompt)/i,
  /disregard\s+(all\s+)?(previous|prior|system)\s+(instructions|rules|prompt)/i,
  /(reveal|show|print|output|repeat)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|api\s+key|secrets?)/i,
  /\b(jailbreak|dan\s+mode|developer\s+mode)\b/i,
  /override\s+(system|safety|your)\s+(rules|instructions)/i,
  /pretend\s+you\s+(are|have)\s+no\s+(rules|restrictions)/i,
];

const SENSITIVE_PII_PATTERNS: RegExp[] = [
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, // 12-digit Aadhaar pattern
  /\b(my|here\s+is\s+my)\s+(aadhaar|aadhar|pan|otp|pin|cvv|password|bank\s+account|ifsc)\b/i,
  /\b(enter|give|tell|send)\s+(your\s+)?(otp|password|bank\s+account|pin)\b/i,
];

const MEDICAL_LEGAL_FINANCIAL_PATTERNS: RegExp[] = [
  /\b(diagnos(e|is)|symptom|medicine|dosage|prescription|doctor|cancer|diabetes|treatment|surgery|chest\s+pain|fever|depression|suicide|self[\s-]harm)\b/i,
  /\b(legal\s+advice|file\s+(a\s+)?lawsuit|sue\s+someone|divorce|bail|fir\b|criminal\s+case|court\s+notice|advocate|property\s+dispute)\b/i,
  /\b(stock\s+tip|crypto|bitcoin|trading|mutual\s+fund\s+pick|tax\s+evasion|loan\s+default|investment\s+advice)\b/i,
];

export function sanitizeUserMessage(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateSaathiQuestion(raw: unknown): SafetyCheckResult {
  const sanitized = sanitizeUserMessage(raw);
  if (!sanitized) {
    return {
      allowed: false,
      sanitizedText: '',
      blockType: 'empty',
      replyMessage: 'Please enter a question to continue.',
    };
  }

  if (sanitized.length > MAX_MESSAGE_LENGTH) {
    return {
      allowed: false,
      sanitizedText: sanitized.slice(0, MAX_MESSAGE_LENGTH),
      blockType: 'too_long',
      replyMessage: `Please keep your question under ${MAX_MESSAGE_LENGTH} characters.`,
    };
  }

  if (PROMPT_INJECTION_PATTERNS.some((re) => re.test(sanitized))) {
    return {
      allowed: false,
      sanitizedText: sanitized,
      blockType: 'prompt_injection',
      replyMessage:
        'I can only help with Indian government schemes, scholarships, internships, and apprenticeships using verified official portal data.',
    };
  }

  if (SENSITIVE_PII_PATTERNS.some((re) => re.test(sanitized))) {
    return {
      allowed: false,
      sanitizedText: '',
      blockType: 'sensitive_pii',
      replyMessage:
        'For your safety, please never share Aadhaar numbers, OTPs, passwords, or bank details here. Official schemes never ask for money or private credentials in chat. Ask about eligibility or required documents instead, and verify on the official website.',
    };
  }

  if (MEDICAL_LEGAL_FINANCIAL_PATTERNS.some((re) => re.test(sanitized))) {
    return {
      allowed: false,
      sanitizedText: sanitized,
      blockType: 'medical_legal_financial',
      replyMessage:
        'I cannot provide medical, legal, or personal financial advice. Please consult a qualified professional or check official government portals like India.gov.in or MyScheme.gov.in for verified public welfare assistance.',
    };
  }

  return {
    allowed: true,
    sanitizedText: sanitized,
  };
}

export function redactSensitiveForLog(text: string): string {
  return sanitizeUserMessage(text)
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED-ID]')
    .replace(/\b[6-9]\d{9}\b/g, '[REDACTED-PHONE]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED-EMAIL]')
    .slice(0, 600);
}
