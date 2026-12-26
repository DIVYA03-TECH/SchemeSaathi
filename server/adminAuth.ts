import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import type { AdminAuthStatus } from './types.ts';

interface StoredAdminCredential {
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;
const activeSessions = new Map<string, number>();

function resolveDataDir(): string {
  return process.env.PORTAL_DATA_DIR?.trim()
    ? path.resolve(process.env.PORTAL_DATA_DIR.trim())
    : path.resolve(process.cwd(), '.data');
}

function getAuthFilePath(): string {
  return path.join(resolveDataDir(), 'admin_auth.json');
}

function readStoredCredential(): StoredAdminCredential | null {
  const filePath = getAuthFilePath();
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (
      typeof parsed.saltHex === 'string' &&
      typeof parsed.hashHex === 'string'
    ) {
      return {
        saltHex: parsed.saltHex,
        hashHex: parsed.hashHex,
        createdAt: parsed.createdAt ?? new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredCredential(cred: StoredAdminCredential): void {
  const dir = resolveDataDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const filePath = getAuthFilePath();
  const tmpFile = `${filePath}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(cred, null, 2), 'utf8');
  fs.renameSync(tmpFile, filePath);
}

function timingSafeEqualsText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasscode(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, saltHex, 64).toString('hex');
}

function createSessionToken(): string {
  const now = Date.now();
  for (const [tok, exp] of activeSessions.entries()) {
    if (exp <= now) activeSessions.delete(tok);
  }
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, now + TOKEN_TTL_MS);
  return token;
}

function extractPresentedCredential(req: Request): string | null {
  const headerKey = req.headers['x-admin-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === 'string') {
    const [scheme, token] = auth.split(/\s+/, 2);
    if (scheme?.toLowerCase() === 'bearer' && token?.trim()) {
      return token.trim();
    }
  }
  return null;
}

export function isRequestAdminAuthorized(req: Request): boolean {
  const presented = extractPresentedCredential(req);
  if (!presented) return false;

  const sessionExpiry = activeSessions.get(presented);
  if (typeof sessionExpiry === 'number') {
    if (sessionExpiry > Date.now()) {
      return true;
    }
    activeSessions.delete(presented);
  }

  const envKey = process.env.ADMIN_API_KEY?.trim();
  if (envKey && timingSafeEqualsText(presented, envKey)) {
    return true;
  }

  const stored = readStoredCredential();
  if (stored && !envKey) {
    const candidateHash = hashPasscode(presented, stored.saltHex);
    return timingSafeEqualsText(candidateHash, stored.hashHex);
  }

  return false;
}

export function getAdminAuthStatus(req: Request): AdminAuthStatus {
  const envKey = process.env.ADMIN_API_KEY?.trim();
  const stored = readStoredCredential();
  const configured = Boolean(envKey || stored);
  return {
    configured,
    requiresSetup: !configured,
    envManaged: Boolean(envKey),
    authenticated: configured ? isRequestAdminAuthorized(req) : false,
  };
}

export function setupInitialAdminPasscode(passcode: string): {
  token: string;
  expiresInSeconds: number;
} {
  const envKey = process.env.ADMIN_API_KEY?.trim();
  if (envKey || readStoredCredential()) {
    const err = new Error(
      'Admin credentials are already configured. Sign in instead.',
    );
    (err as Error & { statusCode?: number }).statusCode = 409;
    throw err;
  }

  const trimmed = passcode.trim();
  if (trimmed.length < 8) {
    const err = new Error('Admin passcode must be at least 8 characters long.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasscode(trimmed, saltHex);
  writeStoredCredential({
    saltHex,
    hashHex,
    createdAt: new Date().toISOString(),
  });

  return {
    token: createSessionToken(),
    expiresInSeconds: Math.floor(TOKEN_TTL_MS / 1000),
  };
}

export function loginAdminWithSecret(secret: string): {
  token: string;
  expiresInSeconds: number;
} {
  const presented = secret.trim();
  const envKey = process.env.ADMIN_API_KEY?.trim();
  const stored = readStoredCredential();

  if (!envKey && !stored) {
    const err = new Error(
      'Admin access is not initialized yet. Complete first-time setup.',
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  let valid = false;
  if (envKey && timingSafeEqualsText(presented, envKey)) {
    valid = true;
  } else if (stored) {
    const candidateHash = hashPasscode(presented, stored.saltHex);
    valid = timingSafeEqualsText(candidateHash, stored.hashHex);
  }

  if (!valid) {
    const err = new Error('Invalid admin API key or passcode.');
    (err as Error & { statusCode?: number }).statusCode = 401;
    throw err;
  }

  return {
    token: createSessionToken(),
    expiresInSeconds: Math.floor(TOKEN_TTL_MS / 1000),
  };
}

export function logoutAdminToken(req: Request): void {
  const token = extractPresentedCredential(req);
  if (token) {
    activeSessions.delete(token);
  }
}

export function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const envKey = process.env.ADMIN_API_KEY?.trim();
  const stored = readStoredCredential();

  if (!envKey && !stored) {
    res.status(503).json({
      error: 'Admin Auth Not Configured',
      message:
        'Configure ADMIN_API_KEY in the server environment or complete first-time admin setup.',
    });
    return;
  }

  if (!isRequestAdminAuthorized(req)) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Valid admin authentication credentials are required.',
    });
    return;
  }

  next();
}
