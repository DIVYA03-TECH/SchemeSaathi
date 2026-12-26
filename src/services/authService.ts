import type { OpportunityRecord, OpportunityType, UserProfileData } from '../types/portal';
import { resolveBackendBaseUrl } from './opportunityService';

export interface SavedOpportunitySnapshot {
  id: string;
  title: string;
  category: string;
  organization: string;
  state: string;
  officialApplicationUrl: string;
  applicationDeadline: string;
}

export interface UserPublicRecord {
  id: string;
  name: string;
  email: string;
  authProvider?: 'local' | 'google' | 'linked';
  photoUrl?: string | null;
  opportunityType: OpportunityType | null;
  profileData: UserProfileData;
  savedOpportunities: SavedOpportunitySnapshot[];
  loginCount: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface AuthSessionResponse {
  token: string;
  expiresInSeconds: number;
  user: UserPublicRecord;
  isNewUser?: boolean;
}

async function parseAuthError(response: Response): Promise<string> {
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

export function toSavedOpportunitySnapshots(
  items: OpportunityRecord[],
): SavedOpportunitySnapshot[] {
  return items.map((item) => ({
    id: item.id,
    title: item.title || item.name || 'Opportunity',
    category: item.category,
    organization: item.organization,
    state: item.state,
    officialApplicationUrl: item.officialApplicationUrl || item.officialUrl || '',
    applicationDeadline: item.applicationDeadline || item.deadline || '',
  }));
}

export async function signupAccount(payload: {
  name: string;
  email: string;
  password: string;
  opportunityType?: OpportunityType | null;
  profileData?: UserProfileData;
  savedOpportunities?: OpportunityRecord[];
}): Promise<AuthSessionResponse> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: payload.name,
      email: payload.email,
      password: payload.password,
      opportunityType: payload.opportunityType ?? null,
      profileData: payload.profileData,
      savedOpportunities: payload.savedOpportunities
        ? toSavedOpportunitySnapshots(payload.savedOpportunities)
        : [],
    }),
  });
  if (!res.ok) {
    throw new Error(await parseAuthError(res));
  }
  return (await res.json()) as AuthSessionResponse;
}

export async function loginAccount(payload: {
  email: string;
  password: string;
  opportunityType?: OpportunityType | null;
  profileData?: UserProfileData;
  savedOpportunities?: OpportunityRecord[];
}): Promise<AuthSessionResponse> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: payload.email,
      password: payload.password,
      opportunityType: payload.opportunityType ?? null,
      profileData: payload.profileData,
      savedOpportunities: payload.savedOpportunities
        ? toSavedOpportunitySnapshots(payload.savedOpportunities)
        : [],
    }),
  });
  if (!res.ok) {
    throw new Error(await parseAuthError(res));
  }
  return (await res.json()) as AuthSessionResponse;
}

export async function loginWithGoogle(payload: {
  idToken: string;
  opportunityType?: OpportunityType | null;
  profileData?: UserProfileData;
  savedOpportunities?: OpportunityRecord[];
}): Promise<AuthSessionResponse> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idToken: payload.idToken,
      opportunityType: payload.opportunityType ?? null,
      profileData: payload.profileData,
      savedOpportunities: payload.savedOpportunities
        ? toSavedOpportunitySnapshots(payload.savedOpportunities)
        : [],
    }),
  });
  if (!res.ok) {
    throw new Error(await parseAuthError(res));
  }
  return (await res.json()) as AuthSessionResponse;
}

export async function logoutAccount(token: string | null): Promise<void> {
  if (!token) return;
  const base = resolveBackendBaseUrl();
  try {
    await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore network errors on logout
  }
}

export async function syncUserProfileToServer(
  token: string,
  payload: {
    name?: string;
    opportunityType?: OpportunityType | null;
    profileData?: UserProfileData;
    savedOpportunities?: OpportunityRecord[];
  },
): Promise<UserPublicRecord> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/auth/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: payload.name,
      opportunityType: payload.opportunityType ?? null,
      profileData: payload.profileData,
      savedOpportunities: payload.savedOpportunities
        ? toSavedOpportunitySnapshots(payload.savedOpportunities)
        : undefined,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseAuthError(res));
  }
  const data = (await res.json()) as { user: UserPublicRecord };
  return data.user;
}
