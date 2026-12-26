import type {
  ApplicationStatus,
  EligibilityStatus,
  OpportunityCategory,
  OpportunityRecord,
  OpportunityType,
  UserProfileData,
  WorkMode,
} from '../types/portal';

export interface RecommendationFetchResult {
  opportunities: OpportunityRecord[];
  backendConnected: boolean;
  databaseEmpty: boolean;
  totalVerifiedInCategory: number;
  profileId?: number | null;
  summaryExplanation?: string;
}

export interface IngestionTriggerResult {
  status: string;
  extractedCount: number;
  createdCount: number;
  updatedCount: number;
  totalVerifiedOpportunities: number;
  message: string;
}

interface BackendOpportunityItem {
  id: number;
  name: string;
  description: string;
  opportunity_type: string;
  scheme_category?: string | null;
  scheme_categories?: string[] | null;
  scheme_status_label?: 'Active' | 'Closed' | 'Merged' | 'Historical' | null;
  objectives?: string[] | null;
  target_beneficiaries?: string | null;
  important_dates?: string | null;
  updated_at?: string | null;
  government_level?: string;
  state: string;
  district_eligibility?: string | null;
  organization: string;
  department?: string | null;
  eligibility: string;
  age_min?: number | null;
  age_max?: number | null;
  qualification?: string | null;
  minimum_cgpa?: number | null;
  income_limit?: number | null;
  category_eligibility?: string[] | null;
  occupation_eligibility?: string[] | null;
  farmer_status_required?: boolean | null;
  benefits?: string | null;
  stipend?: string | null;
  location?: string | null;
  mode?: string | null;
  application_deadline?: string | null;
  application_process?: string[] | null;
  required_documents?: string[] | null;
  application_url: string;
  source_url: string;
  status: string;
  source_trust_status?: string | null;
  last_verified_at?: string | null;
}

interface BackendRecommendedItem {
  opportunity: BackendOpportunityItem;
  eligibility_status: EligibilityStatus;
  eligibility_validated: boolean;
  validated_conditions: string[];
  missing_requirements: string[];
  match_score: number;
  matching_explanation: string;
  eligibility_summary: string;
  official_source_url: string;
  application_url: string;
  last_verified_at?: string | null;
}

interface BackendRecommendationResponse {
  profile_id?: number | null;
  opportunities: BackendRecommendedItem[];
  total: number;
  matching_explanation: string;
  database_empty?: boolean;
  total_verified_in_category?: number;
}

function mapCategory(raw: string): OpportunityCategory {
  switch (raw.toLowerCase()) {
    case 'internship':
      return 'Internships';
    case 'scholarship':
      return 'Scholarships';
    case 'apprenticeship':
      return 'Apprenticeships';
    default:
      return 'Government Schemes';
  }
}

function mapStatus(raw: string): ApplicationStatus {
  switch (raw.toLowerCase()) {
    case 'closing_soon':
      return 'Closing Soon';
    case 'closed':
      return 'Closed';
    default:
      return 'Open';
  }
}

function mapMode(raw?: string | null): WorkMode {
  if (!raw) return 'On-site';
  const lower = raw.toLowerCase();
  if (lower === 'remote') return 'Remote';
  if (lower === 'hybrid') return 'Hybrid';
  return 'On-site';
}

function formatDateLabel(raw?: string | null): string {
  if (!raw) return 'Not specified in source';
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatAgeCriteria(min?: number | null, max?: number | null): string {
  if (min != null && max != null) return `${min}–${max} years`;
  if (min != null) return `${min}+ years`;
  if (max != null) return `Up to ${max} years`;
  return 'Not specified in source';
}

function mapBackendItem(item: BackendRecommendedItem): OpportunityRecord {
  const opp = item.opportunity;
  const deadlineTs = opp.application_deadline
    ? Date.parse(opp.application_deadline)
    : null;
  const parsedStates = (opp.state || 'All India')
    .split(/,|;/)
    .map((s) => s.trim())
    .filter(Boolean);
  const rawLastVer = item.last_verified_at || opp.last_verified_at || null;
  const mappedType: 'Government' | 'Private' =
    opp.government_level?.toLowerCase().includes('private')
      ? 'Private'
      : 'Government';

  const schemeCategories = Array.from(
    new Set([
      ...(opp.scheme_categories ?? []),
      ...(opp.scheme_category ? [opp.scheme_category] : []),
    ]),
  );

  return {
    id: String(opp.id),
    title: opp.name,
    name: opp.name,
    organization: opp.department
      ? `${opp.organization} · ${opp.department}`
      : opp.organization,
    sourceName: opp.organization,
    type: mappedType,
    governmentLevel: opp.government_level,
    category: mapCategory(opp.opportunity_type),
    schemeCategory: opp.scheme_category ?? schemeCategories[0] ?? undefined,
    schemeCategories,
    schemeStatusLabel: opp.scheme_status_label ?? undefined,
    objectives: opp.objectives ?? undefined,
    targetBeneficiaries: opp.target_beneficiaries ?? undefined,
    importantDates: opp.important_dates ?? undefined,
    updatedAtRaw: opp.updated_at ?? rawLastVer,
    sourceTrustStatus: opp.source_trust_status ?? undefined,
    districtEligibility: opp.district_eligibility ?? undefined,
    occupationEligibility: opp.occupation_eligibility ?? undefined,
    farmerStatusRequired: Boolean(opp.farmer_status_required),
    state: opp.state || 'All India',
    states: parsedStates.length > 0 ? parsedStates : ['All India'],
    location: opp.location || opp.state || 'All India',
    workMode: mapMode(opp.mode),
    eligibilityStatus: item.eligibility_status,
    eligibilityValidated: item.eligibility_validated,
    validatedConditions: item.validated_conditions ?? [],
    missingRequirements: item.missing_requirements ?? [],
    applicationStatus: mapStatus(opp.status),
    shortDescription: opp.description,
    fullDescription: opp.description,
    eligibilityCriteria: opp.eligibility
      ? opp.eligibility
          .split(/\n|;/)
          .map((line) => line.trim())
          .filter(Boolean)
      : [],
    requiredQualification: opp.qualification || 'Refer official notification',
    ageCriteria: formatAgeCriteria(opp.age_min, opp.age_max),
    cgpaRequirement:
      opp.minimum_cgpa != null
        ? `${opp.minimum_cgpa}`
        : 'Not specified in source',
    incomeCriteria:
      opp.income_limit != null
        ? `Up to ₹${opp.income_limit.toLocaleString('en-IN')}/year`
        : 'Not specified in source',
    categoryRestrictions:
      opp.category_eligibility && opp.category_eligibility.length > 0
        ? opp.category_eligibility.join(', ')
        : 'All categories / refer notification',
    stipendOrBenefit:
      opp.stipend || opp.benefits || 'Refer official notification',
    benefit: opp.stipend || opp.benefits || undefined,
    requiredDocuments: opp.required_documents ?? [],
    applicationProcess: opp.application_process ?? [],
    applicationDeadline: formatDateLabel(opp.application_deadline),
    deadline: opp.application_deadline ?? null,
    rawDeadline: opp.application_deadline ?? null,
    deadlineTimestamp:
      deadlineTs && !Number.isNaN(deadlineTs) ? deadlineTs : null,
    officialSource: opp.organization,
    officialSourceUrl: item.official_source_url || opp.source_url,
    officialApplicationUrl: item.application_url || opp.application_url,
    officialUrl: item.application_url || opp.application_url,
    lastVerifiedDate: formatDateLabel(rawLastVer),
    lastVerified: rawLastVer ?? undefined,
    lastVerifiedRaw: rawLastVer,
    relevanceScore: item.match_score,
    matchScore: item.match_score,
    matchingExplanation: item.matching_explanation,
    eligibilitySummary: item.eligibility_summary,
  };
}

export function resolveBackendBaseUrl(): string {
  const configuredBase = (
    import.meta.env.VITE_API_BASE_URL as string | undefined
  )?.trim();

  const isLocalBrowser =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  if (configuredBase) {
    // Use same-origin /api routes when an http:// localhost URL is set on an https:// hosted preview
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      configuredBase.startsWith('http://') &&
      !isLocalBrowser
    ) {
      return '';
    }
    return configuredBase.replace(/\/$/, '');
  }

  // Empty string resolves cleanly to same-origin /api/* routes served by Express
  return '';
}

export async function fetchRecommendedOpportunities(params: {
  opportunityType: OpportunityType;
  schemeCategory?: string;
  includeIneligible?: boolean;
  profileData: UserProfileData;
  signal?: AbortSignal;
}): Promise<RecommendationFetchResult> {
  const apiBaseUrl = resolveBackendBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/recommendations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        opportunityType: params.opportunityType,
        schemeCategory:
          params.schemeCategory && params.schemeCategory !== 'all'
            ? params.schemeCategory
            : undefined,
        includeIneligible: params.includeIneligible ?? false,
        profile: params.profileData,
      }),
      signal: params.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    throw new Error(
      `Cannot connect to the recommendations API (${apiBaseUrl || 'same-origin'}). Verify the backend server is running.`,
    );
  }

  if (!response.ok) {
    let detail = `Backend returned status ${response.status}.`;
    try {
      const errBody = (await response.json()) as {
        message?: string;
        detail?: string;
      };
      if (errBody.message || errBody.detail) {
        detail = errBody.message || errBody.detail || detail;
      }
    } catch {
      // Ignore parse failure
    }
    throw new Error(detail);
  }

  const data = (await response.json()) as BackendRecommendationResponse;
  const mapped = Array.isArray(data.opportunities)
    ? data.opportunities.map(mapBackendItem)
    : [];

  return {
    opportunities: mapped,
    backendConnected: true,
    databaseEmpty: Boolean(data.database_empty),
    totalVerifiedInCategory: data.total_verified_in_category ?? mapped.length,
    profileId: data.profile_id ?? null,
    summaryExplanation: data.matching_explanation,
  };
}

export interface PortalHealthStats {
  status: string;
  backend: string;
  geminiConfigured: boolean;
  totalOpportunities: number;
  verifiedOpportunities: number;
  byType: {
    scholarship: number;
    internship: number;
    scheme: number;
    apprenticeship: number;
    fellowship: number;
  };
  bySchemeCategory: Record<string, number>;
  lastIngestedAtByType: Partial<Record<OpportunityType, string>>;
}

export interface PublicOpportunityRecord extends OpportunityRecord {
  isVerified: boolean;
  needsManualReview: boolean;
  opportunityKind: string;
  lastVerifiedRaw: string | null;
}

interface BackendPublicOpportunityItem extends BackendOpportunityItem {
  is_verified?: boolean;
  needs_manual_review?: boolean;
  created_at?: string;
  updated_at?: string;
}

function mapPublicOpportunity(
  opp: BackendPublicOpportunityItem,
): PublicOpportunityRecord {
  const deadlineTs = opp.application_deadline
    ? Date.parse(opp.application_deadline)
    : null;
  const parsedStates = (opp.state || 'All India')
    .split(/,|;/)
    .map((s) => s.trim())
    .filter(Boolean);
  const rawLastVer = opp.last_verified_at || opp.updated_at || null;
  const mappedType: 'Government' | 'Private' =
    opp.government_level?.toLowerCase().includes('private')
      ? 'Private'
      : 'Government';

  const schemeCategories = Array.from(
    new Set([
      ...(opp.scheme_categories ?? []),
      ...(opp.scheme_category ? [opp.scheme_category] : []),
    ]),
  );

  return {
    id: String(opp.id),
    title: opp.name,
    name: opp.name,
    organization: opp.department
      ? `${opp.organization} · ${opp.department}`
      : opp.organization,
    sourceName: opp.organization,
    type: mappedType,
    governmentLevel: opp.government_level,
    category: mapCategory(opp.opportunity_type),
    schemeCategory: opp.scheme_category ?? schemeCategories[0] ?? undefined,
    schemeCategories,
    schemeStatusLabel: opp.scheme_status_label ?? undefined,
    objectives: opp.objectives ?? undefined,
    targetBeneficiaries: opp.target_beneficiaries ?? undefined,
    importantDates: opp.important_dates ?? undefined,
    updatedAtRaw: opp.updated_at ?? rawLastVer,
    sourceTrustStatus: opp.source_trust_status ?? undefined,
    districtEligibility: opp.district_eligibility ?? undefined,
    occupationEligibility: opp.occupation_eligibility ?? undefined,
    farmerStatusRequired: Boolean(opp.farmer_status_required),
    opportunityKind: opp.opportunity_type,
    state: opp.state || 'All India',
    states: parsedStates.length > 0 ? parsedStates : ['All India'],
    location: opp.location || opp.state || 'All India',
    workMode: mapMode(opp.mode),
    eligibilityStatus: 'Possibly Eligible',
    eligibilityValidated: false,
    validatedConditions: [],
    missingRequirements: [],
    applicationStatus: mapStatus(opp.status),
    shortDescription: opp.description,
    fullDescription: opp.description,
    eligibilityCriteria: opp.eligibility
      ? opp.eligibility
          .split(/\n|;/)
          .map((line) => line.trim())
          .filter(Boolean)
      : [],
    eligibilitySummary: opp.eligibility,
    requiredQualification: opp.qualification || 'Refer official notification',
    ageCriteria: formatAgeCriteria(opp.age_min, opp.age_max),
    cgpaRequirement:
      opp.minimum_cgpa != null
        ? `${opp.minimum_cgpa}`
        : 'Not specified in source',
    incomeCriteria:
      opp.income_limit != null
        ? `Up to ₹${opp.income_limit.toLocaleString('en-IN')}/year`
        : 'Not specified in source',
    categoryRestrictions:
      opp.category_eligibility && opp.category_eligibility.length > 0
        ? opp.category_eligibility.join(', ')
        : 'All categories / refer notification',
    stipendOrBenefit:
      opp.stipend || opp.benefits || 'Refer official notification',
    benefit: opp.stipend || opp.benefits || undefined,
    requiredDocuments: opp.required_documents ?? [],
    applicationProcess: opp.application_process ?? [],
    applicationDeadline: formatDateLabel(opp.application_deadline),
    deadline: opp.application_deadline ?? null,
    rawDeadline: opp.application_deadline ?? null,
    deadlineTimestamp:
      deadlineTs && !Number.isNaN(deadlineTs) ? deadlineTs : null,
    officialSource: opp.organization,
    officialSourceUrl: opp.source_url,
    officialApplicationUrl: opp.application_url,
    officialUrl: opp.application_url,
    lastVerifiedDate: formatDateLabel(rawLastVer),
    lastVerified: rawLastVer ?? undefined,
    lastVerifiedRaw: rawLastVer,
    relevanceScore: 100,
    isVerified: Boolean(opp.is_verified ?? true),
    needsManualReview: Boolean(opp.needs_manual_review ?? false),
  };
}

export async function fetchPortalHealth(
  signal?: AbortSignal,
): Promise<PortalHealthStats> {
  const apiBaseUrl = resolveBackendBaseUrl();
  const response = await fetch(`${apiBaseUrl}/api/health`, { signal });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}.`);
  }

  const data = (await response.json()) as {
    status?: string;
    backend?: string;
    gemini_configured?: boolean;
    database?: {
      total_opportunities?: number;
      verified_opportunities?: number;
      by_type?: Record<string, number>;
      by_scheme_category?: Record<string, number>;
      last_ingested_at_by_type?: Partial<Record<OpportunityType, string>>;
    };
  };

  const byType = data.database?.by_type ?? {};

  return {
    status: data.status ?? 'ok',
    backend: data.backend ?? 'node-express',
    geminiConfigured: Boolean(data.gemini_configured),
    totalOpportunities: data.database?.total_opportunities ?? 0,
    verifiedOpportunities: data.database?.verified_opportunities ?? 0,
    byType: {
      scholarship: byType.scholarship ?? 0,
      internship: byType.internship ?? 0,
      scheme: byType.scheme ?? 0,
      apprenticeship: byType.apprenticeship ?? 0,
      fellowship: byType.fellowship ?? 0,
    },
    bySchemeCategory: data.database?.by_scheme_category ?? {},
    lastIngestedAtByType: data.database?.last_ingested_at_by_type ?? {},
  };
}

export async function fetchPublicOpportunities(params?: {
  q?: string;
  opportunityType?: OpportunityType;
  schemeCategory?: string;
  state?: string;
  verifiedOnly?: boolean;
  sort?: 'latest' | 'deadline';
  limit?: number;
  signal?: AbortSignal;
}): Promise<{ items: PublicOpportunityRecord[]; total: number }> {
  const apiBaseUrl = resolveBackendBaseUrl();
  const search = new URLSearchParams();

  if (params?.opportunityType) {
    search.set('opportunity_type', params.opportunityType);
  }
  if (params?.schemeCategory && params.schemeCategory !== 'all') {
    search.set('scheme_category', params.schemeCategory);
  }
  if (params?.state) {
    search.set('state', params.state);
  }
  if (params?.q && params.q.trim()) {
    search.set('q', params.q.trim());
  }
  if (params?.sort) {
    search.set('sort', params.sort);
  }
  if (typeof params?.limit === 'number' && params.limit > 0) {
    search.set('limit', String(params.limit));
  }
  if (params?.verifiedOnly === false) {
    search.set('verified_only', 'false');
  }

  const qs = search.toString();
  const response = await fetch(
    `${apiBaseUrl}/api/opportunities${qs ? `?${qs}` : ''}`,
    { signal: params?.signal },
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch opportunities (${response.status}).`);
  }

  const data = (await response.json()) as {
    items?: BackendPublicOpportunityItem[];
    total?: number;
  };

  const mapped = Array.isArray(data.items)
    ? data.items.map(mapPublicOpportunity)
    : [];

  return {
    items: mapped,
    total: typeof data.total === 'number' ? data.total : mapped.length,
  };
}

export async function verifyOpportunityRecord(
  id: string | number,
  verified: boolean,
): Promise<PublicOpportunityRecord> {
  const apiBaseUrl = resolveBackendBaseUrl();
  const response = await fetch(`${apiBaseUrl}/api/opportunities/${id}/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ verified }),
  });

  if (!response.ok) {
    let detail = `Failed to update verification status (${response.status}).`;
    try {
      const errBody = (await response.json()) as { message?: string };
      if (errBody.message) detail = errBody.message;
    } catch {
      // Ignore
    }
    throw new Error(detail);
  }

  const updated = (await response.json()) as BackendPublicOpportunityItem;
  return mapPublicOpportunity(updated);
}

export async function runOfficialSourceIngestion(params: {
  opportunityType: OpportunityType;
  profileData: UserProfileData;
  signal?: AbortSignal;
}): Promise<IngestionTriggerResult> {
  const apiBaseUrl = resolveBackendBaseUrl();

  const response = await fetch(`${apiBaseUrl}/api/ingestion/run`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      opportunityType: params.opportunityType,
      profile: params.profileData,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let detail = `Official source ingestion failed with status ${response.status}.`;
    try {
      const errBody = (await response.json()) as {
        message?: string;
        detail?: string;
      };
      if (errBody.message || errBody.detail) {
        detail = errBody.message || errBody.detail || detail;
      }
    } catch {
      // Ignore parse failure
    }
    throw new Error(detail);
  }

  const payload = (await response.json()) as {
    status: string;
    extracted_count?: number;
    created_count?: number;
    updated_count?: number;
    total_verified_opportunities?: number;
    message?: string;
  };

  return {
    status: payload.status,
    extractedCount: payload.extracted_count ?? 0,
    createdCount: payload.created_count ?? 0,
    updatedCount: payload.updated_count ?? 0,
    totalVerifiedOpportunities: payload.total_verified_opportunities ?? 0,
    message:
      payload.message ?? 'Official source ingestion completed successfully.',
  };
}
