import type { UserPublicRecord } from './authService';
import { resolveBackendBaseUrl } from './opportunityService';

export type VerificationStatus =
  | 'Discovered'
  | 'Pending Review'
  | 'Verified'
  | 'Rejected'
  | 'Expired';

export type SourceType = 'API' | 'webpage' | 'PDF' | 'feed' | 'website';
export type SourceCategory =
  | 'schemes'
  | 'scholarships'
  | 'internships'
  | 'apprenticeships'
  | 'all';
export type SourceAccessStatus =
  | 'accessible'
  | 'js_rendered'
  | 'access_restricted';

export interface AdminAuthStatus {
  configured: boolean;
  requiresSetup: boolean;
  envManaged: boolean;
  authenticated: boolean;
}

export interface AdminSourceRecord {
  id: number;
  name: string;
  source_url: string;
  category: SourceCategory;
  source_type: SourceType;
  government_level: 'central' | 'state' | 'UT' | 'private organization';
  state: string | null;
  last_fetched_at: string | null;
  last_sync_status: string;
  opportunities_discovered: number;
  records_updated: number;
  last_error_message: string | null;
  sync_interval_minutes: number;
  active: boolean;
  access_status: SourceAccessStatus;
  notes?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface AdminExtractionJob {
  id: number;
  source_id: number;
  source_name?: string;
  status: 'running' | 'completed' | 'failed';
  trigger_type: 'manual' | 'scheduled';
  records_extracted: number;
  records_created: number;
  records_updated: number;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface AdminOpportunityAuditLog {
  id: number;
  opportunity_id: number;
  action: string;
  actor: string;
  previous_status: string | null;
  new_status: string | null;
  changed_fields: Record<string, { old: unknown; new: unknown }> | null;
  notes: string | null;
  created_at: string;
}

export interface AdminOpportunityRaw {
  id: number;
  source_id?: number | null;
  name: string;
  description: string;
  opportunity_type: string;
  government_level: string;
  state: string;
  organization: string;
  department?: string | null;
  eligibility: string;
  age_min?: number | null;
  age_max?: number | null;
  qualification?: string | null;
  academic_year?: string | null;
  branch?: string | null;
  minimum_cgpa?: number | null;
  income_limit?: number | null;
  category_eligibility?: string[] | null;
  gender_eligibility?: string | null;
  disability_eligibility?: string | null;
  benefits?: string | null;
  stipend?: string | null;
  location?: string | null;
  mode?: string | null;
  application_start_date?: string | null;
  application_deadline?: string | null;
  source_published_at?: string | null;
  application_process?: string[] | null;
  required_documents?: string[] | null;
  application_url: string;
  source_url: string;
  status: string;
  verification_status: VerificationStatus;
  is_verified: boolean;
  needs_manual_review: boolean;
  confidence_score?: number | null;
  review_notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  last_verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SchedulerStatus {
  enabled: boolean;
  running: boolean;
  check_interval_seconds: number;
  last_tick_at: string | null;
  last_summary: {
    attempted: number;
    succeeded: number;
    skipped_locked: number;
    failed: number;
    expired_marked: number;
    checked_at: string;
  } | null;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string;
      detail?: string;
    };
    return body.message || body.detail || `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

function buildAuthHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchAdminAuthStatus(
  token: string | null,
  signal?: AbortSignal,
): Promise<AdminAuthStatus> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/auth/status`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    signal,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as AdminAuthStatus;
}

export async function setupAdminPasscode(
  passcode: string,
): Promise<{ token: string; expiresInSeconds: number }> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/auth/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as { token: string; expiresInSeconds: number };
}

export async function loginAdmin(
  secret: string,
): Promise<{ token: string; expiresInSeconds: number }> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as { token: string; expiresInSeconds: number };
}

export async function logoutAdmin(token: string | null): Promise<void> {
  if (!token) return;
  const base = resolveBackendBaseUrl();
  await fetch(`${base}/api/admin/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchAdminSources(
  token: string,
  signal?: AbortSignal,
): Promise<{ registeredSources: AdminSourceRecord[] }> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/sources`, {
    headers: buildAuthHeaders(token),
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  const data = (await res.json()) as {
    registered_sources?: AdminSourceRecord[];
  };
  return { registeredSources: data.registered_sources ?? [] };
}

export async function registerAdminSource(
  token: string,
  payload: {
    name: string;
    source_url: string;
    category: SourceCategory;
    source_type: SourceType;
    government_level: 'central' | 'state' | 'UT' | 'private organization';
    state?: string;
    sync_interval_minutes: number;
    active: boolean;
  },
): Promise<AdminSourceRecord> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/sources`, {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as AdminSourceRecord;
}

export async function updateAdminSource(
  token: string,
  sourceId: number,
  patch: Partial<{
    name: string;
    source_url: string;
    category: SourceCategory;
    source_type: SourceType;
    sync_interval_minutes: number;
    active: boolean;
    notes: string;
  }>,
): Promise<AdminSourceRecord> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/sources/${sourceId}`, {
    method: 'PATCH',
    headers: buildAuthHeaders(token),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as AdminSourceRecord;
}

export async function syncAdminSourceNow(
  token: string,
  sourceId: number,
): Promise<{ message: string; job: AdminExtractionJob }> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/sources/${sourceId}/sync`, {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify({}),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as { message: string; job: AdminExtractionJob };
}

export async function syncAllActiveSources(token: string): Promise<{
  attempted: number;
  succeeded: number;
  skipped_locked: number;
  failed: number;
  expired_marked: number;
}> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/sync-all`, {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify({}),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as {
    attempted: number;
    succeeded: number;
    skipped_locked: number;
    failed: number;
    expired_marked: number;
  };
}

export async function fetchSchedulerStatus(
  token: string,
  signal?: AbortSignal,
): Promise<SchedulerStatus> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/scheduler/status`, {
    headers: buildAuthHeaders(token),
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as SchedulerStatus;
}

export async function fetchExtractionHistory(
  token: string,
  signal?: AbortSignal,
): Promise<AdminExtractionJob[]> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/extraction-history?limit=40`, {
    headers: buildAuthHeaders(token),
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as AdminExtractionJob[];
}

export async function fetchAdminOpportunities(
  token: string,
  params?: {
    verificationStatus?: VerificationStatus;
    opportunityType?: string;
    search?: string;
    signal?: AbortSignal;
  },
): Promise<{ items: AdminOpportunityRaw[]; total: number }> {
  const base = resolveBackendBaseUrl();
  const qs = new URLSearchParams();
  if (params?.verificationStatus) {
    qs.set('verification_status', params.verificationStatus);
  }
  if (params?.opportunityType && params.opportunityType !== 'all') {
    qs.set('opportunity_type', params.opportunityType);
  }
  if (params?.search?.trim()) {
    qs.set('search', params.search.trim());
  }
  qs.set('limit', '200');
  const res = await fetch(`${base}/api/admin/opportunities?${qs.toString()}`, {
    headers: buildAuthHeaders(token),
    signal: params?.signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  const data = (await res.json()) as {
    items?: AdminOpportunityRaw[];
    total?: number;
  };
  return {
    items: data.items ?? [],
    total: data.total ?? 0,
  };
}

export async function updateAdminOpportunityFields(
  token: string,
  opportunityId: number,
  patch: Partial<{
    name: string;
    description: string;
    organization: string;
    state: string;
    eligibility: string;
    benefits: string | null;
    stipend: string | null;
    application_deadline: string | null;
    application_url: string;
    source_url: string;
    review_notes: string | null;
  }>,
): Promise<AdminOpportunityRaw> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/opportunities/${opportunityId}`, {
    method: 'PATCH',
    headers: buildAuthHeaders(token),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as AdminOpportunityRaw;
}

export async function applyAdminVerificationDecision(
  token: string,
  opportunityId: number,
  verificationStatus: VerificationStatus,
  reviewNotes?: string,
): Promise<AdminOpportunityRaw> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(
    `${base}/api/admin/opportunities/${opportunityId}/verify`,
    {
      method: 'POST',
      headers: buildAuthHeaders(token),
      body: JSON.stringify({
        approved: verificationStatus === 'Verified',
        verification_status: verificationStatus,
        review_notes: reviewNotes,
      }),
    },
  );
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as AdminOpportunityRaw;
}

export async function fetchOpportunityAuditLogs(
  token: string,
  opportunityId: number,
): Promise<AdminOpportunityAuditLog[]> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(
    `${base}/api/admin/opportunities/${opportunityId}/audit`,
    {
      headers: buildAuthHeaders(token),
    },
  );
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as AdminOpportunityAuditLog[];
}

export interface AssistantFeedbackRecord {
  id: number;
  rating: 'up' | 'down' | 'report' | 'unanswered';
  question: string;
  answer: string;
  sources: Array<{
    name: string;
    officialUrl: string;
    lastVerifiedDate: string;
  }>;
  reason: string | null;
  language: string;
  resolved: boolean;
  created_at: string;
}

export interface AssistantAdminOverview {
  chatsToday: number;
  totalChats: number;
  chatsPerDay: Array<{ date: string; count: number }>;
  reviewQueue: AssistantFeedbackRecord[];
  ragStatus: {
    indexedAt: string | null;
    embeddingModel: string;
    schemeCount: number;
    chunkCount: number;
    embeddedChunkCount: number;
  };
}

export async function fetchAssistantOverview(
  token: string,
  signal?: AbortSignal,
): Promise<AssistantAdminOverview> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/assistant/overview`, {
    headers: buildAuthHeaders(token),
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as AssistantAdminOverview;
}

export async function triggerRagReindex(token: string): Promise<{
  indexedAt: string;
  embeddingModel: string;
  schemeCount: number;
  chunkCount: number;
  embeddedChunkCount: number;
}> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/assistant/reindex`, {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify({}),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as {
    indexedAt: string;
    embeddingModel: string;
    schemeCount: number;
    chunkCount: number;
    embeddedChunkCount: number;
  };
}

export async function resolveAssistantFeedback(
  token: string,
  feedbackId: number,
): Promise<AssistantFeedbackRecord> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(
    `${base}/api/admin/assistant/feedback/${feedbackId}/resolve`,
    {
      method: 'POST',
      headers: buildAuthHeaders(token),
      body: JSON.stringify({}),
    },
  );
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as AssistantFeedbackRecord;
}

export async function fetchAdminUsers(
  token: string,
  signal?: AbortSignal,
): Promise<{ users: UserPublicRecord[]; total: number }> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/users`, {
    headers: buildAuthHeaders(token),
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  const data = (await res.json()) as {
    users?: UserPublicRecord[];
    total?: number;
  };
  return {
    users: data.users ?? [],
    total: data.total ?? 0,
  };
}

