import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

export interface SavedOpportunitySummary {
  id: string;
  title: string;
  category: string;
  organization: string;
  state: string;
  officialApplicationUrl: string;
  applicationDeadline: string;
}

export interface UserProfileSnapshot {
  age: string;
  state: string;
  gender: string;
  highestQualification: string;
  academicYear: string;
  branchOrStream: string;
  cgpaOrPercentage: string;
  skills: string[];
  experience: string;
  socialCategory: string;
  annualFamilyIncome: string;
  disabilityStatus: string;
  interests: string[];
  preferredLocation: string;
  preferredMode: string;
}

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  saltHex: string;
  passwordHashHex: string;
  authProvider?: 'local' | 'google' | 'linked';
  googleUid?: string | null;
  photoUrl?: string | null;
  opportunityType: string | null;
  profileData: UserProfileSnapshot;
  savedOpportunities: SavedOpportunitySummary[];
  loginCount: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface PublicUserRecord {
  id: string;
  name: string;
  email: string;
  authProvider?: 'local' | 'google' | 'linked';
  photoUrl?: string | null;
  opportunityType: string | null;
  profileData: UserProfileSnapshot;
  savedOpportunities: SavedOpportunitySummary[];
  loginCount: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

const EMPTY_PROFILE_SNAPSHOT: UserProfileSnapshot = {
  age: '',
  state: '',
  gender: '',
  highestQualification: '',
  academicYear: '',
  branchOrStream: '',
  cgpaOrPercentage: '',
  skills: [],
  experience: '',
  socialCategory: '',
  annualFamilyIncome: '',
  disabilityStatus: '',
  interests: [],
  preferredLocation: '',
  preferredMode: '',
};

const USER_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const activeUserSessions = new Map<
  string,
  { userId: string; expiresAt: number }
>();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function resolveDataDir(): string {
  return process.env.PORTAL_DATA_DIR?.trim()
    ? path.resolve(process.env.PORTAL_DATA_DIR.trim())
    : path.resolve(process.cwd(), '.data');
}

function getUsersFilePath(): string {
  return path.join(resolveDataDir(), 'users.json');
}

function readStoredUsers(): StoredUserRecord[] {
  const filePath = getUsersFilePath();
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as StoredUserRecord[];
  } catch {
    return [];
  }
}

function writeStoredUsers(users: StoredUserRecord[]): void {
  const dir = resolveDataDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const filePath = getUsersFilePath();
  const tmpFile = `${filePath}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(users, null, 2), 'utf8');
  fs.renameSync(tmpFile, filePath);
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function timingSafeEqualsText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeString(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeStringArray(value: unknown, maxItems = 30, maxItemLen = 80): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function sanitizeProfileSnapshot(raw: unknown): UserProfileSnapshot {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_PROFILE_SNAPSHOT };
  }
  const obj = raw as Record<string, unknown>;
  return {
    age: sanitizeString(obj.age, 16),
    state: sanitizeString(obj.state, 80),
    gender: sanitizeString(obj.gender, 40),
    highestQualification: sanitizeString(obj.highestQualification, 80),
    academicYear: sanitizeString(obj.academicYear, 60),
    branchOrStream: sanitizeString(obj.branchOrStream, 120),
    cgpaOrPercentage: sanitizeString(obj.cgpaOrPercentage, 24),
    skills: sanitizeStringArray(obj.skills, 30, 60),
    experience: sanitizeString(obj.experience, 80),
    socialCategory: sanitizeString(obj.socialCategory, 40),
    annualFamilyIncome: sanitizeString(obj.annualFamilyIncome, 60),
    disabilityStatus: sanitizeString(obj.disabilityStatus, 60),
    interests: sanitizeStringArray(obj.interests, 20, 60),
    preferredLocation: sanitizeString(obj.preferredLocation, 120),
    preferredMode: sanitizeString(obj.preferredMode, 40),
  };
}

export function sanitizeSavedOpportunities(raw: unknown): SavedOpportunitySummary[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 100)
    .map((item): SavedOpportunitySummary | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const id = sanitizeString(obj.id, 120);
      const title = sanitizeString(obj.title ?? obj.name, 200);
      if (!id || !title) return null;
      const rawUrl = sanitizeString(
        obj.officialApplicationUrl ?? obj.officialUrl,
        320,
      );
      const safeUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
      return {
        id,
        title,
        category: sanitizeString(obj.category, 60),
        organization: sanitizeString(obj.organization, 160),
        state: sanitizeString(obj.state, 80),
        officialApplicationUrl: safeUrl,
        applicationDeadline: sanitizeString(obj.applicationDeadline ?? obj.deadline, 60),
      };
    })
    .filter((entry): entry is SavedOpportunitySummary => entry !== null);
}

function hasAnyProfileData(profile: UserProfileSnapshot): boolean {
  return Boolean(
    profile.age ||
      profile.state ||
      profile.gender ||
      profile.highestQualification ||
      profile.academicYear ||
      profile.branchOrStream ||
      profile.cgpaOrPercentage ||
      profile.experience ||
      profile.socialCategory ||
      profile.annualFamilyIncome ||
      profile.disabilityStatus ||
      profile.preferredLocation ||
      profile.preferredMode ||
      profile.skills.length > 0 ||
      profile.interests.length > 0,
  );
}

export function toPublicUserRecord(user: StoredUserRecord): PublicUserRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    authProvider: user.authProvider ?? 'local',
    photoUrl: user.photoUrl ?? null,
    opportunityType: user.opportunityType,
    profileData: user.profileData,
    savedOpportunities: user.savedOpportunities,
    loginCount: user.loginCount,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastLoginAt: user.lastLoginAt,
  };
}

function createUserSessionToken(userId: string): string {
  const now = Date.now();
  for (const [tok, session] of activeUserSessions.entries()) {
    if (session.expiresAt <= now) {
      activeUserSessions.delete(tok);
    }
  }
  const token = crypto.randomBytes(32).toString('hex');
  activeUserSessions.set(token, {
    userId,
    expiresAt: now + USER_TOKEN_TTL_MS,
  });
  return token;
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth !== 'string') return null;
  const [scheme, token] = auth.split(/\s+/, 2);
  if (scheme?.toLowerCase() === 'bearer' && token?.trim()) {
    return token.trim();
  }
  return null;
}

function createHttpError(message: string, statusCode: number): Error {
  const err = new Error(message);
  (err as Error & { statusCode?: number }).statusCode = statusCode;
  return err;
}

export function signupUser(input: {
  name: unknown;
  email: unknown;
  password: unknown;
  opportunityType?: unknown;
  profileData?: unknown;
  savedOpportunities?: unknown;
}): {
  token: string;
  expiresInSeconds: number;
  user: PublicUserRecord;
} {
  const name = sanitizeString(input.name, 100);
  const email = sanitizeString(input.email, 160).toLowerCase();
  const password = typeof input.password === 'string' ? input.password : '';

  if (name.length < 2) {
    throw createHttpError('Please enter your full name (at least 2 characters).', 400);
  }
  if (!EMAIL_REGEX.test(email)) {
    throw createHttpError('Please enter a valid email address.', 400);
  }
  if (password.length < 6 || password.length > 128) {
    throw createHttpError('Password must be between 6 and 128 characters.', 400);
  }

  const users = readStoredUsers();
  if (users.some((u) => u.email === email)) {
    throw createHttpError('An account with this email already exists. Please log in instead.', 409);
  }

  const now = new Date().toISOString();
  const saltHex = crypto.randomBytes(16).toString('hex');
  const passwordHashHex = hashPassword(password, saltHex);
  const opportunityType =
    typeof input.opportunityType === 'string' && input.opportunityType.trim()
      ? sanitizeString(input.opportunityType, 40)
      : null;

  const newUser: StoredUserRecord = {
    id: `usr_${crypto.randomUUID()}`,
    name,
    email,
    saltHex,
    passwordHashHex,
    authProvider: 'local',
    googleUid: null,
    photoUrl: null,
    opportunityType,
    profileData: sanitizeProfileSnapshot(input.profileData),
    savedOpportunities: sanitizeSavedOpportunities(input.savedOpportunities),
    loginCount: 1,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };

  users.unshift(newUser);
  writeStoredUsers(users);

  return {
    token: createUserSessionToken(newUser.id),
    expiresInSeconds: Math.floor(USER_TOKEN_TTL_MS / 1000),
    user: toPublicUserRecord(newUser),
  };
}

export function loginUser(input: {
  email: unknown;
  password: unknown;
  opportunityType?: unknown;
  profileData?: unknown;
  savedOpportunities?: unknown;
}): {
  token: string;
  expiresInSeconds: number;
  user: PublicUserRecord;
} {
  const email = sanitizeString(input.email, 160).toLowerCase();
  const password = typeof input.password === 'string' ? input.password : '';

  if (!EMAIL_REGEX.test(email) || !password) {
    throw createHttpError('Invalid email or password.', 401);
  }

  const users = readStoredUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx === -1) {
    throw createHttpError('Invalid email or password.', 401);
  }

  const existing = users[idx];
  if (existing.authProvider === 'google') {
    throw createHttpError(
      'This account uses Google Sign-In. Please click Sign in with Google.',
      401,
    );
  }
  const candidateHash = hashPassword(password, existing.saltHex);
  if (!timingSafeEqualsText(candidateHash, existing.passwordHashHex)) {
    throw createHttpError('Invalid email or password.', 401);
  }

  const now = new Date().toISOString();
  const incomingProfile = sanitizeProfileSnapshot(input.profileData);
  const shouldAdoptIncomingProfile =
    !hasAnyProfileData(existing.profileData) && hasAnyProfileData(incomingProfile);
  const incomingSaved = sanitizeSavedOpportunities(input.savedOpportunities);

  const mergedSaved =
    existing.savedOpportunities.length > 0
      ? existing.savedOpportunities
      : incomingSaved;

  const incomingType =
    typeof input.opportunityType === 'string' && input.opportunityType.trim()
      ? sanitizeString(input.opportunityType, 40)
      : null;

  const updated: StoredUserRecord = {
    ...existing,
    opportunityType: existing.opportunityType ?? incomingType,
    profileData: shouldAdoptIncomingProfile ? incomingProfile : existing.profileData,
    savedOpportunities: mergedSaved,
    loginCount: (existing.loginCount ?? 0) + 1,
    lastLoginAt: now,
    updatedAt: now,
  };

  users[idx] = updated;
  writeStoredUsers(users);

  return {
    token: createUserSessionToken(updated.id),
    expiresInSeconds: Math.floor(USER_TOKEN_TTL_MS / 1000),
    user: toPublicUserRecord(updated),
  };
}

export function loginOrSignupWithGoogle(input: {
  uid: string;
  email: string;
  name: string;
  picture?: string;
  opportunityType?: unknown;
  profileData?: unknown;
  savedOpportunities?: unknown;
}): {
  token: string;
  expiresInSeconds: number;
  user: PublicUserRecord;
  isNewUser: boolean;
} {
  const email = sanitizeString(input.email, 160).toLowerCase();
  const uid = sanitizeString(input.uid, 128);
  if (!uid || !EMAIL_REGEX.test(email)) {
    throw createHttpError('Invalid Google account details.', 400);
  }

  const users = readStoredUsers();
  const now = new Date().toISOString();
  const incomingProfile = sanitizeProfileSnapshot(input.profileData);
  const incomingSaved = sanitizeSavedOpportunities(input.savedOpportunities);
  const incomingType =
    typeof input.opportunityType === 'string' && input.opportunityType.trim()
      ? sanitizeString(input.opportunityType, 40)
      : null;
  const safePhoto =
    typeof input.picture === 'string' && /^https:\/\//i.test(input.picture.trim())
      ? input.picture.trim().slice(0, 500)
      : null;

  let idx = users.findIndex((u) => u.googleUid === uid);
  if (idx === -1) {
    idx = users.findIndex((u) => u.email === email);
  }

  if (idx >= 0) {
    const existing = users[idx];
    const shouldAdoptIncomingProfile =
      !hasAnyProfileData(existing.profileData) && hasAnyProfileData(incomingProfile);
    const mergedSaved =
      existing.savedOpportunities.length > 0
        ? existing.savedOpportunities
        : incomingSaved;

    const updated: StoredUserRecord = {
      ...existing,
      name: existing.name || sanitizeString(input.name, 100) || email.split('@')[0],
      googleUid: existing.googleUid ?? uid,
      authProvider:
        existing.authProvider === 'google'
          ? 'google'
          : 'linked',
      photoUrl: safePhoto ?? existing.photoUrl ?? null,
      opportunityType: existing.opportunityType ?? incomingType,
      profileData: shouldAdoptIncomingProfile ? incomingProfile : existing.profileData,
      savedOpportunities: mergedSaved,
      loginCount: (existing.loginCount ?? 0) + 1,
      lastLoginAt: now,
      updatedAt: now,
    };

    users[idx] = updated;
    writeStoredUsers(users);

    return {
      token: createUserSessionToken(updated.id),
      expiresInSeconds: Math.floor(USER_TOKEN_TTL_MS / 1000),
      user: toPublicUserRecord(updated),
      isNewUser: false,
    };
  }

  const saltHex = crypto.randomBytes(32).toString('hex');
  const randomPasswordHashHex = hashPassword(
    crypto.randomBytes(32).toString('hex'),
    saltHex,
  );
  const displayName =
    sanitizeString(input.name, 100).length >= 2
      ? sanitizeString(input.name, 100)
      : email.split('@')[0] || 'SchemeSaathi User';

  const newUser: StoredUserRecord = {
    id: `usr_${crypto.randomUUID()}`,
    name: displayName,
    email,
    saltHex,
    passwordHashHex: randomPasswordHashHex,
    authProvider: 'google',
    googleUid: uid,
    photoUrl: safePhoto,
    opportunityType: incomingType,
    profileData: incomingProfile,
    savedOpportunities: incomingSaved,
    loginCount: 1,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };

  users.unshift(newUser);
  writeStoredUsers(users);

  return {
    token: createUserSessionToken(newUser.id),
    expiresInSeconds: Math.floor(USER_TOKEN_TTL_MS / 1000),
    user: toPublicUserRecord(newUser),
    isNewUser: true,
  };
}

export function getUserForToken(token: string | null): PublicUserRecord | null {
  if (!token) return null;
  const session = activeUserSessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    activeUserSessions.delete(token);
    return null;
  }
  const user = readStoredUsers().find((u) => u.id === session.userId);
  return user ? toPublicUserRecord(user) : null;
}

export function logoutUserToken(req: Request): void {
  const token = extractBearerToken(req);
  if (token) {
    activeUserSessions.delete(token);
  }
}

export interface AuthenticatedUserRequest extends Request {
  authUser?: PublicUserRecord;
}

export function requireUserAuth(
  req: AuthenticatedUserRequest,
  res: Response,
  next: NextFunction,
): void {
  const token = extractBearerToken(req);
  const user = getUserForToken(token);
  if (!user) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Please sign in to access or update your account.',
    });
    return;
  }
  req.authUser = user;
  next();
}

export function updateAuthenticatedUserProfile(
  userId: string,
  patch: {
    name?: unknown;
    opportunityType?: unknown;
    profileData?: unknown;
    savedOpportunities?: unknown;
  },
): PublicUserRecord | null {
  const users = readStoredUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  const current = users[idx];
  const nextName =
    typeof patch.name === 'string' && sanitizeString(patch.name, 100).length >= 2
      ? sanitizeString(patch.name, 100)
      : current.name;

  const nextOpportunityType =
    patch.opportunityType !== undefined
      ? typeof patch.opportunityType === 'string' && patch.opportunityType.trim()
        ? sanitizeString(patch.opportunityType, 40)
        : null
      : current.opportunityType;

  const nextProfile =
    patch.profileData !== undefined
      ? sanitizeProfileSnapshot(patch.profileData)
      : current.profileData;

  const nextSaved =
    patch.savedOpportunities !== undefined
      ? sanitizeSavedOpportunities(patch.savedOpportunities)
      : current.savedOpportunities;

  const updated: StoredUserRecord = {
    ...current,
    name: nextName,
    opportunityType: nextOpportunityType,
    profileData: nextProfile,
    savedOpportunities: nextSaved,
    updatedAt: new Date().toISOString(),
  };

  users[idx] = updated;
  writeStoredUsers(users);
  return toPublicUserRecord(updated);
}

export function listAllUsersForAdmin(): PublicUserRecord[] {
  return readStoredUsers()
    .map(toPublicUserRecord)
    .sort((a, b) => Date.parse(b.lastLoginAt) - Date.parse(a.lastLoginAt));
}
