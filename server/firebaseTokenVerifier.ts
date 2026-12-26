import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let certCache: CertCache | null = null;
let cachedProjectId: string | null = null;

function resolveFirebaseProjectId(): string {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;

  if (cachedProjectId) return cachedProjectId;

  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('Firebase configuration is missing on the server.');
  }
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    projectId?: string;
  };
  const projectId = raw.projectId?.trim();
  if (!projectId) {
    throw new Error('Firebase projectId is missing in firebase-applet-config.json.');
  }
  cachedProjectId = projectId;
  return projectId;
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed) || parsed <= 0) return 3600;
  return Math.min(parsed, 86400);
}

async function fetchGoogleCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error('Unable to fetch Google authentication certificates.');
  }

  const certs = (await res.json()) as Record<string, string>;
  const maxAgeMs = parseMaxAgeSeconds(res.headers.get('cache-control')) * 1000;
  certCache = {
    certs,
    expiresAt: now + maxAgeMs,
  };
  return certs;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '=',
  );
  return Buffer.from(padded, 'base64');
}

function createAuthError(message: string, statusCode = 401): Error {
  const err = new Error(message);
  (err as Error & { statusCode?: number }).statusCode = statusCode;
  return err;
}

export async function verifyFirebaseIdToken(
  idToken: unknown,
): Promise<VerifiedFirebaseIdentity> {
  if (typeof idToken !== 'string') {
    throw createAuthError('Missing Google authentication token.');
  }
  const trimmed = idToken.trim();
  if (!trimmed || trimmed.length > 8192) {
    throw createAuthError('Invalid Google authentication token.');
  }

  const parts = trimmed.split('.');
  if (parts.length !== 3) {
    throw createAuthError('Malformed authentication token.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));
  } catch {
    throw createAuthError('Malformed authentication token payload.');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw createAuthError('Unsupported authentication token algorithm.');
  }

  let certs = await fetchGoogleCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await fetchGoogleCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw createAuthError('Unable to verify token signing certificate.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureBuf = base64UrlDecode(signatureB64);

  let validSignature = false;
  try {
    validSignature = verifier.verify(certPem, signatureBuf);
  } catch {
    validSignature = false;
  }
  if (!validSignature) {
    throw createAuthError('Invalid Google authentication token signature.');
  }

  const projectId = resolveFirebaseProjectId();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const clockSkewSec = 300;

  if (payload.iss !== expectedIssuer) {
    throw createAuthError('Invalid authentication token issuer.');
  }
  if (payload.aud !== projectId) {
    throw createAuthError('Invalid authentication token audience.');
  }
  if (
    typeof payload.sub !== 'string' ||
    !payload.sub.trim() ||
    payload.sub.length > 128
  ) {
    throw createAuthError('Invalid authentication token subject.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) {
    throw createAuthError('Google authentication token has expired. Please sign in again.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + clockSkewSec) {
    throw createAuthError('Invalid authentication token issued-at time.');
  }
  if (
    typeof payload.auth_time === 'number' &&
    payload.auth_time > nowSec + clockSkewSec
  ) {
    throw createAuthError('Invalid authentication token auth time.');
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!email || !email.includes('@')) {
    throw createAuthError('Google account did not provide an email address.');
  }
  if (payload.email_verified !== true) {
    throw createAuthError('Please verify your Google email address before signing in.');
  }

  const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
  const fallbackName = email.split('@')[0]?.replace(/[._-]+/g, ' ').trim() || 'SchemeSaathi User';
  const name = (rawName.length >= 2 ? rawName : fallbackName).slice(0, 100);

  const rawPicture = typeof payload.picture === 'string' ? payload.picture.trim() : '';
  const picture = /^https:\/\//i.test(rawPicture) ? rawPicture.slice(0, 500) : '';

  return {
    uid: payload.sub.trim(),
    email,
    emailVerified: true,
    name,
    picture,
  };
}
