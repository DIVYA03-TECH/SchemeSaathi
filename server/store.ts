import fs from 'node:fs';
import path from 'node:path';
import type {
  AuditLogRecord,
  ExtractionJobRecord,
  OpportunityKind,
  OpportunityTypeFilter,
  SourceAccessStatus,
  SourceCategory,
  SourceRecord,
  SourceType,
  StoredOpportunity,
  VerificationStatus,
} from './types.ts';

function resolveDataDir(): string {
  return process.env.PORTAL_DATA_DIR?.trim()
    ? path.resolve(process.env.PORTAL_DATA_DIR.trim())
    : path.resolve(process.cwd(), '.data');
}

function getPaths() {
  const dir = resolveDataDir();
  return {
    dir,
    opportunities: path.join(dir, 'opportunities.json'),
    sources: path.join(dir, 'sources.json'),
    jobs: path.join(dir, 'extraction_jobs.json'),
    auditLogs: path.join(dir, 'audit_logs.json'),
  };
}

interface OpportunityStoreSchema {
  nextId: number;
  opportunities: StoredOpportunity[];
  lastIngestedAtByType: Partial<Record<OpportunityTypeFilter, string>>;
}

interface SourceStoreSchema {
  nextId: number;
  sources: SourceRecord[];
}

interface JobStoreSchema {
  nextId: number;
  jobs: ExtractionJobRecord[];
}

interface AuditStoreSchema {
  nextId: number;
  logs: AuditLogRecord[];
}

const TYPE_FILTER_MAP: Record<OpportunityTypeFilter, OpportunityKind[] | null> =
  {
    scholarships: ['scholarship'],
    internships: ['internship'],
    schemes: ['scheme'],
    apprenticeships: ['apprenticeship'],
    all: null,
  };

const DEFAULT_OFFICIAL_SOURCES: Array<
  Omit<
    SourceRecord,
    | 'id'
    | 'last_fetched_at'
    | 'opportunities_discovered'
    | 'records_updated'
    | 'created_at'
    | 'updated_at'
  >
> = [
  {
    name: 'National Scholarship Portal (NSP)',
    source_url: 'https://scholarships.gov.in/All-Scholarships',
    category: 'scholarships',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message: null,
    sync_interval_minutes: 1440,
    active: true,
    access_status: 'accessible',
    notes:
      'Official central, UGC, AICTE, and state scholarship schemes with downloadable PDF guidelines.',
  },
  {
    name: 'AICTE National Internship Portal',
    source_url: 'https://internship.aicte-india.org/internships',
    category: 'internships',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message: null,
    sync_interval_minutes: 720,
    active: true,
    access_status: 'accessible',
    notes:
      'Official AICTE internship listings across ministries, PSUs, and approved bodies (robots.txt allows public pages).',
  },
  {
    name: 'myScheme (National Portal for Government Schemes)',
    source_url: 'https://www.myscheme.gov.in/',
    category: 'schemes',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message:
      'Next.js static export SPA; requires headless JS rendering (Playwright) or official partner API access.',
    sync_interval_minutes: 1440,
    active: true,
    access_status: 'js_rendered',
    notes:
      'robots.txt permits /; client-side rendered React/Next.js application requiring Playwright or official API.',
  },
  {
    name: 'National Career Service (NCS)',
    source_url: 'https://www.ncs.gov.in/',
    category: 'internships',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message:
      'Angular client-side SPA; requires JS rendering or official NCS API integration.',
    sync_interval_minutes: 1440,
    active: true,
    access_status: 'js_rendered',
    notes:
      'Ministry of Labour & Employment portal; client-rendered SPA requiring headless browser or partner API.',
  },
  {
    name: 'Apprenticeship India (NAPS)',
    source_url: 'https://www.apprenticeshipindia.gov.in/',
    category: 'apprenticeships',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'access_restricted',
    last_error_message:
      'Returns HTTP 403 Forbidden on automated requests due to WAF/bot protection; disabled to respect access restrictions.',
    sync_interval_minutes: 1440,
    active: false,
    access_status: 'access_restricted',
    notes:
      'Direct automated crawling blocked by HTTP 403 WAF; disabled by default until official API access is obtained.',
  },
  {
    name: 'India.gov.in (National Portal of India)',
    source_url: 'https://www.india.gov.in/',
    category: 'schemes',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message: null,
    sync_interval_minutes: 1440,
    active: true,
    access_status: 'accessible',
    notes:
      'Official central government gateway linking ministry schemes and notifications.',
  },
  {
    name: 'Internshala',
    source_url: 'https://internshala.com/internships',
    category: 'internships',
    source_type: 'webpage',
    government_level: 'private organization',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message: null,
    sync_interval_minutes: 720,
    active: true,
    access_status: 'accessible',
    notes:
      'Public Internshala internship listings across Indian cities and Work From Home roles (robots.txt permits /internships and /internship/detail/).',
  },
  {
    name: 'Unstop Internships',
    source_url: 'https://unstop.com/internships',
    category: 'internships',
    source_type: 'API',
    government_level: 'private organization',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message: null,
    sync_interval_minutes: 720,
    active: true,
    access_status: 'accessible',
    notes:
      'Student and early-career internships on Unstop via official public API (robots.txt allows /api/public/* and /internship/).',
  },
  {
    name: 'PM Internship Scheme (MCA)',
    source_url: 'https://pminternship.mca.gov.in/',
    category: 'internships',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message:
      'Client-side government portal or restricted outside Indian/browser sessions; searched via Gemini grounding when direct fetch is unavailable.',
    sync_interval_minutes: 1440,
    active: true,
    access_status: 'js_rendered',
    notes:
      'Ministry of Corporate Affairs Prime Minister Internship Scheme (monthly stipend at top partner companies).',
  },
  {
    name: 'LinkedIn Internships (India)',
    source_url: 'https://www.linkedin.com/jobs/internship-jobs-india',
    category: 'internships',
    source_type: 'webpage',
    government_level: 'private organization',
    state: null,
    last_sync_status: 'access_restricted',
    last_error_message:
      'robots.txt specifies Disallow: / for automated crawlers without explicit whitelist permission; disabled to respect site policy.',
    sync_interval_minutes: 1440,
    active: false,
    access_status: 'access_restricted',
    notes:
      'Automated crawling prohibited by LinkedIn robots.txt policy; kept disabled by default.',
  },
  {
    name: 'Indeed India Internships',
    source_url: 'https://in.indeed.com/q-internship-jobs.html',
    category: 'internships',
    source_type: 'webpage',
    government_level: 'private organization',
    state: null,
    last_sync_status: 'access_restricted',
    last_error_message:
      'Returns HTTP 403 Forbidden on automated requests due to anti-bot protection; disabled to respect access controls.',
    sync_interval_minutes: 1440,
    active: false,
    access_status: 'access_restricted',
    notes:
      'Direct automated crawling blocked by HTTP 403 bot protection; disabled by default.',
  },
  {
    name: 'Skill India Digital Hub (SIDH)',
    source_url: 'https://www.skillindiadigital.gov.in/courses',
    category: 'schemes',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'access_restricted',
    last_error_message:
      'robots.txt specifies Disallow: / for general automated bots and requires Angular JS rendering; disabled for direct scraping.',
    sync_interval_minutes: 1440,
    active: false,
    access_status: 'access_restricted',
    notes:
      'Official MSDE skilling & certification portal; direct scraping blocked by robots.txt (searched via Gemini grounding).',
  },
  {
    name: 'Buddy4Study Scholarships',
    source_url: 'https://www.buddy4study.com/scholarships',
    category: 'scholarships',
    source_type: 'webpage',
    government_level: 'private organization',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message: null,
    sync_interval_minutes: 720,
    active: true,
    access_status: 'accessible',
    notes:
      'Aggregated government, CSR, and private scholarships via official sitemap and SSR __NEXT_DATA__ pages (permitted in robots.txt).',
  },
  {
    name: 'Vidyasaarathi Scholarship Portal',
    source_url: 'https://www.vidyasaarathi.co.in/Vidyasaarathi/scholarship',
    category: 'scholarships',
    source_type: 'webpage',
    government_level: 'private organization',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message: null,
    sync_interval_minutes: 720,
    active: true,
    access_status: 'accessible',
    notes:
      'Protean eGov corporate and trust scholarships with public server-rendered scheme catalog.',
  },
  {
    name: 'MP Scholarship Portal',
    source_url: 'https://scholarshipportal.mp.nic.in/',
    category: 'scholarships',
    source_type: 'webpage',
    government_level: 'state',
    state: 'Madhya Pradesh',
    last_sync_status: 'never_synced',
    last_error_message:
      'NIC state portal may require client-side rendering or domestic network routing; covered via Gemini grounding when unreachable directly.',
    sync_interval_minutes: 1440,
    active: true,
    access_status: 'js_rendered',
    notes:
      'Official Government of Madhya Pradesh state scholarship portal for post-matric and merit scholarships.',
  },
  {
    name: 'NATS (National Apprenticeship Training Scheme)',
    source_url: 'https://nats.education.gov.in/',
    category: 'apprenticeships',
    source_type: 'webpage',
    government_level: 'central',
    state: null,
    last_sync_status: 'never_synced',
    last_error_message:
      'Ministry of Education NATS portal may require JS session or domestic routing; covered via Gemini grounding when unreachable directly.',
    sync_interval_minutes: 1440,
    active: true,
    access_status: 'js_rendered',
    notes:
      'Official Ministry of Education portal for graduate, diploma, and technician apprentices.',
  },
];

function ensureDir(): void {
  const { dir } = getPaths();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
  ensureDir();
  const tmpFile = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpFile, filePath);
}

function deriveSchemeCategories(raw: {
  scheme_category?: string | null;
  scheme_categories?: string[] | null;
}): string[] {
  const list = [
    ...(Array.isArray(raw.scheme_categories) ? raw.scheme_categories : []),
    ...(raw.scheme_category ? [raw.scheme_category] : []),
  ]
    .map((c) => c.trim())
    .filter(Boolean);
  return Array.from(new Set(list));
}

function hydrateOpportunity(raw: StoredOpportunity): StoredOpportunity {
  const status: VerificationStatus =
    raw.verification_status ??
    (raw.is_verified
      ? 'Verified'
      : raw.needs_manual_review
        ? 'Pending Review'
        : 'Discovered');

  const schemeCategories = deriveSchemeCategories(raw);
  const schemeStatusLabel =
    raw.scheme_status_label ??
    (raw.source_trust_status === 'Discontinued'
      ? 'Closed'
      : raw.source_trust_status === 'Historical'
        ? 'Historical'
        : raw.status === 'closed'
          ? 'Closed'
          : 'Active');

  return {
    ...raw,
    scheme_category: raw.scheme_category ?? schemeCategories[0] ?? null,
    scheme_categories: schemeCategories,
    scheme_status_label: schemeStatusLabel,
    verification_status: status,
    is_verified: status === 'Verified',
    needs_manual_review:
      status === 'Pending Review' || status === 'Discovered'
        ? true
        : Boolean(raw.needs_manual_review),
  };
}

function readOpportunityStore(): OpportunityStoreSchema {
  const { opportunities: filePath } = getPaths();
  if (!fs.existsSync(filePath)) {
    const initial: OpportunityStoreSchema = {
      nextId: 1,
      opportunities: [],
      lastIngestedAtByType: {},
    };
    writeJsonAtomic(filePath, initial);
    return initial;
  }
  try {
    const parsed = JSON.parse(
      fs.readFileSync(filePath, 'utf8'),
    ) as Partial<OpportunityStoreSchema>;
    return {
      nextId: typeof parsed.nextId === 'number' ? parsed.nextId : 1,
      opportunities: Array.isArray(parsed.opportunities)
        ? parsed.opportunities.map(hydrateOpportunity)
        : [],
      lastIngestedAtByType: parsed.lastIngestedAtByType ?? {},
    };
  } catch {
    return {
      nextId: 1,
      opportunities: [],
      lastIngestedAtByType: {},
    };
  }
}

function writeOpportunityStore(data: OpportunityStoreSchema): void {
  const { opportunities: filePath } = getPaths();
  writeJsonAtomic(filePath, data);
}

function readSourceStore(): SourceStoreSchema {
  const { sources: filePath } = getPaths();
  if (!fs.existsSync(filePath)) {
    const now = new Date().toISOString();
    let nextId = 1;
    const seeded: SourceRecord[] = DEFAULT_OFFICIAL_SOURCES.map((preset) => ({
      ...preset,
      id: nextId++,
      last_fetched_at: null,
      opportunities_discovered: 0,
      records_updated: 0,
      created_at: now,
      updated_at: now,
    }));
    const initial: SourceStoreSchema = { nextId, sources: seeded };
    writeJsonAtomic(filePath, initial);
    return initial;
  }

  try {
    const parsed = JSON.parse(
      fs.readFileSync(filePath, 'utf8'),
    ) as Partial<SourceStoreSchema>;
    let nextId = typeof parsed.nextId === 'number' ? parsed.nextId : 1;
    const sources = Array.isArray(parsed.sources) ? [...parsed.sources] : [];
    const existingUrls = new Set(
      sources.map((s) => s.source_url.trim().toLowerCase()),
    );
    const maxExistingId = sources.reduce((max, s) => Math.max(max, s.id), 0);
    if (nextId <= maxExistingId) {
      nextId = maxExistingId + 1;
    }

    let addedPreset = false;
    const now = new Date().toISOString();
    for (const preset of DEFAULT_OFFICIAL_SOURCES) {
      if (!existingUrls.has(preset.source_url.trim().toLowerCase())) {
        sources.push({
          ...preset,
          id: nextId++,
          last_fetched_at: null,
          opportunities_discovered: 0,
          records_updated: 0,
          created_at: now,
          updated_at: now,
        });
        existingUrls.add(preset.source_url.trim().toLowerCase());
        addedPreset = true;
      }
    }

    const result: SourceStoreSchema = { nextId, sources };
    if (addedPreset) {
      writeJsonAtomic(filePath, result);
    }
    return result;
  } catch {
    return { nextId: 1, sources: [] };
  }
}

function writeSourceStore(data: SourceStoreSchema): void {
  writeJsonAtomic(getPaths().sources, data);
}

function readJobStore(): JobStoreSchema {
  const { jobs: filePath } = getPaths();
  if (!fs.existsSync(filePath)) {
    const initial: JobStoreSchema = { nextId: 1, jobs: [] };
    writeJsonAtomic(filePath, initial);
    return initial;
  }
  try {
    const parsed = JSON.parse(
      fs.readFileSync(filePath, 'utf8'),
    ) as Partial<JobStoreSchema>;
    return {
      nextId: typeof parsed.nextId === 'number' ? parsed.nextId : 1,
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
    };
  } catch {
    return { nextId: 1, jobs: [] };
  }
}

function writeJobStore(data: JobStoreSchema): void {
  writeJsonAtomic(getPaths().jobs, data);
}

function readAuditStore(): AuditStoreSchema {
  const { auditLogs: filePath } = getPaths();
  if (!fs.existsSync(filePath)) {
    const initial: AuditStoreSchema = { nextId: 1, logs: [] };
    writeJsonAtomic(filePath, initial);
    return initial;
  }
  try {
    const parsed = JSON.parse(
      fs.readFileSync(filePath, 'utf8'),
    ) as Partial<AuditStoreSchema>;
    return {
      nextId: typeof parsed.nextId === 'number' ? parsed.nextId : 1,
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return { nextId: 1, logs: [] };
  }
}

function appendAuditLog(entry: Omit<AuditLogRecord, 'id' | 'created_at'>): AuditLogRecord {
  const store = readAuditStore();
  const created: AuditLogRecord = {
    ...entry,
    id: store.nextId++,
    created_at: new Date().toISOString(),
  };
  store.logs.unshift(created);
  if (store.logs.length > 2000) {
    store.logs = store.logs.slice(0, 2000);
  }
  writeJsonAtomic(getPaths().auditLogs, store);
  return created;
}

export function listOpportunityAuditLogs(opportunityId: number): AuditLogRecord[] {
  const store = readAuditStore();
  return store.logs.filter((log) => log.opportunity_id === opportunityId);
}

function isDeadlinePast(deadline: string | null | undefined): boolean {
  if (!deadline) return false;
  const trimmed = deadline.trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? Date.parse(`${trimmed}T23:59:59.999Z`)
    : Date.parse(trimmed);
  if (Number.isNaN(parsed)) return false;
  return parsed < Date.now();
}

export function expirePastDeadlineOpportunities(): number {
  const store = readOpportunityStore();
  const now = new Date().toISOString();
  let expiredCount = 0;

  store.opportunities = store.opportunities.map((opp) => {
    if (
      opp.verification_status !== 'Expired' &&
      opp.verification_status !== 'Rejected' &&
      isDeadlinePast(opp.application_deadline)
    ) {
      const prevStatus = opp.verification_status;
      expiredCount += 1;
      appendAuditLog({
        opportunity_id: opp.id,
        action: 'marked_expired',
        actor: 'system',
        previous_status: prevStatus,
        new_status: 'Expired',
        changed_fields: {
          verification_status: { old: prevStatus, new: 'Expired' },
          status: { old: opp.status, new: 'closed' },
        },
        notes: `Application deadline ${opp.application_deadline} passed.`,
      });
      return {
        ...opp,
        verification_status: 'Expired',
        is_verified: false,
        status: 'closed',
        updated_at: now,
      };
    }
    return opp;
  });

  if (expiredCount > 0) {
    writeOpportunityStore(store);
  }
  return expiredCount;
}

export function listStoredOpportunities(filters?: {
  opportunityType?: OpportunityTypeFilter;
  schemeCategory?: string;
  verifiedOnly?: boolean;
  verificationStatus?: VerificationStatus;
  sourceId?: number;
  state?: string;
  q?: string;
  sort?: 'latest' | 'deadline';
  limit?: number;
}): StoredOpportunity[] {
  const store = readOpportunityStore();
  let rows = [...store.opportunities];

  if (filters?.verifiedOnly !== false) {
    rows = rows.filter(
      (item) =>
        item.verification_status === 'Verified' &&
        item.is_verified &&
        !isDeadlinePast(item.application_deadline),
    );
  } else if (filters?.verificationStatus) {
    rows = rows.filter(
      (item) => item.verification_status === filters.verificationStatus,
    );
  }

  if (typeof filters?.sourceId === 'number') {
    rows = rows.filter((item) => item.source_id === filters.sourceId);
  }

  if (filters?.opportunityType && filters.opportunityType !== 'all') {
    const allowedKinds = TYPE_FILTER_MAP[filters.opportunityType];
    if (allowedKinds) {
      rows = rows.filter((item) =>
        allowedKinds.includes(item.opportunity_type),
      );
    }
  }

  if (filters?.schemeCategory && filters.schemeCategory !== 'all') {
    const targetCat = filters.schemeCategory.trim().toLowerCase();
    rows = rows.filter((item) => {
      const cats = deriveSchemeCategories(item);
      return cats.some((c) => c.toLowerCase() === targetCat);
    });
  }

  if (filters?.state) {
    const target = filters.state.trim().toLowerCase();
    rows = rows.filter(
      (item) =>
        item.state.toLowerCase() === 'all india' ||
        item.state.toLowerCase() === target,
    );
  }

  if (filters?.q && filters.q.trim().length > 0) {
    const needle = filters.q.trim().toLowerCase();
    rows = rows.filter((item) => {
      const haystack = [
        item.name,
        item.description,
        item.organization,
        item.department ?? '',
        item.scheme_category ?? '',
        ...(item.scheme_categories ?? []),
        item.scheme_status_label ?? '',
        item.target_beneficiaries ?? '',
        ...(item.objectives ?? []),
        item.state,
        item.location ?? '',
        item.eligibility,
        item.qualification ?? '',
        item.branch ?? '',
        item.benefits ?? '',
        item.stipend ?? '',
        item.opportunity_type,
        (item.occupation_eligibility ?? []).join(' '),
        item.source_url,
        item.application_url,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }

  if (filters?.sort === 'latest') {
    rows.sort((a, b) => {
      const timeA = Date.parse(a.updated_at || a.last_verified_at || a.created_at);
      const timeB = Date.parse(b.updated_at || b.last_verified_at || b.created_at);
      return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
    });
  } else if (filters?.sort === 'deadline') {
    rows.sort((a, b) => {
      const timeA = a.application_deadline
        ? Date.parse(a.application_deadline)
        : Number.MAX_SAFE_INTEGER;
      const timeB = b.application_deadline
        ? Date.parse(b.application_deadline)
        : Number.MAX_SAFE_INTEGER;
      return (
        (Number.isNaN(timeA) ? Number.MAX_SAFE_INTEGER : timeA) -
        (Number.isNaN(timeB) ? Number.MAX_SAFE_INTEGER : timeB)
      );
    });
  }

  if (typeof filters?.limit === 'number' && filters.limit > 0) {
    return rows.slice(0, filters.limit);
  }

  return rows;
}

export function getStoreStats(): {
  total: number;
  verified: number;
  pendingReview: number;
  discovered: number;
  rejected: number;
  expired: number;
  byType: Record<string, number>;
  bySchemeCategory: Record<string, number>;
  lastIngestedAtByType: Partial<Record<OpportunityTypeFilter, string>>;
} {
  const store = readOpportunityStore();
  const byType: Record<string, number> = {
    scholarship: 0,
    internship: 0,
    scheme: 0,
    apprenticeship: 0,
    fellowship: 0,
  };
  const bySchemeCategory: Record<string, number> = {};
  let verified = 0;
  let pendingReview = 0;
  let discovered = 0;
  let rejected = 0;
  let expired = 0;

  for (const opp of store.opportunities) {
    if (opp.verification_status === 'Verified') {
      verified += 1;
      byType[opp.opportunity_type] = (byType[opp.opportunity_type] ?? 0) + 1;
      const cats = deriveSchemeCategories(opp);
      for (const cat of cats) {
        bySchemeCategory[cat] = (bySchemeCategory[cat] ?? 0) + 1;
      }
    } else if (opp.verification_status === 'Pending Review') {
      pendingReview += 1;
    } else if (opp.verification_status === 'Discovered') {
      discovered += 1;
    } else if (opp.verification_status === 'Rejected') {
      rejected += 1;
    } else if (opp.verification_status === 'Expired') {
      expired += 1;
    }
  }

  return {
    total: store.opportunities.length,
    verified,
    pendingReview,
    discovered,
    rejected,
    expired,
    byType,
    bySchemeCategory,
    lastIngestedAtByType: store.lastIngestedAtByType,
  };
}

function normalizeStr(v: string | null | undefined): string {
  return (v ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function diceSimilarity(aRaw: string, bRaw: string): number {
  const a = normalizeStr(aRaw);
  const b = normalizeStr(bRaw);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const bigrams = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) ?? 0) + 1);
  }
  let intersection = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigrams.get(bg) ?? 0;
    if (count > 0) {
      intersection += 1;
      bigrams.set(bg, count - 1);
    }
  }
  return (2 * intersection) / (a.length - 1 + (b.length - 1));
}

function findDuplicateIndex(
  existingList: StoredOpportunity[],
  incoming: UpsertOpportunityInput,
  exactNameMatchOnly = false,
): number {
  const normName = normalizeStr(incoming.name);
  const normOrg = normalizeStr(incoming.organization);
  const normAppUrl = normalizeStr(incoming.application_url);
  const normSrcUrl = normalizeStr(incoming.source_url);

  // 1. Exact normalized name + organization
  const exactIdx = existingList.findIndex(
    (e) => normalizeStr(e.name) === normName && normalizeStr(e.organization) === normOrg,
  );
  if (exactIdx >= 0) return exactIdx;

  // When seeding/upgrading the curated catalog, match exact normalized name only
  if (exactNameMatchOnly) {
    return existingList.findIndex((e) => normalizeStr(e.name) === normName);
  }

  // 2. Same dedicated official application URL with closely matching title
  if (normAppUrl && normAppUrl !== normSrcUrl) {
    const appUrlIdx = existingList.findIndex(
      (e) =>
        normalizeStr(e.application_url) === normAppUrl &&
        diceSimilarity(e.name, incoming.name) >= 0.75,
    );
    if (appUrlIdx >= 0) return appUrlIdx;
  }

  // 3. High-similarity title match within same org or source URL (>= 0.90)
  return existingList.findIndex((e) => {
    const sameContext =
      normalizeStr(e.organization) === normOrg ||
      (normSrcUrl && normalizeStr(e.source_url) === normSrcUrl);
    return sameContext && diceSimilarity(e.name, incoming.name) >= 0.9;
  });
}

function resolveVerificationStatus(params: {
  existingStatus?: VerificationStatus;
  needsReview: boolean;
  appStatus: string;
  deadline: string | null;
  preserveVerified: boolean;
  incomingVerified: boolean;
}): VerificationStatus {
  if (isDeadlinePast(params.deadline)) {
    return 'Expired';
  }
  if (params.appStatus === 'closed' && !(params.preserveVerified && params.incomingVerified)) {
    return 'Expired';
  }
  if (params.existingStatus === 'Rejected') {
    return 'Rejected';
  }
  if (params.needsReview) {
    return 'Pending Review';
  }
  if (params.preserveVerified && params.incomingVerified) {
    return 'Verified';
  }
  if (params.existingStatus === 'Verified') {
    return 'Verified';
  }
  return 'Discovered';
}

export type UpsertOpportunityInput = Omit<
  StoredOpportunity,
  'id' | 'created_at' | 'updated_at' | 'verification_status'
> & {
  verification_status?: VerificationStatus;
};

export function upsertOpportunities(
  items: UpsertOpportunityInput[],
  ingestedType?: OpportunityTypeFilter,
  options?: {
    preserveVerified?: boolean;
    sourceId?: number;
    actor?: string;
    exactNameMatchOnly?: boolean;
  },
): {
  created: number;
  updated: number;
  records: StoredOpportunity[];
} {
  const store = readOpportunityStore();
  const now = new Date().toISOString();
  const preserveVerified = options?.preserveVerified ?? true;
  const actor = options?.actor ?? 'system';
  const exactNameMatchOnly = options?.exactNameMatchOnly ?? false;
  let created = 0;
  let updated = 0;
  const affected: StoredOpportunity[] = [];

  for (const incoming of items) {
    const existingIndex = findDuplicateIndex(
      store.opportunities,
      incoming,
      exactNameMatchOnly,
    );

    if (existingIndex >= 0) {
      const prev = store.opportunities[existingIndex];
      const nextStatus = resolveVerificationStatus({
        existingStatus: prev.verification_status,
        needsReview: incoming.needs_manual_review,
        appStatus: incoming.status,
        deadline: incoming.application_deadline,
        preserveVerified,
        incomingVerified: incoming.is_verified,
      });

      const changedFields: Record<string, { old: unknown; new: unknown }> = {};
      const watchKeys: Array<keyof UpsertOpportunityInput> = [
        'description',
        'eligibility',
        'benefits',
        'stipend',
        'application_deadline',
        'application_url',
        'status',
      ];
      for (const key of watchKeys) {
        if (prev[key] !== incoming[key]) {
          changedFields[key] = { old: prev[key], new: incoming[key] };
        }
      }
      if (prev.verification_status !== nextStatus) {
        changedFields.verification_status = {
          old: prev.verification_status,
          new: nextStatus,
        };
      }

      const mergedCategories = Array.from(
        new Set([
          ...deriveSchemeCategories(prev),
          ...deriveSchemeCategories(incoming),
        ]),
      );

      const nextRecord: StoredOpportunity = {
        ...prev,
        ...incoming,
        id: prev.id,
        scheme_category: prev.scheme_category ?? incoming.scheme_category ?? mergedCategories[0] ?? null,
        scheme_categories: mergedCategories,
        scheme_status_label:
          incoming.scheme_status_label ?? prev.scheme_status_label ?? null,
        objectives: incoming.objectives ?? prev.objectives ?? null,
        target_beneficiaries:
          incoming.target_beneficiaries ?? prev.target_beneficiaries ?? null,
        important_dates: incoming.important_dates ?? prev.important_dates ?? null,
        source_id: options?.sourceId ?? incoming.source_id ?? prev.source_id ?? null,
        verification_status: nextStatus,
        is_verified: nextStatus === 'Verified',
        last_verified_at:
          nextStatus === 'Verified' ? now : prev.last_verified_at,
        created_at: prev.created_at,
        updated_at: now,
      };
      store.opportunities[existingIndex] = nextRecord;
      affected.push(nextRecord);
      updated += 1;

      if (Object.keys(changedFields).length > 0) {
        appendAuditLog({
          opportunity_id: nextRecord.id,
          action: 'updated_from_source',
          actor,
          previous_status: prev.verification_status,
          new_status: nextStatus,
          changed_fields: changedFields,
          notes: `Duplicate matched and updated from ${incoming.source_url}`,
        });
      }
    } else {
      const initialStatus =
        incoming.verification_status ??
        resolveVerificationStatus({
          needsReview: incoming.needs_manual_review,
          appStatus: incoming.status,
          deadline: incoming.application_deadline,
          preserveVerified,
          incomingVerified: incoming.is_verified,
        });

      const initialCategories = deriveSchemeCategories(incoming);

      const nextRecord: StoredOpportunity = {
        ...incoming,
        id: store.nextId++,
        scheme_category: incoming.scheme_category ?? initialCategories[0] ?? null,
        scheme_categories: initialCategories,
        source_id: options?.sourceId ?? incoming.source_id ?? null,
        verification_status: initialStatus,
        is_verified: initialStatus === 'Verified',
        created_at: now,
        updated_at: now,
      };
      store.opportunities.push(nextRecord);
      affected.push(nextRecord);
      created += 1;

      appendAuditLog({
        opportunity_id: nextRecord.id,
        action: 'created',
        actor,
        previous_status: null,
        new_status: initialStatus,
        changed_fields: null,
        notes: `Extracted from source ${incoming.source_url}`,
      });
    }
  }

  if (ingestedType) {
    store.lastIngestedAtByType[ingestedType] = now;
  }

  writeOpportunityStore(store);
  return { created, updated, records: affected };
}

export function applyVerificationStatus(
  id: number,
  targetStatus: VerificationStatus,
  reviewNotes?: string | null,
  actor = 'admin',
): StoredOpportunity | null {
  const store = readOpportunityStore();
  const idx = store.opportunities.findIndex((item) => item.id === id);
  if (idx < 0) return null;

  const prev = store.opportunities[idx];
  const now = new Date().toISOString();
  const nextRecord: StoredOpportunity = {
    ...prev,
    verification_status: targetStatus,
    is_verified: targetStatus === 'Verified',
    needs_manual_review:
      targetStatus === 'Pending Review' || targetStatus === 'Discovered',
    status:
      targetStatus === 'Expired'
        ? 'closed'
        : targetStatus === 'Verified' && prev.status === 'closed'
          ? 'open'
          : prev.status,
    review_notes: reviewNotes !== undefined ? reviewNotes : prev.review_notes,
    reviewed_by: actor,
    reviewed_at: now,
    last_verified_at:
      targetStatus === 'Verified' ? now : prev.last_verified_at,
    updated_at: now,
  };
  store.opportunities[idx] = nextRecord;
  writeOpportunityStore(store);

  const actionMap: Record<VerificationStatus, string> = {
    Verified: 'approved',
    Rejected: 'rejected',
    Expired: 'marked_expired',
    'Pending Review': 'moved_to_review',
    Discovered: 'moved_to_discovered',
  };

  appendAuditLog({
    opportunity_id: id,
    action: actionMap[targetStatus] ?? 'status_changed',
    actor,
    previous_status: prev.verification_status,
    new_status: targetStatus,
    changed_fields: {
      verification_status: {
        old: prev.verification_status,
        new: targetStatus,
      },
    },
    notes: reviewNotes ?? null,
  });

  return nextRecord;
}

export function updateOpportunityReviewFields(
  id: number,
  patch: Partial<
    Pick<
      StoredOpportunity,
      | 'name'
      | 'description'
      | 'opportunity_type'
      | 'scheme_category'
      | 'government_level'
      | 'state'
      | 'district_eligibility'
      | 'organization'
      | 'department'
      | 'eligibility'
      | 'age_min'
      | 'age_max'
      | 'qualification'
      | 'academic_year'
      | 'branch'
      | 'minimum_cgpa'
      | 'income_limit'
      | 'category_eligibility'
      | 'gender_eligibility'
      | 'disability_eligibility'
      | 'occupation_eligibility'
      | 'farmer_status_required'
      | 'source_trust_status'
      | 'benefits'
      | 'stipend'
      | 'location'
      | 'mode'
      | 'application_start_date'
      | 'application_deadline'
      | 'application_process'
      | 'required_documents'
      | 'application_url'
      | 'source_url'
      | 'status'
      | 'review_notes'
    >
  >,
  actor = 'admin',
): StoredOpportunity | null {
  const store = readOpportunityStore();
  const idx = store.opportunities.findIndex((item) => item.id === id);
  if (idx < 0) return null;

  const prev = store.opportunities[idx];
  const changedFields: Record<string, { old: unknown; new: unknown }> = {};

  for (const [key, val] of Object.entries(patch)) {
    if (val === undefined) continue;
    const prevVal = prev[key as keyof StoredOpportunity];
    if (JSON.stringify(prevVal) !== JSON.stringify(val)) {
      changedFields[key] = { old: prevVal ?? null, new: val };
    }
  }

  const now = new Date().toISOString();
  const nextRecord: StoredOpportunity = {
    ...prev,
    ...patch,
    reviewed_by: actor,
    reviewed_at: now,
    updated_at: now,
  };
  store.opportunities[idx] = nextRecord;
  writeOpportunityStore(store);

  if (Object.keys(changedFields).length > 0) {
    appendAuditLog({
      opportunity_id: id,
      action: 'edited_fields',
      actor,
      previous_status: prev.verification_status,
      new_status: nextRecord.verification_status,
      changed_fields: changedFields,
      notes: patch.review_notes ?? null,
    });
  }

  return nextRecord;
}

export function markOpportunityVerified(
  id: number,
  verified = true,
): StoredOpportunity | null {
  return applyVerificationStatus(
    id,
    verified ? 'Verified' : 'Pending Review',
    undefined,
    'admin',
  );
}

// ---------- Source Management Store ----------

export function listSources(): SourceRecord[] {
  const store = readSourceStore();
  return [...store.sources].sort((a, b) => a.id - b.id);
}

export function getSourceById(id: number): SourceRecord | null {
  const store = readSourceStore();
  return store.sources.find((s) => s.id === id) ?? null;
}

export function createSource(input: {
  name: string;
  source_url: string;
  category?: SourceCategory;
  source_type?: SourceType;
  government_level?: 'central' | 'state' | 'UT' | 'private organization';
  state?: string | null;
  sync_interval_minutes?: number;
  active?: boolean;
  access_status?: SourceAccessStatus;
  notes?: string | null;
}): SourceRecord {
  const store = readSourceStore();
  const normalizedUrl = input.source_url.trim();
  const dup = store.sources.find(
    (s) => s.source_url.toLowerCase() === normalizedUrl.toLowerCase(),
  );
  if (dup) {
    const err = new Error('A source with this source_url is already registered.');
    (err as Error & { statusCode?: number }).statusCode = 409;
    throw err;
  }

  const now = new Date().toISOString();
  const record: SourceRecord = {
    id: store.nextId++,
    name: input.name.trim(),
    source_url: normalizedUrl,
    category: input.category ?? 'all',
    source_type: input.source_type ?? 'webpage',
    government_level: input.government_level ?? 'central',
    state: input.state?.trim() || null,
    last_fetched_at: null,
    last_sync_status: 'never_synced',
    opportunities_discovered: 0,
    records_updated: 0,
    last_error_message: null,
    sync_interval_minutes: Math.max(15, input.sync_interval_minutes ?? 1440),
    active: input.active ?? true,
    access_status: input.access_status ?? 'accessible',
    notes: input.notes ?? null,
    created_at: now,
    updated_at: now,
  };
  store.sources.push(record);
  writeSourceStore(store);
  return record;
}

export function updateSource(
  id: number,
  patch: Partial<
    Pick<
      SourceRecord,
      | 'name'
      | 'source_url'
      | 'category'
      | 'source_type'
      | 'government_level'
      | 'state'
      | 'sync_interval_minutes'
      | 'active'
      | 'notes'
    >
  >,
): SourceRecord | null {
  const store = readSourceStore();
  const idx = store.sources.findIndex((s) => s.id === id);
  if (idx < 0) return null;

  if (patch.source_url) {
    const lower = patch.source_url.trim().toLowerCase();
    const conflict = store.sources.find(
      (s) => s.id !== id && s.source_url.toLowerCase() === lower,
    );
    if (conflict) {
      const err = new Error('Another registered source already uses this URL.');
      (err as Error & { statusCode?: number }).statusCode = 409;
      throw err;
    }
  }

  const prev = store.sources[idx];
  const updated: SourceRecord = {
    ...prev,
    ...patch,
    source_url: patch.source_url ? patch.source_url.trim() : prev.source_url,
    updated_at: new Date().toISOString(),
  };
  store.sources[idx] = updated;
  writeSourceStore(store);
  return updated;
}

export function updateSourceSyncState(
  id: number,
  patch: Partial<
    Pick<
      SourceRecord,
      | 'last_fetched_at'
      | 'last_sync_status'
      | 'opportunities_discovered'
      | 'records_updated'
      | 'last_error_message'
      | 'access_status'
    >
  >,
): SourceRecord | null {
  const store = readSourceStore();
  const idx = store.sources.findIndex((s) => s.id === id);
  if (idx < 0) return null;

  const updated: SourceRecord = {
    ...store.sources[idx],
    ...patch,
    updated_at: new Date().toISOString(),
  };
  store.sources[idx] = updated;
  writeSourceStore(store);
  return updated;
}

// ---------- Extraction Job History Store ----------

export function createExtractionJob(params: {
  source_id: number;
  source_name: string;
  trigger_type: 'manual' | 'scheduled';
}): ExtractionJobRecord {
  const store = readJobStore();
  const job: ExtractionJobRecord = {
    id: store.nextId++,
    source_id: params.source_id,
    source_name: params.source_name,
    status: 'running',
    trigger_type: params.trigger_type,
    records_extracted: 0,
    records_created: 0,
    records_updated: 0,
    error_message: null,
    started_at: new Date().toISOString(),
    completed_at: null,
  };
  store.jobs.unshift(job);
  if (store.jobs.length > 500) {
    store.jobs = store.jobs.slice(0, 500);
  }
  writeJobStore(store);
  return job;
}

export function finishExtractionJob(
  jobId: number,
  result: {
    status: 'completed' | 'failed';
    records_extracted?: number;
    records_created?: number;
    records_updated?: number;
    error_message?: string | null;
  },
): ExtractionJobRecord | null {
  const store = readJobStore();
  const idx = store.jobs.findIndex((j) => j.id === jobId);
  if (idx < 0) return null;

  const updated: ExtractionJobRecord = {
    ...store.jobs[idx],
    status: result.status,
    records_extracted: result.records_extracted ?? store.jobs[idx].records_extracted,
    records_created: result.records_created ?? store.jobs[idx].records_created,
    records_updated: result.records_updated ?? store.jobs[idx].records_updated,
    error_message:
      result.error_message !== undefined
        ? result.error_message
        : store.jobs[idx].error_message,
    completed_at: new Date().toISOString(),
  };
  store.jobs[idx] = updated;
  writeJobStore(store);
  return updated;
}

export function listExtractionJobs(limit = 30): ExtractionJobRecord[] {
  const store = readJobStore();
  return store.jobs.slice(0, limit);
}
