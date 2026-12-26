import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { extractText, getDocumentProxy } from 'unpdf';
import {
  createExtractionJob,
  finishExtractionJob,
  getSourceById,
  updateSourceSyncState,
  upsertOpportunities,
  type UpsertOpportunityInput,
} from './store.ts';
import type {
  ExtractionJobRecord,
  NormalizedUserProfile,
  OpportunityKind,
  OpportunityStatus,
  OpportunityTypeFilter,
  SourceRecord,
  StoredOpportunity,
  VerificationStatus,
} from './types.ts';

const BOT_USER_AGENT =
  'IndiaSchemesIntelligencePortalBot/1.0 (+official-public-ingestion)';

const OFFICIAL_PORTAL_GUIDANCE: Record<OpportunityTypeFilter, string> = {
  scholarships:
    'National Scholarship Portal (scholarships.gov.in), Buddy4Study (buddy4study.com), Vidyasaarathi (vidyasaarathi.co.in), MP Scholarship Portal (scholarshipportal.mp.nic.in), AICTE Pragati/Saksham/Swanath (aicte-india.org), UGC Scholarships (ugc.gov.in), Ministry of Social Justice / Tribal Affairs (.gov.in)',
  internships:
    'AICTE Internship Portal (internship.aicte-india.org), Internshala (internshala.com/internships), Unstop (unstop.com/internships), PM Internship Scheme (pminternship.mca.gov.in), NITI Aayog Internship, Digital India / MeitY Internship',
  schemes:
    'myScheme (myscheme.gov.in), Skill India Digital Hub (skillindiadigital.gov.in), India.gov.in, Ministry of MSME / Skill Development / Education / Rural Development (.gov.in)',
  apprenticeships:
    'National Apprenticeship Promotion Scheme / Apprenticeship India (apprenticeshipindia.gov.in), NATS / BOAT Portal (nats.education.gov.in), PSU / Railway / MSDE Apprenticeship Portals (.gov.in)',
  all: 'National Scholarship Portal (scholarships.gov.in), Buddy4Study (buddy4study.com), Vidyasaarathi (vidyasaarathi.co.in), MP Scholarship Portal (scholarshipportal.mp.nic.in), AICTE Internship (internship.aicte-india.org), Internshala (internshala.com/internships), Unstop (unstop.com/internships), PM Internship Scheme (pminternship.mca.gov.in), myScheme (myscheme.gov.in), Skill India Digital (skillindiadigital.gov.in), India.gov.in, NATS (nats.education.gov.in), Apprenticeship India (apprenticeshipindia.gov.in)',
};

const NER_STATES = new Set([
  'arunachal pradesh',
  'assam',
  'manipur',
  'meghalaya',
  'mizoram',
  'nagaland',
  'sikkim',
  'tripura',
]);

const CAPTCHA_MARKERS = [
  'verify you are human',
  'captcha',
  'g-recaptcha',
  'hcaptcha',
  'cf-challenge',
  'please enable cookies to continue',
];

const inFlightSourceSyncs = new Set<number>();
const hostLastRequestMs = new Map<string, number>();

export function isSourceSyncLocked(sourceId: number): boolean {
  return inFlightSourceSyncs.has(sourceId);
}

function isDisallowedHostnameOrIp(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }

  // IPv4 literal checks for RFC1918, loopback, link-local, metadata
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const parts = ipv4Match.slice(1).map((n) => Number.parseInt(n, 10));
    if (parts.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  // IPv6 unique-local / link-local
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
    return true;
  }

  return false;
}

export function validateSafePublicUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    const err = new Error('Must be a valid public http:// or https:// URL.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    const err = new Error('Only public http:// or https:// URLs are allowed.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  if (isDisallowedHostnameOrIp(parsed.hostname)) {
    const err = new Error(
      'Localhost, private network, and link-local IP addresses are blocked.',
    );
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  return trimmed;
}

export async function checkRobotsTxtAllowed(targetUrl: string): Promise<void> {
  const parsed = new URL(targetUrl);
  const robotsUrl = `${parsed.protocol}//${parsed.host}/robots.txt`;
  try {
    const res = await fetch(robotsUrl, {
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': BOT_USER_AGENT },
    });
    if (res.status !== 200) return;
    const text = await res.text();
    const lines = text.split(/\r?\n/);

    let currentAgentApplies = false;
    const disallowRules: string[] = [];
    const allowRules: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.split('#')[0].trim();
      if (!line) continue;
      const lower = line.toLowerCase();
      if (lower.startsWith('user-agent:')) {
        const agent = line.slice('user-agent:'.length).trim().toLowerCase();
        currentAgentApplies =
          agent === '*' ||
          BOT_USER_AGENT.toLowerCase().includes(agent);
      } else if (currentAgentApplies && lower.startsWith('disallow:')) {
        const pathRule = line.slice('disallow:'.length).trim();
        if (pathRule) disallowRules.push(pathRule);
      } else if (currentAgentApplies && lower.startsWith('allow:')) {
        const pathRule = line.slice('allow:'.length).trim();
        if (pathRule) allowRules.push(pathRule);
      }
    }

    const reqPath = `${parsed.pathname}${parsed.search}`;
    const matchingAllow = allowRules
      .filter((r) => reqPath.startsWith(r))
      .sort((a, b) => b.length - a.length)[0];
    const matchingDisallow = disallowRules
      .filter((r) => r === '/' || reqPath.startsWith(r))
      .sort((a, b) => b.length - a.length)[0];

    if (
      matchingDisallow &&
      (!matchingAllow || matchingDisallow.length > matchingAllow.length)
    ) {
      const err = new Error(
        `Extraction blocked by robots.txt policy (${matchingDisallow}) at ${parsed.host}. Portal never bypasses access controls.`,
      );
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }
  } catch (err) {
    if ((err as Error & { statusCode?: number }).statusCode === 403) {
      throw err;
    }
  }
}

async function enforceRateLimit(urlStr: string, minGapMs = 750): Promise<void> {
  const host = new URL(urlStr).hostname.toLowerCase();
  const last = hostLastRequestMs.get(host) ?? 0;
  const elapsed = Date.now() - last;
  if (elapsed < minGapMs) {
    await new Promise((r) => setTimeout(r, minGapMs - elapsed));
  }
  hostLastRequestMs.set(host, Date.now());
}

function isValidHttpUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDmyDateToIso(dmy?: string | null): string | null {
  if (!dmy) return null;
  const match = dmy.trim().match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (!match) return null;
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm}-${dd}`;
}

interface ParsedNspCard {
  name: string;
  organization: string;
  schemeOpenFrom: string | null;
  applicationDeadline: string | null;
  guidelinePdfUrl: string | null;
  faqPdfUrl: string | null;
}

function parseNspHtmlCards(html: string): ParsedNspCard[] {
  const blocks = html.split('mb-4 border-1 border-bottom').slice(1);
  const cards: ParsedNspCard[] = [];

  for (const block of blocks) {
    const titleRaw = block.match(/<h6>([\s\S]*?)<\/h6>/i)?.[1];
    if (!titleRaw) continue;
    const name = decodeHtmlEntities(titleRaw.replace(/<[^>]+>/g, ' '));
    if (!name || name.length < 5) continue;

    const ministryComment = block.match(
      /<!--\s*<h6>\s*by\s*([\s\S]*?)<\/h6>\s*-->/i,
    )?.[1];
    const ministryImg = block.match(/MinistryImages\/([^."/]+)\./i)?.[1];
    const organization = decodeHtmlEntities(
      ministryComment ||
        (ministryImg ? ministryImg.replace(/-/g, ' ') : 'Government of India'),
    );

    const openFromRaw = block.match(
      /Scheme\s+Open\s+from\s*:\s*(\d{2}-\d{2}-\d{4})/i,
    )?.[1];
    const deadlineRaw = block.match(
      /Student\s+Application\s+Open\s+till\s*:\s*(\d{2}-\d{2}-\d{4})/i,
    )?.[1];

    const guidelinePdfUrl =
      block.match(
        /href="(https?:\/\/[^"]+\.pdf)"[^>]*>\s*Specifications/i,
      )?.[1] ??
      block.match(/href="(https?:\/\/[^"]+schemeGuidelines[^"]+\.pdf)"/i)?.[1] ??
      null;

    const faqPdfUrl =
      block.match(/href="(https?:\/\/[^"]+\.pdf)"[^>]*>\s*FAQ/i)?.[1] ?? null;

    cards.push({
      name,
      organization,
      schemeOpenFrom: parseDmyDateToIso(openFromRaw),
      applicationDeadline: parseDmyDateToIso(deadlineRaw),
      guidelinePdfUrl: guidelinePdfUrl ? guidelinePdfUrl.replace(/ /g, '%20') : null,
      faqPdfUrl: faqPdfUrl ? faqPdfUrl.replace(/ /g, '%20') : null,
    });
  }

  return cards;
}

async function fetchPdfTextFromBuffer(buf: Uint8Array): Promise<string | null> {
  try {
    const pdf = await getDocumentProxy(buf);
    const { text } = await extractText(pdf, { mergePages: true });
    return text.replace(/\s+/g, ' ').trim();
  } catch {
    return null;
  }
}

async function fetchPdfText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    return await fetchPdfTextFromBuffer(buf);
  } catch {
    return null;
  }
}

function extractIncomeLimitInr(text: string): number | null {
  const matches = [
    ...text.matchAll(
      /(?:family\s+income|annual\s+income|parent(?:s|al)?\s+income|income\s+from\s+all\s+sources)[^.]{0,120}?(?:rs\.?|₹|inr)\s*([\d,.]+)\s*(lakh|lac|lakhs|crore)?/gi,
    ),
  ];
  for (const m of matches) {
    const num = Number.parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isFinite(num) || num <= 0) continue;
    const unit = (m[2] ?? '').toLowerCase();
    if (unit.startsWith('crore')) return Math.round(num * 10_000_000);
    if (unit.startsWith('lac') || unit.startsWith('lakh')) {
      return Math.round(num * 100_000);
    }
    if (num >= 10_000) return Math.round(num);
  }
  return null;
}

function extractMinPercentageOrCgpa(text: string): number | null {
  const match = text.match(
    /(?:minimum|at\s+least|not\s+less\s+than|above)\s*(\d{2}(?:\.\d+)?)\s*%\s*(?:marks|aggregate|in\s+class|in\s+qualifying)/i,
  );
  if (match) {
    const val = Number.parseFloat(match[1]);
    if (Number.isFinite(val) && val >= 30 && val <= 99) return val;
  }
  return null;
}

function extractAgeRange(text: string): {
  ageMin: number | null;
  ageMax: number | null;
} {
  const rangeMatch = text.match(
    /age\s+(?:group\s+of|between)\s+(\d{2})\s*(?:-|to|and)\s*(\d{2})\s*years/i,
  );
  if (rangeMatch) {
    return {
      ageMin: Number.parseInt(rangeMatch[1], 10),
      ageMax: Number.parseInt(rangeMatch[2], 10),
    };
  }
  const maxMatch = text.match(
    /(?:upper\s+age\s+limit|below|not\s+more\s+than)\s*(\d{2})\s*years/i,
  );
  if (maxMatch) {
    return { ageMin: null, ageMax: Number.parseInt(maxMatch[1], 10) };
  }
  return { ageMin: null, ageMax: null };
}

function extractBenefitsSnippet(text: string, fallbackOrg: string): string {
  const rateMatch = text.match(
    /(?:rate\s+of\s+scholarship|amount\s+of\s+scholarship|financial\s+assistance|scholarship\s+amount)[^.]{0,220}(?:\.|(?=\d+\.\s))/i,
  );
  if (rateMatch) {
    return rateMatch[0].trim();
  }
  const moneyMatch = text.match(
    /(?:rs\.?|₹)\s*[\d,]+(?:\/-)?\s*(?:per\s+(?:annum|month|year)|p\.a\.|p\.m\.)[^.]{0,120}\.?/i,
  );
  if (moneyMatch) {
    return moneyMatch[0].trim();
  }
  return `Scholarship / financial assistance administered by ${fallbackOrg} (see official scheme specifications PDF).`;
}

function extractEligibilitySection(
  cardName: string,
  pdfText: string | null,
): string {
  if (pdfText) {
    const eligIdx = pdfText.search(/eligibility(?:\s+for\s+scholarship|\s+criteria)?/i);
    if (eligIdx >= 0) {
      const slice = pdfText.slice(eligIdx, eligIdx + 480).trim();
      if (slice.length > 40) return slice;
    }
    const objIdx = pdfText.search(/objective|scope/i);
    if (objIdx >= 0) {
      return pdfText.slice(objIdx, objIdx + 400).trim();
    }
  }
  return `Official scheme listed on National Scholarship Portal (NSP) for Academic Year 2026-27: ${cardName}. Refer to official ministry specification PDF for detailed institutional and merit criteria.`;
}

function extractRequiredDocuments(pdfText: string | null, name: string): string[] {
  const docs = new Set<string>([
    'Aadhaar Card / NSP One Time Registration (OTR) ID',
    'Aadhaar-seeded Bank Account Passbook',
    'Previous Academic Year Marksheet / Qualifying Exam Certificate',
    'Institute Bonafide Student / Verification Certificate',
  ]);

  const combined = `${name} ${pdfText ?? ''}`.toLowerCase();
  if (combined.includes('income certificate') || combined.includes('family income')) {
    docs.add('Valid Annual Family Income Certificate');
  }
  if (
    combined.includes('caste') ||
    /\b(sc|st|obc|ebc|dnt)\b/.test(combined)
  ) {
    docs.add('Valid Caste / Social Category Certificate');
  }
  if (
    combined.includes('disability') ||
    combined.includes('udid') ||
    combined.includes('specially abled')
  ) {
    docs.add('UDID / Benchmark Disability Certificate (40% or above)');
  }
  if (combined.includes('domicile')) {
    docs.add('State / UT Domicile Certificate');
  }
  return [...docs];
}

function inferMetadataFromCardAndPdf(
  card: ParsedNspCard,
  pdfText: string | null,
  userState?: string,
  markNeedsReviewWhenUnknown = true,
): UpsertOpportunityInput {
  const titleLower = card.name.toLowerCase();

  let state = 'All India';
  if (titleLower.includes('jammu') || titleLower.includes('ladakh')) {
    state =
      userState && userState.toLowerCase().includes('ladakh')
        ? 'Ladakh'
        : 'Jammu and Kashmir';
  } else if (
    titleLower.includes('ner') ||
    titleLower.includes('north eastern')
  ) {
    state =
      userState && NER_STATES.has(userState.toLowerCase())
        ? userState
        : 'Assam';
  }

  let qualification: string | null = 'Undergraduate (Pursuing)';
  if (titleLower.includes('pre matric')) {
    qualification = '10th Pass (Secondary)';
  } else if (titleLower.includes('national means cum merit')) {
    qualification = '10th Pass (Secondary)';
  } else if (titleLower.includes('post graduate') || titleLower.includes('pgs') || titleLower.includes('nts-pg')) {
    qualification = 'Postgraduate (Pursuing)';
  } else if (titleLower.includes('diploma')) {
    qualification = 'Diploma';
  } else if (titleLower.includes('jrf') || titleLower.includes('fellowship')) {
    qualification = 'Postgraduate (Completed)';
  } else if (
    titleLower.includes('post matric') ||
    titleLower.includes('college') ||
    titleLower.includes('technical degree') ||
    titleLower.includes('nts-ug')
  ) {
    qualification = '12th Pass (Higher Secondary)';
  }

  let branch: string | null = 'All Streams';
  if (
    titleLower.includes('technical') ||
    card.organization.toLowerCase().includes('aicte')
  ) {
    branch =
      'Engineering / Technical / B.Tech / B.E / Computer Science / IT / Diploma / Architecture / Pharmacy';
  } else if (titleLower.includes('icar') || titleLower.includes('agriculture')) {
    branch = 'Agriculture & Allied Sciences';
  } else if (titleLower.includes('statistical')) {
    branch = 'Statistics / Mathematics';
  } else if (titleLower.includes('renewable energy')) {
    branch = 'Renewable Energy / Engineering / Sciences';
  }

  let categoryEligibility: string[] | null = null;
  if (/\bobc\b/i.test(card.name) && /\bsc\b/i.test(card.name)) {
    categoryEligibility = ['SC', 'OBC'];
  } else if (/\bobc\b/i.test(card.name)) {
    categoryEligibility = ['OBC', 'EBC', 'DNT'];
  } else if (/\bsc\b/i.test(card.name) || titleLower.includes('for sc students')) {
    categoryEligibility = ['SC'];
  } else if (/\bst\b/i.test(card.name) || titleLower.includes('schedule tribe')) {
    categoryEligibility = ['ST'];
  }

  const genderEligibility =
    titleLower.includes('girl') || titleLower.includes('women')
      ? 'Female'
      : null;

  const disabilityEligibility =
    titleLower.includes('disabilit') ||
    titleLower.includes('specially abled') ||
    titleLower.includes('saksham')
      ? 'PwBD (40% or more)'
      : null;

  const incomeLimit = pdfText ? extractIncomeLimitInr(pdfText) : null;
  const minimumCgpa = pdfText ? extractMinPercentageOrCgpa(pdfText) : null;
  const { ageMin, ageMax } = pdfText
    ? extractAgeRange(pdfText)
    : { ageMin: null, ageMax: null };

  const benefits = pdfText
    ? extractBenefitsSnippet(pdfText, card.organization)
    : `Central scholarship scheme administered by ${card.organization} via National Scholarship Portal.`;

  const eligibility = extractEligibilitySection(card.name, pdfText);

  const deadlineDate = card.applicationDeadline;
  let status: OpportunityStatus = 'open';
  if (!deadlineDate) {
    status = 'unknown';
  } else {
    const msLeft = Date.parse(deadlineDate) - Date.now();
    if (msLeft < 0) status = 'closed';
    else if (msLeft < 14 * 24 * 60 * 60 * 1000) status = 'closing_soon';
  }

  const nowIso = new Date().toISOString();
  const sourceUrl =
    card.guidelinePdfUrl && isValidHttpUrl(card.guidelinePdfUrl)
      ? card.guidelinePdfUrl
      : 'https://scholarships.gov.in/All-Scholarships';

  const oppType: OpportunityKind = titleLower.includes('fellowship')
    ? 'fellowship'
    : 'scholarship';

  const missingDeadlineOrPdf = !deadlineDate || !pdfText;
  const needsReview = markNeedsReviewWhenUnknown && missingDeadlineOrPdf;

  return {
    name: card.name,
    description: `${card.name} administered by ${card.organization} on the National Scholarship Portal (Academic Year 2026-27).`,
    opportunity_type: oppType,
    government_level: 'central',
    state,
    organization: card.organization,
    department: null,
    eligibility,
    age_min: ageMin,
    age_max: ageMax,
    qualification,
    academic_year: titleLower.includes('pre matric') ||
      titleLower.includes('national means cum merit') ||
      titleLower.includes('in schools')
      ? 'School (Pre-Matric / Classes 8–12)'
      : titleLower.includes('first year')
        ? '1st Year'
        : 'All Years (Pursuing)',
    branch,
    minimum_cgpa: minimumCgpa,
    income_limit: incomeLimit,
    category_eligibility: categoryEligibility,
    gender_eligibility: genderEligibility,
    disability_eligibility: disabilityEligibility,
    benefits,
    stipend: benefits.slice(0, 140),
    location: state,
    mode: 'Remote',
    application_start_date: card.schemeOpenFrom,
    application_deadline: deadlineDate,
    application_process: [
      'Complete One Time Registration (OTR) at scholarships.gov.in/otrapplication.',
      'Select this scheme under Academic Year 2026-27 on National Scholarship Portal.',
      'Fill academic, bank (Aadhaar-seeded), and income/category details and upload required documents.',
      'Submit application for Institute and District/State Nodal Officer verification.',
    ],
    required_documents: extractRequiredDocuments(pdfText, card.name),
    application_url: 'https://scholarships.gov.in/otrapplication/#/login-page',
    source_url: sourceUrl,
    status,
    is_verified: !needsReview,
    needs_manual_review: needsReview,
    confidence_score: pdfText ? 0.92 : 0.82,
    review_notes: needsReview
      ? 'Missing application deadline or guideline PDF extraction; requires admin review.'
      : null,
    last_verified_at: nowIso,
  };
}

async function ingestFromNationalScholarshipPortal(
  profile?: NormalizedUserProfile,
  markNeedsReviewWhenUnknown = true,
): Promise<{
  opportunities: UpsertOpportunityInput[];
  groundedSourceUrls: string[];
}> {
  const targetUrl = 'https://scholarships.gov.in/All-Scholarships';
  await checkRobotsTxtAllowed(targetUrl);
  await enforceRateLimit(targetUrl);

  const nspRes = await fetch(targetUrl, {
    signal: AbortSignal.timeout(12000),
    headers: { 'User-Agent': BOT_USER_AGENT },
  });
  if (nspRes.status === 403 || nspRes.status === 401) {
    const err = new Error(
      `National Scholarship Portal returned HTTP ${nspRes.status} (access restricted).`,
    );
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }
  if (!nspRes.ok) {
    throw new Error(
      `National Scholarship Portal returned HTTP ${nspRes.status}.`,
    );
  }
  const html = await nspRes.text();
  const cards = parseNspHtmlCards(html);
  if (cards.length === 0) {
    throw new Error(
      'Unable to parse scholarship listings from scholarships.gov.in/All-Scholarships.',
    );
  }

  const selectedCards = [...cards].sort((a, b) => {
    const aOpen = a.applicationDeadline ? 1 : 0;
    const bOpen = b.applicationDeadline ? 1 : 0;
    return bOpen - aOpen;
  });
  const pdfTexts = new Map<string, string | null>();

  for (let i = 0; i < selectedCards.length; i += 5) {
    const batch = selectedCards.slice(i, i + 5);
    await Promise.all(
      batch.map(async (card) => {
        if (card.guidelinePdfUrl && !pdfTexts.has(card.guidelinePdfUrl)) {
          const text = await fetchPdfText(card.guidelinePdfUrl);
          pdfTexts.set(card.guidelinePdfUrl, text);
        }
      }),
    );
  }

  const opportunities = selectedCards.map((card) => {
    const pdfText = card.guidelinePdfUrl
      ? (pdfTexts.get(card.guidelinePdfUrl) ?? null)
      : null;
    return inferMetadataFromCardAndPdf(
      card,
      pdfText,
      profile?.state,
      markNeedsReviewWhenUnknown,
    );
  });

  const sourceUrls = [
    targetUrl,
    ...selectedCards
      .map((c) => c.guidelinePdfUrl)
      .filter((u): u is string => Boolean(u)),
  ];

  return {
    opportunities,
    groundedSourceUrls: [...new Set(sourceUrls)],
  };
}

async function ingestFromAicteInternshipPortal(): Promise<{
  opportunities: UpsertOpportunityInput[];
  groundedSourceUrls: string[];
}> {
  const targetUrl = 'https://internship.aicte-india.org/internships';
  await checkRobotsTxtAllowed(targetUrl);
  await enforceRateLimit(targetUrl);

  const res = await fetch(targetUrl, {
    signal: AbortSignal.timeout(12000),
    headers: { 'User-Agent': BOT_USER_AGENT },
  });
  if (res.status === 403 || res.status === 401) {
    const err = new Error(`AICTE Internship Portal returned HTTP ${res.status}.`);
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }
  if (!res.ok) {
    throw new Error(`AICTE Internship Portal returned HTTP ${res.status}.`);
  }
  const html = await res.text();
  const anchorRegex = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const nowIso = new Date().toISOString();
  const seenTitles = new Set<string>();
  const opportunities: UpsertOpportunityInput[] = [];
  const sourceUrls = new Set<string>([targetUrl]);

  for (const m of html.matchAll(anchorRegex)) {
    const rawHref = m[1].trim();
    if (
      !rawHref ||
      rawHref.startsWith('#') ||
      rawHref.startsWith('mailto:') ||
      rawHref.startsWith('tel:') ||
      rawHref.startsWith('javascript:')
    ) {
      continue;
    }

    const text = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' '));
    const lowerText = text.toLowerCase();
    if (
      !lowerText.includes('internship') ||
      text.length < 10 ||
      text.length > 140
    ) {
      continue;
    }
    if (
      lowerText.includes('see all') ||
      lowerText.includes('browse') ||
      lowerText.includes('report') ||
      lowerText.includes('all internships') ||
      lowerText.includes('more interesting') ||
      lowerText.includes('govt internships')
    ) {
      continue;
    }

    const fullUrl = rawHref.startsWith('http')
      ? rawHref
      : `https://internship.aicte-india.org${rawHref.startsWith('/') ? '' : '/'}${rawHref}`;
    if (!isValidHttpUrl(fullUrl) || fullUrl.includes('mailto:')) continue;

    const cleanName = text.split(/\s{2,}/)[0].trim();
    if (seenTitles.has(cleanName.toLowerCase())) continue;
    seenTitles.add(cleanName.toLowerCase());
    sourceUrls.add(fullUrl);

    opportunities.push({
      name: cleanName,
      description: `${cleanName} listed on the National Internship Portal (AICTE / Ministry of Education, Government of India).`,
      opportunity_type: 'internship',
      government_level: 'central',
      state: cleanName.toLowerCase().includes('maharashtra')
        ? 'Maharashtra'
        : 'All India',
      organization: 'All India Council for Technical Education (AICTE)',
      department: 'National Internship Portal',
      eligibility:
        'Open to Indian students pursuing Diploma, Undergraduate, or Postgraduate programs in AICTE/UGC/IGNOU approved institutions as per official portal notification.',
      age_min: 18,
      age_max: 30,
      qualification: 'Undergraduate (Pursuing)',
      academic_year: 'All Years (Pursuing)',
      branch: 'All Streams / Engineering / Technical',
      minimum_cgpa: null,
      income_limit: null,
      category_eligibility: null,
      gender_eligibility: null,
      disability_eligibility: null,
      benefits: 'Official government/PSU internship certificate and stipend as specified in posting.',
      stipend: 'As per official AICTE portal posting',
      location: 'All India',
      mode: 'Hybrid',
      application_start_date: null,
      application_deadline: null,
      application_process: [
        'Register as a student on internship.aicte-india.org.',
        'Complete academic profile and skills verification.',
        'Apply directly to the active opening on the official portal.',
      ],
      required_documents: [
        'College / Institute Student ID Card',
        'Updated Resume / Academic Transcript',
        'Aadhaar / Government Photo ID',
      ],
      application_url: fullUrl,
      source_url: targetUrl,
      status: 'open',
      is_verified: false,
      needs_manual_review: true,
      confidence_score: 0.82,
      review_notes: 'Missing explicit deadline in listing summary; review before publishing.',
      last_verified_at: nowIso,
    });
  }

  return {
    opportunities: opportunities.slice(0, 12),
    groundedSourceUrls: [...sourceUrls],
  };
}

export interface ParsedInternshalaCard {
  title: string;
  company: string;
  detailUrl: string;
  locationText: string;
  stipend: string | null;
  duration: string | null;
  summary: string | null;
  skills: string[];
}

export interface ParsedInternshalaJobPosting {
  title: string | null;
  organization: string | null;
  descriptionHtml: string | null;
  responsibilitiesHtml: string | null;
  datePosted: string | null;
  validThrough: string | null;
  employmentType: string | null;
  isRemote: boolean;
  locality: string | null;
  region: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryUnit: string | null;
  skills: string[];
}

export function parseInternshalaListingCards(html: string): ParsedInternshalaCard[] {
  const blocks = html.split(/class="[^"]*individual_internship\b/i).slice(1);
  const cards: ParsedInternshalaCard[] = [];
  const seenUrls = new Set<string>();

  for (const block of blocks) {
    const rawHref =
      block.match(/data-href=['"]([^'"]*\/internship\/detail\/[^'"]+)['"]/i)?.[1] ??
      block.match(/<a[^>]+class="[^"]*job-title-href[^"]*"[^>]+href="([^"]+)"/i)?.[1] ??
      block.match(/href="([^"]*\/internship\/detail\/[^"]+)"/i)?.[1];
    if (!rawHref) continue;

    let detailUrl: string;
    try {
      detailUrl = new URL(rawHref.trim(), 'https://internshala.com').href;
    } catch {
      continue;
    }
    if (!isValidHttpUrl(detailUrl) || seenUrls.has(detailUrl)) continue;

    const titleRaw =
      block.match(/<a[^>]+class="[^"]*job-title-href[^"]*"[^>]*>([\s\S]*?)<\/a>/i)?.[1] ??
      block.match(/<h2[^>]*class="[^"]*job-internship-name[^"]*"[^>]*>([\s\S]*?)<\/h2>/i)?.[1];
    const title = titleRaw
      ? decodeHtmlEntities(titleRaw.replace(/<[^>]+>/g, ' '))
      : '';
    if (!title || title.length < 2) continue;

    const companyRaw =
      block.match(/<p[^>]+class="[^"]*company-name[^"]*"[^>]*>([\s\S]*?)<\/p>/i)?.[1] ??
      '';
    const company =
      decodeHtmlEntities(companyRaw.replace(/<[^>]+>/g, ' ')) ||
      'Internshala Partner Employer';

    const locRaw =
      block.match(
        /<div[^>]+class="[^"]*row-1-item\s+locations[^"]*"[^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>/i,
      )?.[1] ?? '';
    const locationText =
      decodeHtmlEntities(locRaw.replace(/<[^>]+>/g, ' ')) || 'India';

    const stipendRaw =
      block.match(/<span[^>]+class=['"]stipend['"][^>]*>([\s\S]*?)<\/span>/i)?.[1] ??
      '';
    const stipend =
      decodeHtmlEntities(stipendRaw.replace(/<[^>]+>/g, ' ')) || null;

    const durationRaw =
      block.match(
        /<i[^>]+class="[^"]*ic-16-calendar[^"]*"[^>]*><\/i>\s*<span>([\s\S]*?)<\/span>/i,
      )?.[1] ?? '';
    const duration =
      decodeHtmlEntities(durationRaw.replace(/<[^>]+>/g, ' ')) || null;

    const aboutRaw =
      block.match(
        /<div[^>]+class="[^"]*about_job[^"]*"[^>]*>[\s\S]*?<div[^>]+class="[^"]*text[^"]*"[^>]*>([\s\S]*?)<\/div>/i,
      )?.[1] ?? '';
    const summary =
      decodeHtmlEntities(aboutRaw.replace(/<[^>]+>/g, ' ')) || null;

    const skills: string[] = [];
    for (const sm of block.matchAll(
      /<div[^>]+class=['"]job_skill['"][^>]*>([\s\S]*?)<\/div>/gi,
    )) {
      const sk = decodeHtmlEntities(sm[1].replace(/<[^>]+>/g, ' '));
      if (sk && !skills.includes(sk)) skills.push(sk);
    }

    seenUrls.add(detailUrl);
    cards.push({
      title,
      company,
      detailUrl,
      locationText,
      stipend,
      duration,
      summary,
      skills,
    });
  }

  return cards;
}

export function parseInternshalaJobPostingJsonLd(
  html: string,
): ParsedInternshalaJobPosting | null {
  for (const m of html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    const raw = m[1].trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed['@type'] !== 'JobPosting') continue;

      const hiringOrg =
        parsed.hiringOrganization && typeof parsed.hiringOrganization === 'object'
          ? (parsed.hiringOrganization as Record<string, unknown>)
          : null;

      const jobLocArr = Array.isArray(parsed.jobLocation)
        ? parsed.jobLocation
        : parsed.jobLocation && typeof parsed.jobLocation === 'object'
          ? [parsed.jobLocation]
          : [];
      const firstLoc =
        jobLocArr[0] && typeof jobLocArr[0] === 'object'
          ? (jobLocArr[0] as Record<string, unknown>)
          : null;
      const address =
        firstLoc?.address && typeof firstLoc.address === 'object'
          ? (firstLoc.address as Record<string, unknown>)
          : null;

      const baseSalary =
        parsed.baseSalary && typeof parsed.baseSalary === 'object'
          ? (parsed.baseSalary as Record<string, unknown>)
          : null;
      const salaryVal =
        baseSalary?.value && typeof baseSalary.value === 'object'
          ? (baseSalary.value as Record<string, unknown>)
          : null;

      const rawSkills =
        typeof parsed.skills === 'string'
          ? parsed.skills
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [];

      return {
        title: typeof parsed.title === 'string' ? parsed.title.trim() : null,
        organization:
          hiringOrg && typeof hiringOrg.name === 'string'
            ? hiringOrg.name.trim()
            : null,
        descriptionHtml:
          typeof parsed.description === 'string' ? parsed.description : null,
        responsibilitiesHtml:
          typeof parsed.responsibilities === 'string'
            ? parsed.responsibilities
            : null,
        datePosted:
          typeof parsed.datePosted === 'string' ? parsed.datePosted.trim() : null,
        validThrough:
          typeof parsed.validThrough === 'string'
            ? parsed.validThrough.trim()
            : null,
        employmentType:
          typeof parsed.employmentType === 'string'
            ? parsed.employmentType.trim()
            : null,
        isRemote: parsed.jobLocationType === 'TELECOMMUTE',
        locality:
          address && typeof address.addressLocality === 'string'
            ? address.addressLocality.trim()
            : null,
        region:
          address && typeof address.addressRegion === 'string'
            ? address.addressRegion.trim()
            : null,
        salaryMin:
          typeof salaryVal?.minValue === 'number' ? salaryVal.minValue : null,
        salaryMax:
          typeof salaryVal?.maxValue === 'number' ? salaryVal.maxValue : null,
        salaryUnit:
          typeof salaryVal?.unitText === 'string' ? salaryVal.unitText : null,
        skills: rawSkills,
      };
    } catch {
      continue;
    }
  }
  return null;
}

function parseIsoDateOnly(raw?: string | null): string | null {
  if (!raw) return null;
  const isoPrefix = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoPrefix) return isoPrefix[1];
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

function stripInternshalaHtmlSection(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|li|div|h\d)>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  );
}

function extractInternshalaDescriptionSections(
  descHtml: string | null,
): {
  aboutText: string | null;
  eligibilityText: string | null;
  perksText: string | null;
  requirementsText: string | null;
} {
  if (!descHtml) {
    return {
      aboutText: null,
      eligibilityText: null,
      perksText: null,
      requirementsText: null,
    };
  }
  const normalized = descHtml
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(p|ol|ul|li|div)[^>]*>/gi, '\n');

  const extractBetween = (headingPattern: RegExp): string | null => {
    const match = normalized.match(headingPattern);
    if (!match || match.index === undefined) return null;
    const after = normalized.slice(match.index + match[0].length);
    const nextSection = after.search(
      /(?:About the internship:|Who can apply:|Stipend:|Deadline:|Other perks:|Skills required:|Other Requirements:|About Company:|Additional information:)/i,
    );
    const slice = nextSection >= 0 ? after.slice(0, nextSection) : after;
    const cleaned = decodeHtmlEntities(slice.replace(/<[^>]+>/g, ' '));
    return cleaned.length > 4 ? cleaned : null;
  };

  return {
    aboutText: extractBetween(/About the internship:/i),
    eligibilityText: extractBetween(/Who can apply:/i),
    perksText: extractBetween(/Other perks:/i),
    requirementsText: extractBetween(/Other Requirements:/i),
  };
}

function inferInternshalaQualification(text: string): string | null {
  const lower = text.toLowerCase();
  if (/\b12th\b/.test(lower)) return '12th Pass (Higher Secondary)';
  if (/\bdiploma\b/.test(lower)) return 'Diploma';
  if (
    /\b(?:bachelor|b\.tech|b\.e\.|b\.com|b\.sc|bba|bca|undergraduate|college\s+student|graduat(?:e|ing)|degree\s+(?:student|holder|pursuing))\b/.test(
      lower,
    )
  ) {
    return 'Undergraduate (Pursuing)';
  }
  if (
    /\b(?:postgraduate|post-graduate|m\.tech|m\.e\.|mba|mca|m\.sc|master'?s\s+degree|masters\s+degree)\b/.test(
      lower,
    )
  ) {
    return 'Postgraduate (Pursuing)';
  }
  return null;
}

export async function ingestFromInternshala(options?: {
  maxListings?: number;
  requireAdminVerification?: boolean;
}): Promise<{
  opportunities: UpsertOpportunityInput[];
  groundedSourceUrls: string[];
}> {
  const targetUrl = 'https://internshala.com/internships';
  const maxListings = options?.maxListings ?? 10;
  const requireAdminVerification = options?.requireAdminVerification ?? true;

  await checkRobotsTxtAllowed(targetUrl);
  const listingRes = await fetchWithRetry(targetUrl, 2);
  const listingHtml = await listingRes.text();

  // Check CAPTCHA or bot block markers on listing page
  stripHtmlToCleanText(listingHtml, targetUrl);

  const cards = parseInternshalaListingCards(listingHtml);
  if (cards.length === 0) {
    throw new Error(
      'Unable to parse internship listings from internshala.com/internships.',
    );
  }

  const selectedCards = cards.slice(0, maxListings);
  const nowIso = new Date().toISOString();
  const opportunities: UpsertOpportunityInput[] = [];
  const sourceUrls = new Set<string>([targetUrl]);

  for (const card of selectedCards) {
    let jobPosting: ParsedInternshalaJobPosting | null = null;
    try {
      await checkRobotsTxtAllowed(card.detailUrl);
      const detailRes = await fetchWithRetry(card.detailUrl, 1);
      const detailHtml = await detailRes.text();
      jobPosting = parseInternshalaJobPostingJsonLd(detailHtml);
    } catch (detailErr) {
      if ((detailErr as Error & { statusCode?: number }).statusCode === 403) {
        // Detail page access restricted or disallowed by robots.txt — continue respectfully with listing card fields only
        jobPosting = null;
      } else {
        jobPosting = null;
      }
    }

    sourceUrls.add(card.detailUrl);

    const sections = extractInternshalaDescriptionSections(
      jobPosting?.descriptionHtml ?? null,
    );

    const rawTitle = (jobPosting?.title ?? card.title)
      .replace(/\s*-\s*Internship(?:\s*\([^)]+\))?$/i, '')
      .trim();
    const displayName = rawTitle.toLowerCase().includes('internship')
      ? rawTitle
      : `${rawTitle} Internship`;
    const organization = (jobPosting?.organization ?? card.company).trim();

    const isRemote =
      Boolean(jobPosting?.isRemote) ||
      card.locationText.toLowerCase().includes('work from home');
    const mode = isRemote
      ? 'Remote'
      : jobPosting?.employmentType?.includes('PART_TIME')
        ? 'Hybrid'
        : 'On-site';

    const multiLocation =
      card.locationText.includes(',') ||
      card.locationText.toLowerCase().includes('multiple');
    const state =
      isRemote || multiLocation
        ? 'All India'
        : jobPosting?.region || 'All India';
    const location = isRemote
      ? 'Work from home (Remote)'
      : card.locationText || jobPosting?.locality || state;

    let stipendText = card.stipend;
    if (!stipendText && jobPosting?.salaryMin != null) {
      const unitLabel = jobPosting.salaryUnit?.toLowerCase() ?? 'month';
      stipendText =
        jobPosting.salaryMax && jobPosting.salaryMax !== jobPosting.salaryMin
          ? `₹${jobPosting.salaryMin.toLocaleString('en-IN')} - ₹${jobPosting.salaryMax.toLocaleString('en-IN')} /${unitLabel}`
          : `₹${jobPosting.salaryMin.toLocaleString('en-IN')} /${unitLabel}`;
    }

    const combinedSkills = [
      ...new Set([...(jobPosting?.skills ?? []), ...card.skills]),
    ];

    const descriptionParts = [
      sections.aboutText ??
        (jobPosting?.responsibilitiesHtml
          ? stripInternshalaHtmlSection(jobPosting.responsibilitiesHtml)
          : card.summary),
      card.duration ? `Duration: ${card.duration}.` : null,
      combinedSkills.length > 0
        ? `Skills: ${combinedSkills.slice(0, 10).join(', ')}.`
        : null,
    ].filter((part): part is string => Boolean(part && part.trim()));

    const description =
      descriptionParts.join(' ').slice(0, 900) ||
      `${displayName} at ${organization} listed on Internshala.`;

    const eligibilityParts = [
      sections.eligibilityText,
      sections.requirementsText,
    ].filter((part): part is string => Boolean(part && part.trim()));
    const eligibility =
      eligibilityParts.join(' ').slice(0, 750) ||
      `Internship listing by ${organization} on Internshala. Check official Internshala posting for availability, location, and skill prerequisites.`;

    const deadlineDate = parseIsoDateOnly(jobPosting?.validThrough);
    const startDate = parseIsoDateOnly(jobPosting?.datePosted);

    let status: OpportunityStatus = 'unknown';
    if (deadlineDate) {
      const msLeft = Date.parse(`${deadlineDate}T23:59:59.999Z`) - Date.now();
      if (msLeft < 0) status = 'closed';
      else if (msLeft < 14 * 24 * 60 * 60 * 1000) status = 'closing_soon';
      else status = 'open';
    }

    const combinedLower = `${card.title} ${eligibility}`.toLowerCase();
    const genderEligibility =
      /\(female(?:\s+only)?\)|female\s+candidates\s+only|only\s+(?:for\s+)?(?:women|female)\b|\(women\s+only\)/i.test(
        combinedLower,
      )
        ? 'Female'
        : null;

    const qualification = inferInternshalaQualification(
      `${sections.requirementsText ?? ''} ${sections.eligibilityText ?? ''}`,
    );

    const missingDeadlineOrDetails = !deadlineDate || !jobPosting;
    const reviewNotes = missingDeadlineOrDetails
      ? 'Missing explicit deadline or detail-page JobPosting metadata; requires admin review.'
      : null;
    const isVerified = requireAdminVerification
      ? false
      : !missingDeadlineOrDetails && status !== 'closed';
    const verificationStatus: VerificationStatus =
      status === 'closed'
        ? 'Expired'
        : missingDeadlineOrDetails
          ? 'Pending Review'
          : isVerified
            ? 'Verified'
            : 'Discovered';

    const benefitsText = [
      stipendText ? `Stipend: ${stipendText}` : null,
      sections.perksText ? `Perks: ${sections.perksText}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    opportunities.push({
      name: displayName,
      description,
      opportunity_type: 'internship',
      government_level: 'private organization',
      state,
      organization,
      department: 'Internshala Verified Listing',
      eligibility,
      age_min: null,
      age_max: null,
      qualification,
      academic_year: null,
      branch: null,
      minimum_cgpa: null,
      income_limit: null,
      category_eligibility: null,
      gender_eligibility: genderEligibility,
      disability_eligibility: null,
      benefits: benefitsText || stipendText || null,
      stipend: stipendText,
      location,
      mode,
      application_start_date: startDate,
      application_deadline: deadlineDate,
      source_published_at: startDate,
      application_process: [
        'Open the official Internshala internship listing via Apply Now.',
        'Review role responsibilities, duration, perks, and skill prerequisites.',
        'Sign in or register as a student on internshala.com and submit your resume & availability.',
      ],
      required_documents: [
        'Updated Resume / Internshala Profile',
        'Relevant Portfolio / Skill Samples (if applicable)',
      ],
      application_url: card.detailUrl,
      source_url: targetUrl,
      status,
      verification_status: verificationStatus,
      is_verified: isVerified,
      needs_manual_review: missingDeadlineOrDetails,
      confidence_score: jobPosting ? 0.92 : 0.72,
      review_notes: reviewNotes,
      last_verified_at: nowIso,
    });
  }

  return {
    opportunities,
    groundedSourceUrls: [...sourceUrls],
  };
}

function computeStatusFromDeadline(deadlineDate: string | null): OpportunityStatus {
  if (!deadlineDate) return 'unknown';
  const msLeft = Date.parse(`${deadlineDate}T23:59:59.999Z`) - Date.now();
  if (Number.isNaN(msLeft)) return 'unknown';
  if (msLeft < 0) return 'closed';
  if (msLeft < 14 * 24 * 60 * 60 * 1000) return 'closing_soon';
  return 'open';
}

export function parseUnstopInternshipsPayload(
  payload: unknown,
  options?: {
    maxListings?: number;
    requireAdminVerification?: boolean;
  },
): UpsertOpportunityInput[] {
  const maxListings = options?.maxListings ?? 10;
  const requireAdminVerification = options?.requireAdminVerification ?? true;
  const sourceUrl = 'https://unstop.com/internships';
  const nowIso = new Date().toISOString();

  const root =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : null;
  const outerData =
    root?.data && typeof root.data === 'object'
      ? (root.data as Record<string, unknown>)
      : null;
  const rows = Array.isArray(outerData?.data) ? outerData.data : [];

  const results: UpsertOpportunityInput[] = [];
  for (const rawItem of rows) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (!title) continue;

    const seoUrl = typeof item.seo_url === 'string' ? item.seo_url.trim() : '';
    const publicUrl =
      typeof item.public_url === 'string' ? item.public_url.trim() : '';
    let applicationUrl = sourceUrl;
    if (isValidHttpUrl(seoUrl)) {
      applicationUrl = seoUrl;
    } else if (publicUrl) {
      try {
        applicationUrl = new URL(
          publicUrl.startsWith('/') ? publicUrl : `/${publicUrl}`,
          'https://unstop.com',
        ).href;
      } catch {
        applicationUrl = sourceUrl;
      }
    }

    const orgObj =
      item.organisation && typeof item.organisation === 'object'
        ? (item.organisation as Record<string, unknown>)
        : null;
    const organization =
      orgObj && typeof orgObj.name === 'string' && orgObj.name.trim()
        ? decodeHtmlEntities(orgObj.name.trim())
        : 'Unstop Partner Organization';

    const regnReq =
      item.regnRequirements && typeof item.regnRequirements === 'object'
        ? (item.regnRequirements as Record<string, unknown>)
        : null;
    const startDate = parseIsoDateOnly(
      typeof item.start_regn_dt === 'string'
        ? item.start_regn_dt
        : typeof regnReq?.start_regn_dt === 'string'
          ? regnReq.start_regn_dt
          : null,
    );
    const deadlineDate = parseIsoDateOnly(
      typeof regnReq?.end_regn_dt === 'string'
        ? regnReq.end_regn_dt
        : typeof item.end_date === 'string'
          ? item.end_date
          : null,
    );

    const status = computeStatusFromDeadline(deadlineDate);
    if (status === 'closed' || String(item.regn_open) === '0') continue;

    const jobDetail =
      item.jobDetail && typeof item.jobDetail === 'object'
        ? (item.jobDetail as Record<string, unknown>)
        : null;
    const workType = String(jobDetail?.type ?? '').toLowerCase();
    const mode =
      workType === 'wfh' || workType === 'remote'
        ? 'Remote'
        : workType === 'hybrid'
          ? 'Hybrid'
          : 'On-site';

    const paidFlag = String(jobDetail?.paid_unpaid ?? '').toLowerCase();
    const minSal =
      typeof jobDetail?.min_salary === 'number' && jobDetail.min_salary > 0
        ? jobDetail.min_salary
        : null;
    const maxSal =
      typeof jobDetail?.max_salary === 'number' && jobDetail.max_salary > 0
        ? jobDetail.max_salary
        : null;
    const payUnit =
      typeof jobDetail?.pay_in === 'string' && jobDetail.pay_in.trim()
        ? jobDetail.pay_in.trim().toLowerCase()
        : 'month';

    let stipend: string | null = null;
    if (minSal !== null && maxSal !== null && maxSal !== minSal) {
      stipend = `₹${minSal.toLocaleString('en-IN')} - ₹${maxSal.toLocaleString('en-IN')} /${payUnit}`;
    } else if (minSal !== null || maxSal !== null) {
      const amount = (minSal ?? maxSal) as number;
      stipend = `₹${amount.toLocaleString('en-IN')} /${payUnit}`;
    } else if (paidFlag === 'unpaid') {
      stipend = 'Unpaid';
    } else if (paidFlag === 'paid') {
      stipend = 'Paid (refer Unstop listing for amount)';
    }

    const rawLocs = Array.isArray(item.locations) ? item.locations : [];
    const cities: string[] = [];
    const states: string[] = [];
    for (const loc of rawLocs) {
      if (!loc || typeof loc !== 'object') continue;
      const rec = loc as Record<string, unknown>;
      const city = typeof rec.city === 'string' ? rec.city.trim() : '';
      const st = typeof rec.state === 'string' ? rec.state.trim() : '';
      if (city && !cities.includes(city)) cities.push(city);
      if (st && !states.includes(st)) states.push(st);
    }

    const state =
      mode === 'Remote' || states.length !== 1 ? 'All India' : states[0];
    const location =
      mode === 'Remote'
        ? 'Work from home (Remote)'
        : cities.length > 0
          ? cities.join(', ')
          : states.length > 0
            ? states.join(', ')
            : 'All India';

    const skills: string[] = [];
    if (Array.isArray(item.required_skills)) {
      for (const sk of item.required_skills) {
        if (!sk || typeof sk !== 'object') continue;
        const skillName =
          typeof (sk as Record<string, unknown>).skill_name === 'string'
            ? String((sk as Record<string, unknown>).skill_name).trim()
            : '';
        if (skillName && !skills.includes(skillName)) skills.push(skillName);
      }
    }

    const filterLabels: string[] = [];
    if (Array.isArray(item.filters)) {
      for (const fl of item.filters) {
        if (!fl || typeof fl !== 'object') continue;
        const label =
          typeof (fl as Record<string, unknown>).name === 'string'
            ? String((fl as Record<string, unknown>).name).trim()
            : '';
        if (label && !filterLabels.includes(label)) filterLabels.push(label);
      }
    }

    const detailsText =
      typeof item.details === 'string' && item.details.trim()
        ? stripInternshalaHtmlSection(item.details)
        : '';
    const displayName = title.toLowerCase().includes('internship')
      ? title
      : `${title} Internship`;
    const description =
      (detailsText || `${displayName} offered by ${organization} on Unstop.`).slice(
        0,
        900,
      );

    const qualification = inferInternshalaQualification(
      `${filterLabels.join(' ')} ${detailsText}`,
    );
    const eligibility = [
      filterLabels.length > 0 ? `Eligible applicants: ${filterLabels.join(', ')}.` : null,
      skills.length > 0 ? `Preferred skills: ${skills.slice(0, 8).join(', ')}.` : null,
      detailsText ? detailsText.slice(0, 450) : null,
    ]
      .filter(Boolean)
      .join(' ') || `Open internship opportunity posted by ${organization} on Unstop.`;

    const missingDeadline = !deadlineDate;
    const isVerified = requireAdminVerification ? false : !missingDeadline;
    const verificationStatus: VerificationStatus = missingDeadline
      ? 'Pending Review'
      : isVerified
        ? 'Verified'
        : 'Discovered';

    results.push({
      name: displayName,
      description,
      opportunity_type: 'internship',
      government_level: 'private organization',
      state,
      organization,
      department: 'Unstop Verified Listing',
      eligibility,
      age_min: null,
      age_max: null,
      qualification,
      academic_year: null,
      branch: null,
      minimum_cgpa: null,
      income_limit: null,
      category_eligibility: null,
      gender_eligibility: null,
      disability_eligibility: null,
      benefits: stipend,
      stipend,
      location,
      mode,
      application_start_date: startDate,
      application_deadline: deadlineDate,
      source_published_at: startDate,
      application_process: [
        'Open the official Unstop internship page via Apply Now.',
        'Sign in with your Unstop student profile and review role requirements.',
        'Submit your resume and application before the deadline.',
      ],
      required_documents: [
        'Updated Resume / Unstop Profile',
        'Academic Details / College ID',
      ],
      application_url: applicationUrl,
      source_url: sourceUrl,
      status: missingDeadline ? 'open' : status,
      verification_status: verificationStatus,
      is_verified: isVerified,
      needs_manual_review: missingDeadline,
      confidence_score: missingDeadline ? 0.8 : 0.92,
      review_notes: missingDeadline
        ? 'Missing explicit application deadline in Unstop listing.'
        : null,
      last_verified_at: nowIso,
    });

    if (results.length >= maxListings) break;
  }

  return results;
}

export async function ingestFromUnstop(options?: {
  maxListings?: number;
  requireAdminVerification?: boolean;
}): Promise<{
  opportunities: UpsertOpportunityInput[];
  groundedSourceUrls: string[];
}> {
  const listingUrl = 'https://unstop.com/internships';
  const apiUrl =
    'https://unstop.com/api/public/opportunity/search-result?opportunity=internships&per_page=12&page=1';
  await checkRobotsTxtAllowed(apiUrl);
  const res = await fetchWithRetry(apiUrl, 2);
  const payload = (await res.json()) as unknown;

  const opportunities = parseUnstopInternshipsPayload(payload, options);
  if (opportunities.length === 0) {
    throw new Error('Unable to parse active internship listings from Unstop public API.');
  }

  const groundedSourceUrls = [
    listingUrl,
    ...opportunities.map((o) => o.application_url),
  ];
  return {
    opportunities,
    groundedSourceUrls: [...new Set(groundedSourceUrls)],
  };
}

function inferVidyasaarathiQualification(
  levelName: string,
  courseName: string,
): string | null {
  const combined = `${levelName} ${courseName}`.toLowerCase();
  if (combined.includes('post graduate') || combined.includes('pg') || combined.includes('m.tech') || combined.includes('mba') || combined.includes('mca')) {
    return 'Postgraduate (Pursuing)';
  }
  if (
    combined.includes('under graduate') ||
    combined.includes('b.e') ||
    combined.includes('b.tech') ||
    combined.includes('b.sc') ||
    combined.includes('b.com') ||
    combined.includes('bca') ||
    combined.includes('degree') ||
    combined.includes('mbbs')
  ) {
    return 'Undergraduate (Pursuing)';
  }
  if (combined.includes('diploma')) return 'Diploma';
  if (combined.includes('iti')) return 'ITI';
  if (combined.includes('higher secondary') || combined.includes('12') || combined.includes('class 11')) {
    return '12th Pass (Higher Secondary)';
  }
  if (combined.includes('10th') || combined.includes('secondary') || combined.includes('class 10')) {
    return '10th Pass (Secondary)';
  }
  return null;
}

export function parseVidyasaarathiScholarshipsHtml(
  html: string,
  options?: {
    maxListings?: number;
    requireAdminVerification?: boolean;
  },
): UpsertOpportunityInput[] {
  const maxListings = options?.maxListings ?? 15;
  const requireAdminVerification = options?.requireAdminVerification ?? true;
  const sourceUrl = 'https://www.vidyasaarathi.co.in/Vidyasaarathi/scholarship';
  const nowIso = new Date().toISOString();

  const arrayMatch =
    html.match(/var\s+\w+\s*=\s*(\[\s*\{[\s\S]*?"smScholarshipName"[\s\S]*?\])\s*;/i) ??
    html.match(/var\s+\w+\s*=\s*(\[\s*\{[\s\S]*?smScholarshipName[\s\S]*?\])\s*;/i);

  let rawRecords: unknown[] = [];
  if (arrayMatch) {
    try {
      const parsed = JSON.parse(arrayMatch[1]) as unknown;
      if (Array.isArray(parsed)) rawRecords = parsed;
    } catch {
      rawRecords = [];
    }
  }

  if (rawRecords.length === 0) {
    const jsonParseMatch = html.match(
      /JSON\.parse\(\s*(['"])(\[\s*\{[\s\S]*?smScholarshipName[\s\S]*?\])\1\s*\)/i,
    );
    if (jsonParseMatch) {
      try {
        const unescaped = jsonParseMatch[2]
          .replace(/\\'/g, "'")
          .replace(/\\"/g, '"');
        const parsed = JSON.parse(unescaped) as unknown;
        if (Array.isArray(parsed)) rawRecords = parsed;
      } catch {
        rawRecords = [];
      }
    }
  }

  const results: UpsertOpportunityInput[] = [];
  for (const rawItem of rawRecords) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;
    const rawName =
      typeof item.smScholarshipName === 'string'
        ? decodeHtmlEntities(item.smScholarshipName)
        : '';
    if (!rawName) continue;
    if (String(item.smSchemeClosed ?? '').toUpperCase() === 'Y') continue;

    const deadlineDate = parseDmyDateToIso(
      typeof item.smSchemeEndDate === 'string' ? item.smSchemeEndDate : null,
    );
    const startDate = parseDmyDateToIso(
      typeof item.smSchemeStartDate === 'string' ? item.smSchemeStartDate : null,
    );
    const status = computeStatusFromDeadline(deadlineDate);
    if (status === 'closed') continue;

    const org =
      typeof item.smEntityName === 'string' && item.smEntityName.trim()
        ? decodeHtmlEntities(item.smEntityName.trim())
        : 'Protean eGov / Vidyasaarathi Corporate Trust';

    const rawAmount = Number.parseFloat(
      String(item.smScholarshipAmount ?? '').replace(/,/g, ''),
    );
    const stipend =
      Number.isFinite(rawAmount) && rawAmount > 0
        ? `₹${Math.round(rawAmount).toLocaleString('en-IN')}`
        : null;
    const benefits = stipend
      ? `Corporate/CSR scholarship grant up to ${stipend} administered by ${org} on Vidyasaarathi.`
      : `Scholarship scheme administered by ${org} on Vidyasaarathi.`;

    const rawIncome = Number.parseFloat(
      String(item.smFamilyIncomeMax ?? '').replace(/,/g, ''),
    );
    const incomeLimit =
      Number.isFinite(rawIncome) && rawIncome >= 10_000
        ? Math.round(rawIncome)
        : null;

    const rawPct = Number.parseFloat(
      String(item.smMinPercentage ?? '').replace(/%/g, ''),
    );
    const minimumCgpa =
      Number.isFinite(rawPct) && rawPct >= 30 && rawPct <= 99 ? rawPct : null;

    const levelName =
      typeof item.smLevelName === 'string'
        ? decodeHtmlEntities(item.smLevelName)
        : '';
    const courseName =
      typeof item.smCourseName === 'string'
        ? decodeHtmlEntities(item.smCourseName)
        : '';

    const rawState =
      typeof item.smSchemeStateCriteriaValue === 'string'
        ? decodeHtmlEntities(item.smSchemeStateCriteriaValue)
        : '';
    const state =
      !rawState ||
      rawState.toLowerCase() === 'all' ||
      rawState.toLowerCase() === 'all india'
        ? 'All India'
        : rawState;

    const rawGender = String(item.smSchemeGenderCriteria ?? '').trim().toUpperCase();
    const genderEligibility =
      rawGender === 'F' || rawGender === 'FEMALE'
        ? 'Female'
        : rawGender === 'M' || rawGender === 'MALE'
          ? 'Male'
          : null;

    const rawCat =
      typeof item.smSchemeCategoryCriteria === 'string'
        ? decodeHtmlEntities(item.smSchemeCategoryCriteria)
        : '';
    const categoryEligibility =
      rawCat &&
      rawCat.toLowerCase() !== 'all' &&
      rawCat.toLowerCase() !== 'general'
        ? rawCat
            .split(/[,/]/)
            .map((c) => c.trim())
            .filter(Boolean)
        : null;

    const entityCode =
      typeof item.smEntityCode === 'string' ? item.smEntityCode.trim() : '';
    const staticFile =
      typeof item.smSchemeStaticHtmlFileName === 'string'
        ? item.smSchemeStaticHtmlFileName.trim()
        : '';
    const applicationUrl =
      entityCode && staticFile && !staticFile.startsWith('_')
        ? `https://www.vidyasaarathi.co.in/Vidyasaarathi/resources/${encodeURIComponent(entityCode)}/${staticFile}`
        : sourceUrl;

    const faqClean =
      typeof item.smFaq === 'string' && item.smFaq.trim()
        ? stripInternshalaHtmlSection(item.smFaq).slice(0, 350)
        : '';
    const pctNote =
      typeof item.smSchemeMinPercentageCriteria === 'string' &&
      item.smSchemeMinPercentageCriteria.trim()
        ? decodeHtmlEntities(item.smSchemeMinPercentageCriteria)
        : null;

    const eligibility = [
      levelName ? `Education Level: ${levelName}.` : null,
      courseName ? `Eligible Courses: ${courseName}.` : null,
      pctNote
        ? `Academic Criteria: ${pctNote}.`
        : minimumCgpa !== null
          ? `Minimum ${minimumCgpa}% marks required.`
          : null,
      incomeLimit !== null
        ? `Annual family income limit: up to ₹${incomeLimit.toLocaleString('en-IN')}.`
        : null,
      genderEligibility ? `Gender eligibility: ${genderEligibility}.` : null,
      faqClean || null,
    ]
      .filter(Boolean)
      .join(' ');

    const docsInstruction =
      typeof item.smRequiredCertificatesInstruction === 'string' &&
      item.smRequiredCertificatesInstruction.trim()
        ? stripInternshalaHtmlSection(item.smRequiredCertificatesInstruction)
            .split(/\n|;|•|\./)
            .map((d) => d.trim())
            .filter((d) => d.length >= 4)
            .slice(0, 8)
        : [];
    const requiredDocuments =
      docsInstruction.length > 0
        ? docsInstruction
        : [
            'Proof of Identity (Aadhaar Card)',
            'Previous Academic Marksheets',
            'Annual Family Income Certificate',
            'Bank Passbook Copy',
            'Current Year Admission / Fee Receipt',
          ];

    const missingDeadline = !deadlineDate;
    const isVerified = requireAdminVerification ? false : !missingDeadline;
    const verificationStatus: VerificationStatus = missingDeadline
      ? 'Pending Review'
      : isVerified
        ? 'Verified'
        : 'Discovered';

    results.push({
      name: rawName,
      description: `${rawName} offered by ${org} through the Vidyasaarathi scholarship portal.${courseName ? ` Applicable courses: ${courseName}.` : ''}`,
      opportunity_type: 'scholarship',
      government_level: 'private organization',
      state,
      organization: org,
      department: 'Vidyasaarathi Corporate & Trust Portal',
      eligibility:
        eligibility ||
        `Refer official Vidyasaarathi guidelines for ${rawName}.`,
      age_min: null,
      age_max: null,
      qualification: inferVidyasaarathiQualification(levelName, courseName),
      academic_year: levelName || null,
      branch:
        courseName && courseName.toLowerCase() !== 'all'
          ? courseName
          : 'All Streams',
      minimum_cgpa: minimumCgpa,
      income_limit: incomeLimit,
      category_eligibility: categoryEligibility,
      gender_eligibility: genderEligibility,
      disability_eligibility: null,
      benefits,
      stipend,
      location: state,
      mode: 'Remote',
      application_start_date: startDate,
      application_deadline: deadlineDate,
      source_published_at: startDate,
      application_process: [
        'Register / log in on vidyasaarathi.co.in using Aadhaar-verified student profile.',
        `Search for "${rawName}" and verify course, marks, and income criteria.`,
        'Upload required certificates and submit the online scholarship form.',
      ],
      required_documents: requiredDocuments,
      application_url: applicationUrl,
      source_url: sourceUrl,
      status: missingDeadline ? 'open' : status,
      verification_status: verificationStatus,
      is_verified: isVerified,
      needs_manual_review: missingDeadline,
      confidence_score: missingDeadline ? 0.8 : 0.92,
      review_notes: missingDeadline
        ? 'Missing explicit application deadline on Vidyasaarathi record.'
        : null,
      last_verified_at: nowIso,
    });

    if (results.length >= maxListings) break;
  }

  return results;
}

export async function ingestFromVidyasaarathi(options?: {
  maxListings?: number;
  requireAdminVerification?: boolean;
}): Promise<{
  opportunities: UpsertOpportunityInput[];
  groundedSourceUrls: string[];
}> {
  const targetUrl =
    'https://www.vidyasaarathi.co.in/Vidyasaarathi/scholarship';
  await checkRobotsTxtAllowed(targetUrl);
  const res = await fetchWithRetry(targetUrl, 2);
  const html = await res.text();
  const opportunities = parseVidyasaarathiScholarshipsHtml(html, options);
  if (opportunities.length === 0) {
    throw new Error(
      'Unable to parse active scholarship listings from Vidyasaarathi.',
    );
  }
  const sourceUrls = [
    targetUrl,
    ...opportunities.map((o) => o.application_url),
  ];
  return {
    opportunities,
    groundedSourceUrls: [...new Set(sourceUrls)],
  };
}

export function parseBuddy4StudySitemapUrls(
  sitemapXml: string,
  limit = 18,
): string[] {
  const allUrls: string[] = [];
  for (const m of sitemapXml.matchAll(
    /<loc>\s*(https:\/\/www\.buddy4study\.com\/scholarship\/[^<\s]+)\s*<\/loc>/gi,
  )) {
    const url = m[1].trim();
    if (!url.includes('/demo')) {
      allUrls.push(url);
    }
  }

  const prioritized: string[] = [];
  const seen = new Set<string>();
  // Reverse scan prioritizes newest schemes appended toward the tail of sitemap1.xml
  for (let i = allUrls.length - 1; i >= 0; i--) {
    const u = allUrls[i];
    if (/202[6-9]|2026-27/i.test(u) && !seen.has(u)) {
      seen.add(u);
      prioritized.push(u);
      if (prioritized.length >= limit) return prioritized;
    }
  }
  for (let i = allUrls.length - 1; i >= 0 && prioritized.length < limit; i--) {
    const u = allUrls[i];
    if (!seen.has(u)) {
      seen.add(u);
      prioritized.push(u);
    }
  }
  return prioritized;
}

export function parseBuddy4StudyNextData(
  html: string,
  pageUrl: string,
  options?: { requireAdminVerification?: boolean },
): UpsertOpportunityInput[] {
  const match = html.match(
    /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i,
  );
  if (!match) return [];

  let nextData: Record<string, unknown>;
  try {
    nextData = JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return [];
  }

  const props =
    nextData.props && typeof nextData.props === 'object'
      ? (nextData.props as Record<string, unknown>)
      : null;
  const pageProps =
    props?.pageProps && typeof props.pageProps === 'object'
      ? (props.pageProps as Record<string, unknown>)
      : null;
  const wrap =
    pageProps?.scholarship && typeof pageProps.scholarship === 'object'
      ? (pageProps.scholarship as Record<string, unknown>)
      : null;
  if (!wrap) return [];

  const requireAdminVerification = options?.requireAdminVerification ?? true;
  const sourceUrl = 'https://www.buddy4study.com/scholarships';
  const nowIso = new Date().toISOString();
  const records: UpsertOpportunityInput[] = [];

  // Case A: Standard detail scholarship object
  if (wrap.scholarship && typeof wrap.scholarship === 'object') {
    const sch = wrap.scholarship as Record<string, unknown>;
    const rawKind = String(sch.oppurtunityType ?? sch.opportunityType ?? '').toLowerCase();
    if (rawKind.includes('loan')) return [];

    const oppType: OpportunityKind = rawKind.includes('intern')
      ? 'internship'
      : rawKind.includes('fellow')
        ? 'fellowship'
        : 'scholarship';

    const name =
      typeof sch.scholarshipName === 'string'
        ? decodeHtmlEntities(sch.scholarshipName)
        : '';
    if (!name) return [];

    const deadlineDate = parseIsoDateOnly(
      typeof sch.deadlineDate === 'string' ? sch.deadlineDate : null,
    );
    const startDate = parseIsoDateOnly(
      typeof sch.applicationLaunchDate === 'string'
        ? sch.applicationLaunchDate
        : null,
    );
    const status = computeStatusFromDeadline(deadlineDate);
    if (status === 'closed') return [];

    const providers = Array.isArray(sch.scholarshipProviders)
      ? sch.scholarshipProviders
      : [];
    const firstProv =
      providers[0] && typeof providers[0] === 'object'
        ? (providers[0] as Record<string, unknown>)
        : null;
    const organization =
      firstProv && typeof firstProv.providerName === 'string' && firstProv.providerName.trim()
        ? decodeHtmlEntities(firstProv.providerName)
        : 'Buddy4Study Verified Sponsor';

    const bodies = Array.isArray(sch.scholarshipBodyMultilinguals)
      ? sch.scholarshipBodyMultilinguals
      : [];
    const body =
      bodies[0] && typeof bodies[0] === 'object'
        ? (bodies[0] as Record<string, unknown>)
        : null;

    const eligibilityText =
      body && typeof body.eligibility === 'string'
        ? stripInternshalaHtmlSection(body.eligibility)
        : '';
    const awardText =
      body && typeof body.award === 'string'
        ? stripInternshalaHtmlSection(body.award)
        : '';
    const aboutText =
      typeof sch.aboutProgram === 'string'
        ? stripInternshalaHtmlSection(sch.aboutProgram)
        : body && typeof body.description === 'string'
          ? stripInternshalaHtmlSection(body.description)
          : '';

    const combinedText = `${name} ${eligibilityText} ${aboutText}`;
    const incomeLimit = extractIncomeLimitInr(combinedText);
    const minimumCgpa = extractMinPercentageOrCgpa(combinedText);
    const { ageMin, ageMax } = extractAgeRange(combinedText);
    const qualification = inferInternshalaQualification(combinedText);

    const genderEligibility = /\bgirl|female|women\b/i.test(combinedText)
      ? 'Female'
      : null;

    const docs: string[] = [];
    if (Array.isArray(sch.scholarshipDocuments)) {
      for (const doc of sch.scholarshipDocuments) {
        if (!doc || typeof doc !== 'object') continue;
        const dRec = doc as Record<string, unknown>;
        const label =
          typeof dRec.documentName === 'string'
            ? dRec.documentName.trim()
            : typeof dRec.docName === 'string'
              ? dRec.docName.trim()
              : '';
        if (label && !docs.includes(label)) docs.push(label);
      }
    }

    const webLinks = Array.isArray(sch.scholarshipWebsiteLinks)
      ? sch.scholarshipWebsiteLinks
      : [];
    const firstLink =
      webLinks[0] && typeof webLinks[0] === 'object'
        ? String((webLinks[0] as Record<string, unknown>).websiteUrl ?? '').trim()
        : '';
    const applicationUrl = isValidHttpUrl(firstLink) ? firstLink : pageUrl;

    const missingDeadline = !deadlineDate;
    const isVerified = requireAdminVerification ? false : !missingDeadline;
    const verificationStatus: VerificationStatus = missingDeadline
      ? 'Pending Review'
      : isVerified
        ? 'Verified'
        : 'Discovered';

    records.push({
      name,
      description:
        (aboutText || `${name} administered by ${organization} via Buddy4Study.`).slice(
          0,
          900,
        ),
      opportunity_type: oppType,
      government_level: 'private organization',
      state: 'All India',
      organization,
      department: 'Buddy4Study Aggregated Listing',
      eligibility:
        eligibilityText.slice(0, 800) ||
        `Check official Buddy4Study scheme listing for ${name}.`,
      age_min: ageMin,
      age_max: ageMax,
      qualification,
      academic_year: null,
      branch: null,
      minimum_cgpa: minimumCgpa,
      income_limit: incomeLimit,
      category_eligibility: null,
      gender_eligibility: genderEligibility,
      disability_eligibility: null,
      benefits: awardText.slice(0, 500) || null,
      stipend: awardText ? awardText.slice(0, 140) : null,
      location: 'All India',
      mode: 'Remote',
      application_start_date: startDate,
      application_deadline: deadlineDate,
      source_published_at: startDate,
      application_process: [
        'Open the official scholarship page on Buddy4Study.',
        'Verify your academic, domicile, and family income criteria.',
        'Complete the online application form and upload supporting documents.',
      ],
      required_documents:
        docs.length > 0
          ? docs
          : [
              'Photo Identity Proof (Aadhaar Card)',
              'Previous Academic Marksheets',
              'Family Income Proof',
              'Current Year Admission / Fee Receipt',
            ],
      application_url: applicationUrl,
      source_url: sourceUrl,
      status: missingDeadline ? 'open' : status,
      verification_status: verificationStatus,
      is_verified: isVerified,
      needs_manual_review: missingDeadline,
      confidence_score: missingDeadline ? 0.78 : 0.9,
      review_notes: missingDeadline
        ? 'Missing explicit application deadline in Buddy4Study __NEXT_DATA__.'
        : null,
      last_verified_at: nowIso,
    });

    return records;
  }

  // Case B: Brand-page umbrella containing multiple sub-scholarships
  if (wrap.brandPage && typeof wrap.brandPage === 'object') {
    const brand = wrap.brandPage as Record<string, unknown>;
    const programName =
      typeof brand.programName === 'string'
        ? decodeHtmlEntities(brand.programName)
        : '';
    const aboutProgram =
      typeof brand.aboutProgram === 'string'
        ? stripInternshalaHtmlSection(brand.aboutProgram)
        : '';
    const organization =
      typeof brand.providerName === 'string' && brand.providerName.trim()
        ? decodeHtmlEntities(brand.providerName)
        : programName || 'Buddy4Study Verified Sponsor';
    const subScholarships = Array.isArray(brand.scholarships)
      ? brand.scholarships
      : [];

    for (const rawSub of subScholarships) {
      if (!rawSub || typeof rawSub !== 'object') continue;
      const sub = rawSub as Record<string, unknown>;
      const subTitle =
        typeof sub.scholarshipName === 'string'
          ? decodeHtmlEntities(sub.scholarshipName)
          : '';
      const fullName =
        programName && subTitle
          ? `${programName} — ${subTitle}`
          : subTitle || programName;
      if (!fullName) continue;

      const deadlineDate = parseIsoDateOnly(
        typeof sub.deadline === 'string' ? sub.deadline : null,
      );
      const status = computeStatusFromDeadline(deadlineDate);
      if (status === 'closed') continue;

      const eligibilityText =
        typeof sub.eligibility === 'string'
          ? stripInternshalaHtmlSection(sub.eligibility)
          : '';
      const benefitsText =
        typeof sub.benefits === 'string'
          ? stripInternshalaHtmlSection(sub.benefits)
          : '';

      const combined = `${fullName} ${eligibilityText} ${aboutProgram}`;
      const missingDeadline = !deadlineDate;
      const isVerified = requireAdminVerification ? false : !missingDeadline;
      const verificationStatus: VerificationStatus = missingDeadline
        ? 'Pending Review'
        : isVerified
          ? 'Verified'
          : 'Discovered';

      records.push({
        name: fullName,
        description:
          (aboutProgram || `${fullName} listed via Buddy4Study.`).slice(0, 900),
        opportunity_type: 'scholarship',
        government_level: 'private organization',
        state: 'All India',
        organization,
        department: 'Buddy4Study Aggregated Listing',
        eligibility:
          eligibilityText.slice(0, 800) ||
          `Refer official Buddy4Study eligibility details for ${fullName}.`,
        age_min: extractAgeRange(combined).ageMin,
        age_max: extractAgeRange(combined).ageMax,
        qualification: inferInternshalaQualification(combined),
        academic_year: null,
        branch: null,
        minimum_cgpa: extractMinPercentageOrCgpa(combined),
        income_limit: extractIncomeLimitInr(combined),
        category_eligibility: null,
        gender_eligibility: /\bgirl|female|women\b/i.test(combined)
          ? 'Female'
          : null,
        disability_eligibility: null,
        benefits: benefitsText.slice(0, 500) || null,
        stipend: benefitsText ? benefitsText.slice(0, 140) : null,
        location: 'All India',
        mode: 'Remote',
        application_start_date: null,
        application_deadline: deadlineDate,
        application_process: [
          'Visit the official Buddy4Study program page via Apply Now.',
          'Select the relevant track and submit your application online.',
        ],
        required_documents: [
          'Photo Identity Proof (Aadhaar Card)',
          'Academic Marksheets',
          'Family Income Certificate',
        ],
        application_url: pageUrl,
        source_url: sourceUrl,
        status: missingDeadline ? 'open' : status,
        verification_status: verificationStatus,
        is_verified: isVerified,
        needs_manual_review: missingDeadline,
        confidence_score: missingDeadline ? 0.78 : 0.88,
        review_notes: missingDeadline
          ? 'Missing explicit deadline in Buddy4Study brandPage record.'
          : null,
        last_verified_at: nowIso,
      });
    }
  }

  return records;
}

export async function ingestFromBuddy4Study(options?: {
  maxListings?: number;
  requireAdminVerification?: boolean;
}): Promise<{
  opportunities: UpsertOpportunityInput[];
  groundedSourceUrls: string[];
}> {
  const listingUrl = 'https://www.buddy4study.com/scholarships';
  const sitemapUrl = 'https://www.buddy4study.com/sitemap1.xml';
  const maxListings = options?.maxListings ?? 8;

  await checkRobotsTxtAllowed(listingUrl);
  await checkRobotsTxtAllowed(sitemapUrl);

  const sitemapRes = await fetchWithRetry(sitemapUrl, 2);
  const sitemapXml = await sitemapRes.text();
  const candidateUrls = parseBuddy4StudySitemapUrls(
    sitemapXml,
    maxListings * 2 + 4,
  );

  if (candidateUrls.length === 0) {
    throw new Error(
      'Unable to discover scholarship URLs from buddy4study.com/sitemap1.xml.',
    );
  }

  const opportunities: UpsertOpportunityInput[] = [];
  const sourceUrls = new Set<string>([listingUrl, sitemapUrl]);

  for (const detailUrl of candidateUrls) {
    if (opportunities.length >= maxListings) break;
    try {
      await checkRobotsTxtAllowed(detailUrl);
      const detailRes = await fetchWithRetry(detailUrl, 1);
      const html = await detailRes.text();
      const extracted = parseBuddy4StudyNextData(html, detailUrl, {
        requireAdminVerification: options?.requireAdminVerification ?? true,
      });
      if (extracted.length > 0) {
        sourceUrls.add(detailUrl);
        for (const rec of extracted) {
          opportunities.push(rec);
          if (opportunities.length >= maxListings) break;
        }
      }
    } catch {
      // Skip individual unreachable or disallowed detail pages cleanly
      continue;
    }
  }

  if (opportunities.length === 0) {
    throw new Error(
      'No active scholarships could be parsed from Buddy4Study sitemap pages.',
    );
  }

  return {
    opportunities,
    groundedSourceUrls: [...sourceUrls],
  };
}

function stripHtmlToCleanText(html: string, baseUrl: string): {
  cleanedText: string;
  links: string[];
} {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');

  const links: string[] = [];
  const seen = new Set<string>();
  for (const m of withoutScripts.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const rawHref = m[1].trim();
    if (
      !rawHref ||
      ['#', 'javascript:', 'mailto:', 'tel:'].some((prefix) =>
        rawHref.startsWith(prefix),
      )
    ) {
      continue;
    }
    try {
      const abs = new URL(rawHref, baseUrl).href;
      const label = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' '));
      const formatted = label ? `${label}: ${abs}` : abs;
      if (!seen.has(abs)) {
        seen.add(abs);
        links.push(formatted);
      }
    } catch {
      continue;
    }
  }

  const text = decodeHtmlEntities(withoutScripts.replace(/<[^>]+>/g, '\n'));
  const lower = text.toLowerCase();
  for (const marker of CAPTCHA_MARKERS) {
    if (lower.includes(marker)) {
      const err = new Error(
        'Source page returned CAPTCHA or bot verification challenge. Portal never bypasses access controls.',
      );
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }
  }

  return {
    cleanedText: text.slice(0, 35000),
    links: links.slice(0, 80),
  };
}

export async function extractStructuredOpportunitiesFromText(params: {
  cleanedText: string;
  sourceUrl: string;
  discoveredLinks?: string[];
  defaultGovLevel?: 'central' | 'state' | 'UT' | 'private organization';
  defaultState?: string | null;
  geminiClientOverride?: {
    generateStructuredJson: (prompt: string) => Promise<string>;
  };
}): Promise<UpsertOpportunityInput[]> {
  if (!params.cleanedText || params.cleanedText.trim().length < 40) {
    throw new Error(
      'Source yielded insufficient text content for opportunity extraction.',
    );
  }

  let rawJsonText = '';
  const systemPrompt = [
    'You are an information extraction engine for the India Schemes & Internships Intelligence Portal.',
    'Extract ONLY real government schemes, scholarships, fellowships, internships, and apprenticeships explicitly stated in the provided official source text.',
    'STRICT ZERO-FABRICATION RULES:',
    '1. If a field (deadline, age limit, income limit, CGPA, stipend, documents, URL) is not explicitly stated in the text, return null. Never guess or invent data.',
    '2. Preserve source_url exactly as the provided source URL.',
    '3. Set confidence_score between 0.0 and 1.0 and include uncertainty_notes whenever important details are missing or ambiguous.',
  ].join('\n');

  const userPrompt = [
    `Official Source URL: ${params.sourceUrl}`,
    `Default Government Level: ${params.defaultGovLevel ?? 'central'}`,
    `Default State: ${params.defaultState ?? 'All India'}`,
    params.discoveredLinks?.length
      ? `Discovered Official Links:\n${params.discoveredLinks.slice(0, 40).join('\n')}`
      : '',
    `Source Text:\n${params.cleanedText.slice(0, 28000)}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  if (params.geminiClientOverride) {
    rawJsonText = await params.geminiClientOverride.generateStructuredJson(
      `${systemPrompt}\n\n${userPrompt}`,
    );
  } else {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        'GEMINI_API_KEY is not configured on the server; cannot run Gemini structured extraction.',
      );
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            opportunities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  opportunity_type: { type: Type.STRING },
                  government_level: { type: Type.STRING },
                  state: { type: Type.STRING, nullable: true },
                  organization: { type: Type.STRING },
                  department: { type: Type.STRING, nullable: true },
                  eligibility: { type: Type.STRING },
                  age_min: { type: Type.INTEGER, nullable: true },
                  age_max: { type: Type.INTEGER, nullable: true },
                  qualification: { type: Type.STRING, nullable: true },
                  academic_year: { type: Type.STRING, nullable: true },
                  branch: { type: Type.STRING, nullable: true },
                  minimum_cgpa: { type: Type.NUMBER, nullable: true },
                  income_limit: { type: Type.INTEGER, nullable: true },
                  category_eligibility: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    nullable: true,
                  },
                  gender_eligibility: { type: Type.STRING, nullable: true },
                  disability_eligibility: { type: Type.STRING, nullable: true },
                  benefits: { type: Type.STRING, nullable: true },
                  stipend: { type: Type.STRING, nullable: true },
                  location: { type: Type.STRING, nullable: true },
                  mode: { type: Type.STRING, nullable: true },
                  application_start_date: { type: Type.STRING, nullable: true },
                  application_deadline: { type: Type.STRING, nullable: true },
                  source_publication_date: { type: Type.STRING, nullable: true },
                  application_process: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    nullable: true,
                  },
                  required_documents: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    nullable: true,
                  },
                  official_application_url: { type: Type.STRING, nullable: true },
                  source_url: { type: Type.STRING },
                  application_status: { type: Type.STRING },
                  confidence_score: { type: Type.NUMBER },
                  uncertainty_notes: { type: Type.STRING, nullable: true },
                },
                required: [
                  'name',
                  'description',
                  'opportunity_type',
                  'organization',
                  'eligibility',
                  'source_url',
                ],
              },
            },
          },
          required: ['opportunities'],
        },
      },
    });
    rawJsonText = (response.text ?? '').trim();
  }

  let parsed: { opportunities?: unknown };
  try {
    parsed = JSON.parse(rawJsonText) as { opportunities?: unknown };
  } catch (err) {
    throw new Error(
      `Malformed JSON returned by Gemini extraction model: ${err instanceof Error ? err.message : 'parse error'}`,
    );
  }

  if (!Array.isArray(parsed?.opportunities)) {
    throw new Error(
      'Malformed Gemini extraction payload: missing "opportunities" array.',
    );
  }

  const nowIso = new Date().toISOString();
  const results: UpsertOpportunityInput[] = [];

  for (const rawItem of parsed.opportunities) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const description =
      typeof item.description === 'string' ? item.description.trim() : '';
    const organization =
      typeof item.organization === 'string' ? item.organization.trim() : '';
    const eligibility =
      typeof item.eligibility === 'string' ? item.eligibility.trim() : '';

    if (!name || !description || !organization || !eligibility) {
      continue;
    }

    const rawType = String(item.opportunity_type ?? '').toLowerCase();
    const oppType: OpportunityKind = rawType.includes('intern')
      ? 'internship'
      : rawType.includes('apprentice')
        ? 'apprenticeship'
        : rawType.includes('fellow')
          ? 'fellowship'
          : rawType.includes('scholar')
            ? 'scholarship'
            : 'scheme';

    const resolvedSourceUrl = isValidHttpUrl(
      typeof item.source_url === 'string' ? item.source_url : null,
    )
      ? (item.source_url as string).trim()
      : params.sourceUrl;

    const rawAppUrl =
      typeof item.official_application_url === 'string'
        ? item.official_application_url.trim()
        : typeof item.application_url === 'string'
          ? item.application_url.trim()
          : '';
    const hasDedicatedAppUrl = isValidHttpUrl(rawAppUrl);
    const resolvedAppUrl = hasDedicatedAppUrl ? rawAppUrl : resolvedSourceUrl;

    const deadline =
      typeof item.application_deadline === 'string' &&
      item.application_deadline.trim()
        ? item.application_deadline.trim()
        : null;

    const rawAppStatus = String(
      item.application_status ?? item.status ?? 'unknown',
    ).toLowerCase();
    const appStatus: OpportunityStatus =
      rawAppStatus === 'open' ||
      rawAppStatus === 'closing_soon' ||
      rawAppStatus === 'closed' ||
      rawAppStatus === 'upcoming'
        ? (rawAppStatus as OpportunityStatus)
        : 'unknown';

    const confidence =
      typeof item.confidence_score === 'number' &&
      Number.isFinite(item.confidence_score)
        ? Math.max(0, Math.min(1, item.confidence_score))
        : 0.65;

    const reviewReasons: string[] = [];
    if (confidence < 0.75) {
      reviewReasons.push(`Low extraction confidence (${confidence.toFixed(2)}).`);
    }
    if (!deadline) {
      reviewReasons.push('Missing application deadline in source.');
    }
    if (appStatus === 'unknown') {
      reviewReasons.push('Application open/closed status unconfirmed.');
    }
    if (!hasDedicatedAppUrl) {
      reviewReasons.push('No dedicated application URL found; defaulted to source_url.');
    }
    if (typeof item.uncertainty_notes === 'string' && item.uncertainty_notes.trim()) {
      reviewReasons.push(item.uncertainty_notes.trim());
    }

    const needsReview = reviewReasons.length > 0;
    const isPastDeadline =
      deadline !== null &&
      !Number.isNaN(Date.parse(deadline)) &&
      Date.parse(deadline) < Date.now();
    const verificationStatus: VerificationStatus =
      appStatus === 'closed' || isPastDeadline
        ? 'Expired'
        : needsReview
          ? 'Pending Review'
          : 'Discovered';

    results.push({
      name,
      description,
      opportunity_type: oppType,
      government_level: params.defaultGovLevel ?? 'central',
      state:
        typeof item.state === 'string' && item.state.trim()
          ? item.state.trim()
          : params.defaultState?.trim() || 'All India',
      organization,
      department:
        typeof item.department === 'string' && item.department.trim()
          ? item.department.trim()
          : null,
      eligibility,
      age_min: typeof item.age_min === 'number' ? item.age_min : null,
      age_max: typeof item.age_max === 'number' ? item.age_max : null,
      qualification:
        typeof item.qualification === 'string' && item.qualification.trim()
          ? item.qualification.trim()
          : null,
      academic_year:
        typeof item.academic_year === 'string' && item.academic_year.trim()
          ? item.academic_year.trim()
          : null,
      branch:
        typeof item.branch === 'string' && item.branch.trim()
          ? item.branch.trim()
          : null,
      minimum_cgpa:
        typeof item.minimum_cgpa === 'number' ? item.minimum_cgpa : null,
      income_limit:
        typeof item.income_limit === 'number' ? item.income_limit : null,
      category_eligibility: Array.isArray(item.category_eligibility)
        ? item.category_eligibility.map(String)
        : null,
      gender_eligibility:
        typeof item.gender_eligibility === 'string' &&
        item.gender_eligibility.trim()
          ? item.gender_eligibility.trim()
          : null,
      disability_eligibility:
        typeof item.disability_eligibility === 'string' &&
        item.disability_eligibility.trim()
          ? item.disability_eligibility.trim()
          : null,
      benefits:
        typeof item.benefits === 'string' && item.benefits.trim()
          ? item.benefits.trim()
          : null,
      stipend:
        typeof item.stipend === 'string' && item.stipend.trim()
          ? item.stipend.trim()
          : null,
      location:
        typeof item.location === 'string' && item.location.trim()
          ? item.location.trim()
          : typeof item.state === 'string' && item.state.trim()
            ? item.state.trim()
            : 'All India',
      mode:
        typeof item.mode === 'string' && item.mode.trim()
          ? item.mode.trim()
          : null,
      application_start_date:
        typeof item.application_start_date === 'string' &&
        item.application_start_date.trim()
          ? item.application_start_date.trim()
          : null,
      application_deadline: deadline,
      source_published_at:
        typeof item.source_publication_date === 'string' &&
        item.source_publication_date.trim()
          ? item.source_publication_date.trim()
          : null,
      application_process: Array.isArray(item.application_process)
        ? item.application_process.map(String)
        : null,
      required_documents: Array.isArray(item.required_documents)
        ? item.required_documents.map(String)
        : null,
      application_url: resolvedAppUrl,
      source_url: resolvedSourceUrl,
      status: appStatus,
      verification_status: verificationStatus,
      is_verified: false,
      needs_manual_review: needsReview,
      confidence_score: confidence,
      review_notes: reviewReasons.length > 0 ? reviewReasons.join(' ') : null,
      last_verified_at: nowIso,
    });
  }

  return results;
}

export async function fetchWithRetry(
  url: string,
  maxRetries = 2,
): Promise<globalThis.Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      await enforceRateLimit(url);
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        headers: { 'User-Agent': BOT_USER_AGENT },
      });
      if (res.status === 401 || res.status === 403) {
        const err = new Error(
          `Source returned HTTP ${res.status} (access restricted). Extraction stopped without bypassing controls.`,
        );
        (err as Error & { statusCode?: number }).statusCode = 403;
        throw err;
      }
      if (res.status >= 500 && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }
      if (!res.ok) {
        const err = new Error(`Target source returned HTTP ${res.status}.`);
        (err as Error & { statusCode?: number }).statusCode = 502;
        throw err;
      }
      return res;
    } catch (err) {
      if ((err as Error & { statusCode?: number }).statusCode === 403) {
        throw err;
      }
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }
    }
  }
  const finalErr = new Error(
    `Failed to fetch source URL after retries: ${lastErr instanceof Error ? lastErr.message : 'network error'}`,
  );
  (finalErr as Error & { statusCode?: number }).statusCode = 502;
  throw finalErr;
}

export interface SyncSourceResult {
  source: SourceRecord;
  job: ExtractionJobRecord;
  records: StoredOpportunity[];
  message: string;
}

export async function syncRegisteredSource(
  sourceId: number,
  options?: {
    triggerType?: 'manual' | 'scheduled';
    allowInactive?: boolean;
    geminiClientOverride?: {
      generateStructuredJson: (prompt: string) => Promise<string>;
    };
  },
): Promise<SyncSourceResult> {
  const source = getSourceById(sourceId);
  if (!source) {
    const err = new Error(`Source ${sourceId} was not found.`);
    (err as Error & { statusCode?: number }).statusCode = 404;
    throw err;
  }

  if (!source.active && !options?.allowInactive) {
    const err = new Error(
      `Source "${source.name}" is inactive (${source.last_sync_status}). Enable it before syncing.`,
    );
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  if (inFlightSourceSyncs.has(sourceId)) {
    const err = new Error(
      `A sync job is already running for source "${source.name}".`,
    );
    (err as Error & { statusCode?: number }).statusCode = 409;
    throw err;
  }

  inFlightSourceSyncs.add(sourceId);
  const job = createExtractionJob({
    source_id: source.id,
    source_name: source.name,
    trigger_type: options?.triggerType ?? 'manual',
  });
  updateSourceSyncState(source.id, {
    last_sync_status: 'running',
    last_error_message: null,
  });

  try {
    const safeUrl = validateSafePublicUrl(source.source_url);
    await checkRobotsTxtAllowed(safeUrl);

    let extractedItems: UpsertOpportunityInput[] = [];

    if (safeUrl.includes('scholarships.gov.in/All-Scholarships')) {
      const nsp = await ingestFromNationalScholarshipPortal(undefined, true);
      extractedItems = nsp.opportunities.map((item) => ({
        ...item,
        verification_status: item.needs_manual_review
          ? 'Pending Review'
          : 'Discovered',
        is_verified: false,
      }));
    } else if (safeUrl.includes('internship.aicte-india.org/internships')) {
      const aicte = await ingestFromAicteInternshipPortal();
      extractedItems = aicte.opportunities;
    } else if (safeUrl.includes('internshala.com/internships')) {
      const internshala = await ingestFromInternshala({
        maxListings: 10,
        requireAdminVerification: true,
      });
      extractedItems = internshala.opportunities;
    } else if (safeUrl.includes('unstop.com/internships')) {
      const unstop = await ingestFromUnstop({
        maxListings: 10,
        requireAdminVerification: true,
      });
      extractedItems = unstop.opportunities;
    } else if (safeUrl.includes('vidyasaarathi.co.in/Vidyasaarathi/scholarship')) {
      const vidya = await ingestFromVidyasaarathi({
        maxListings: 15,
        requireAdminVerification: true,
      });
      extractedItems = vidya.opportunities;
    } else if (safeUrl.includes('buddy4study.com/scholarships')) {
      const b4s = await ingestFromBuddy4Study({
        maxListings: 8,
        requireAdminVerification: true,
      });
      extractedItems = b4s.opportunities;
    } else {
      const response = await fetchWithRetry(safeUrl, 2);
      const contentType = (response.headers.get('content-type') ?? '').toLowerCase();

      if (
        contentType.includes('application/pdf') ||
        safeUrl.toLowerCase().endsWith('.pdf')
      ) {
        const buf = new Uint8Array(await response.arrayBuffer());
        const pdfText = await fetchPdfTextFromBuffer(buf);
        if (!pdfText || pdfText.length < 30) {
          throw new Error('No readable text found in source PDF.');
        }
        extractedItems = await extractStructuredOpportunitiesFromText({
          cleanedText: pdfText,
          sourceUrl: safeUrl,
          defaultGovLevel: source.government_level,
          defaultState: source.state,
          geminiClientOverride: options?.geminiClientOverride,
        });
      } else {
        const html = await response.text();
        const { cleanedText, links } = stripHtmlToCleanText(html, safeUrl);
        if (cleanedText.length < 150) {
          updateSourceSyncState(source.id, { access_status: 'js_rendered' });
          throw new Error(
            'Source returned minimal HTML (likely a client-rendered SPA requiring Playwright or partner API access).',
          );
        }
        extractedItems = await extractStructuredOpportunitiesFromText({
          cleanedText,
          sourceUrl: safeUrl,
          discoveredLinks: links,
          defaultGovLevel: source.government_level,
          defaultState: source.state,
          geminiClientOverride: options?.geminiClientOverride,
        });
      }
    }

    const persisted = upsertOpportunities(extractedItems, source.category, {
      preserveVerified: false,
      sourceId: source.id,
      actor: options?.triggerType === 'scheduled' ? 'scheduler' : 'admin',
    });

    const nowIso = new Date().toISOString();
    const updatedSource = updateSourceSyncState(source.id, {
      last_fetched_at: nowIso,
      last_sync_status: 'completed',
      opportunities_discovered: extractedItems.length,
      records_updated: persisted.updated,
      last_error_message: null,
    });
    const completedJob = finishExtractionJob(job.id, {
      status: 'completed',
      records_extracted: extractedItems.length,
      records_created: persisted.created,
      records_updated: persisted.updated,
      error_message: null,
    });

    return {
      source: updatedSource ?? source,
      job: completedJob ?? job,
      records: persisted.records,
      message: `Synced "${source.name}": ${extractedItems.length} discovered (${persisted.created} created, ${persisted.updated} updated).`,
    };
  } catch (err) {
    const statusCode = (err as Error & { statusCode?: number }).statusCode;
    const msg =
      err instanceof Error ? err.message : 'Unexpected sync failure.';
    const isRestricted = statusCode === 403;

    updateSourceSyncState(source.id, {
      last_sync_status: isRestricted ? 'access_restricted' : 'failed',
      last_error_message: msg,
      ...(isRestricted ? { access_status: 'access_restricted' } : {}),
    });
    finishExtractionJob(job.id, {
      status: 'failed',
      error_message: msg,
    });
    throw err;
  } finally {
    inFlightSourceSyncs.delete(sourceId);
  }
}

async function tryGeminiSearchGrounding(params: {
  opportunityType: OpportunityTypeFilter;
  profile?: NormalizedUserProfile;
}): Promise<{
  opportunities: UpsertOpportunityInput[];
  groundedSourceUrls: string[];
} | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const portals = OFFICIAL_PORTAL_GUIDANCE[params.opportunityType];
    const searchPrompt = [
      `Find 12 real, active or recurring official Indian ${params.opportunityType === 'all' ? 'government schemes, scholarships, internships, and apprenticeships' : params.opportunityType} from verified portals: ${portals}.`,
      params.profile?.state
        ? `Include national (All India) and ${params.profile.state} state/UT programs.`
        : 'Include All India central and major state programs.',
      'Return exact names, ministries, eligibility criteria, benefits/stipends, deadlines, required documents, and real .gov.in/.nic.in/.ac.in/.aicte-india.org URLs.',
    ].join('\n');

    const groundedRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: searchPrompt,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const groundedText = (groundedRes.text ?? '').trim();
    if (!groundedText) return null;

    const groundingChunks =
      groundedRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const groundedWebSources: Array<{ title: string; uri: string }> = [];
    const seen = new Set<string>();
    for (const chunk of groundingChunks) {
      const uri = chunk.web?.uri?.trim();
      if (uri && isValidHttpUrl(uri) && !seen.has(uri)) {
        seen.add(uri);
        groundedWebSources.push({
          title: chunk.web?.title?.trim() || 'Official Source',
          uri,
        });
      }
    }

    const structuredRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        'Extract structured JSON opportunity records strictly from the verified findings and grounded URLs below.',
        groundedWebSources.map((s) => `- ${s.title}: ${s.uri}`).join('\n'),
        groundedText.slice(0, 24000),
      ].join('\n\n'),
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            opportunities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  opportunity_type: { type: Type.STRING },
                  government_level: { type: Type.STRING },
                  state: { type: Type.STRING },
                  organization: { type: Type.STRING },
                  eligibility: { type: Type.STRING },
                  age_min: { type: Type.INTEGER },
                  age_max: { type: Type.INTEGER },
                  qualification: { type: Type.STRING },
                  branch: { type: Type.STRING },
                  minimum_cgpa: { type: Type.NUMBER },
                  income_limit: { type: Type.INTEGER },
                  category_eligibility: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  gender_eligibility: { type: Type.STRING },
                  benefits: { type: Type.STRING },
                  stipend: { type: Type.STRING },
                  application_deadline: { type: Type.STRING },
                  required_documents: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  application_process: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  application_url: { type: Type.STRING },
                  source_url: { type: Type.STRING },
                  status: { type: Type.STRING },
                },
                required: [
                  'name',
                  'description',
                  'opportunity_type',
                  'organization',
                  'eligibility',
                  'application_url',
                  'source_url',
                ],
              },
            },
          },
          required: ['opportunities'],
        },
      },
    });

    const parsed = JSON.parse((structuredRes.text ?? '{"opportunities":[]}').trim()) as {
      opportunities?: Array<Record<string, unknown>>;
    };
    const nowIso = new Date().toISOString();
    const mapped: UpsertOpportunityInput[] = [];

    for (const item of parsed.opportunities ?? []) {
      const name = String(item.name ?? '').trim();
      const org = String(item.organization ?? '').trim();
      const eligibility = String(item.eligibility ?? '').trim();
      const description = String(item.description ?? '').trim();
      const sourceUrl = String(item.source_url ?? '').trim();
      const appUrl = String(item.application_url ?? '').trim();
      if (
        !name ||
        !org ||
        !eligibility ||
        !description ||
        !isValidHttpUrl(sourceUrl) ||
        !isValidHttpUrl(appUrl)
      ) {
        continue;
      }

      const rawType = String(item.opportunity_type ?? '').toLowerCase();
      const oppType: OpportunityKind = rawType.includes('intern')
        ? 'internship'
        : rawType.includes('apprentice')
          ? 'apprenticeship'
          : rawType.includes('fellow')
            ? 'fellowship'
            : rawType.includes('scholar')
              ? 'scholarship'
              : 'scheme';

      mapped.push({
        name,
        description,
        opportunity_type: oppType,
        government_level: 'central',
        state: String(item.state ?? 'All India') || 'All India',
        organization: org,
        department: null,
        eligibility,
        age_min: typeof item.age_min === 'number' ? item.age_min : null,
        age_max: typeof item.age_max === 'number' ? item.age_max : null,
        qualification:
          typeof item.qualification === 'string' ? item.qualification : null,
        academic_year: null,
        branch: typeof item.branch === 'string' ? item.branch : null,
        minimum_cgpa:
          typeof item.minimum_cgpa === 'number' ? item.minimum_cgpa : null,
        income_limit:
          typeof item.income_limit === 'number' ? item.income_limit : null,
        category_eligibility: Array.isArray(item.category_eligibility)
          ? item.category_eligibility.map(String)
          : null,
        gender_eligibility:
          typeof item.gender_eligibility === 'string'
            ? item.gender_eligibility
            : null,
        disability_eligibility: null,
        benefits: typeof item.benefits === 'string' ? item.benefits : null,
        stipend: typeof item.stipend === 'string' ? item.stipend : null,
        location: String(item.state ?? 'All India') || 'All India',
        mode: 'Remote',
        application_start_date: null,
        application_deadline:
          typeof item.application_deadline === 'string'
            ? item.application_deadline
            : null,
        application_process: Array.isArray(item.application_process)
          ? item.application_process.map(String)
          : null,
        required_documents: Array.isArray(item.required_documents)
          ? item.required_documents.map(String)
          : null,
        application_url: appUrl,
        source_url: sourceUrl,
        status:
          item.status === 'closing_soon' || item.status === 'closed'
            ? item.status
            : 'open',
        is_verified: true,
        needs_manual_review: false,
        confidence_score: 0.9,
        last_verified_at: nowIso,
      });
    }

    if (mapped.length === 0) return null;
    return {
      opportunities: mapped,
      groundedSourceUrls: groundedWebSources.map((s) => s.uri),
    };
  } catch {
    return null;
  }
}

export interface IngestionRunResult {
  opportunities: UpsertOpportunityInput[];
  groundedSourceUrls: string[];
  querySummary: string;
}

export async function runOfficialSourceIngestion(params: {
  opportunityType: OpportunityTypeFilter;
  profile?: NormalizedUserProfile;
}): Promise<IngestionRunResult> {
  const allOpportunities: UpsertOpportunityInput[] = [];
  const allSources = new Set<string>();

  if (
    params.opportunityType === 'scholarships' ||
    params.opportunityType === 'all'
  ) {
    try {
      const nspData = await ingestFromNationalScholarshipPortal(
        params.profile,
        false,
      );
      allOpportunities.push(...nspData.opportunities);
      nspData.groundedSourceUrls.forEach((u) => allSources.add(u));
    } catch {
      // Continue to Vidyasaarathi, Buddy4Study, and Gemini grounding
    }

    try {
      const vidyaData = await ingestFromVidyasaarathi({
        maxListings: 10,
        requireAdminVerification: false,
      });
      allOpportunities.push(...vidyaData.opportunities);
      vidyaData.groundedSourceUrls.forEach((u) => allSources.add(u));
    } catch {
      // Continue
    }

    try {
      const b4sData = await ingestFromBuddy4Study({
        maxListings: 6,
        requireAdminVerification: false,
      });
      allOpportunities.push(...b4sData.opportunities);
      b4sData.groundedSourceUrls.forEach((u) => allSources.add(u));
    } catch {
      // Continue
    }
  }

  if (
    params.opportunityType === 'internships' ||
    params.opportunityType === 'all'
  ) {
    try {
      const internshalaData = await ingestFromInternshala({
        maxListings: 10,
        requireAdminVerification: false,
      });
      allOpportunities.push(...internshalaData.opportunities);
      internshalaData.groundedSourceUrls.forEach((u) => allSources.add(u));
    } catch {
      // Continue to Unstop, AICTE, and/or Gemini grounding
    }

    try {
      const unstopData = await ingestFromUnstop({
        maxListings: 10,
        requireAdminVerification: false,
      });
      allOpportunities.push(...unstopData.opportunities);
      unstopData.groundedSourceUrls.forEach((u) => allSources.add(u));
    } catch {
      // Continue
    }

    try {
      const aicteData = await ingestFromAicteInternshipPortal();
      allOpportunities.push(...aicteData.opportunities);
      aicteData.groundedSourceUrls.forEach((u) => allSources.add(u));
    } catch {
      // Fall through to Gemini Search Grounding below
    }
  }

  const wantsMpScholarship =
    params.opportunityType === 'scholarships' &&
    params.profile?.state?.toLowerCase() === 'madhya pradesh';

  if (
    allOpportunities.length === 0 ||
    params.opportunityType === 'schemes' ||
    params.opportunityType === 'apprenticeships' ||
    params.opportunityType === 'all' ||
    wantsMpScholarship
  ) {
    const geminiData = await tryGeminiSearchGrounding(params);
    if (geminiData) {
      allOpportunities.push(...geminiData.opportunities);
      geminiData.groundedSourceUrls.forEach((u) => allSources.add(u));
    }
  }

  if (allOpportunities.length === 0) {
    throw new Error(
      `No opportunities could be extracted for "${params.opportunityType}" right now. Official portal fetch or Gemini quota may be temporarily unavailable — please retry shortly.`,
    );
  }

  return {
    opportunities: allOpportunities,
    groundedSourceUrls: [...allSources],
    querySummary: `Ingested ${allOpportunities.length} opportunity records directly from ${allSources.size} live source URLs.`,
  };
}
