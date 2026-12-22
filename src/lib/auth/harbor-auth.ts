import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';

interface AuthFile {
  enabled: boolean;
  salt?: string;
  hash?: string;
  sessions: string[];
}

const COOKIE = 'harbor_session';

function configDir(): string {
  if (process.env.HARBOR_CONFIG) return path.dirname(process.env.HARBOR_CONFIG);
  if (process.platform === 'win32') return process.cwd();
  return '/config';
}

function authPath(): string {
  return path.join(configDir(), 'harbor.auth.json');
}

function emptyAuth(): AuthFile {
  return { enabled: false, sessions: [] };
}

export function readAuth(): AuthFile {
  try {
    const parsed = JSON.parse(fs.readFileSync(authPath(), 'utf8')) as Partial<AuthFile>;
    return {
      enabled: parsed.enabled === true,
      salt: typeof parsed.salt === 'string' ? parsed.salt : undefined,
      hash: typeof parsed.hash === 'string' ? parsed.hash : undefined,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.filter((item): item is string => typeof item === 'string') : [],
    };
  } catch {
    return emptyAuth();
  }
}

function writeAuth(auth: AuthFile): void {
  fs.mkdirSync(configDir(), { recursive: true });
  fs.writeFileSync(authPath(), JSON.stringify(auth, null, 2));
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function sameHash(left: string, right: string): boolean {
  const a = Buffer.from(left, 'hex');
  const b = Buffer.from(right, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function authStatus(token?: string | null): { required: boolean; authenticated: boolean; hasPassword: boolean } {
  const auth = readAuth();
  const authenticated = !auth.enabled || Boolean(token && auth.sessions.includes(token));
  return {
    required: auth.enabled,
    authenticated,
    hasPassword: Boolean(auth.hash),
  };
}

export function setAuth(enabled: boolean, password?: string): void {
  const current = readAuth();
  const nextPassword = password?.trim() || '';
  if (!enabled) {
    writeAuth({
      enabled: false,
      salt: current.salt,
      hash: current.hash,
      sessions: [],
    });
    return;
  }
  if (nextPassword) {
    if (nextPassword.length < 4) throw new Error('Password must be at least 4 characters');
    const salt = crypto.randomBytes(16).toString('hex');
    writeAuth({
      enabled: true,
      salt,
      hash: hashPassword(nextPassword, salt),
      sessions: [],
    });
    return;
  }
  if (!current.hash || !current.salt) throw new Error('Set a password before requiring login');
  writeAuth({ ...current, enabled: true });
}

export function login(password: string): string | null {
  const auth = readAuth();
  if (!auth.enabled || !auth.salt || !auth.hash) return null;
  if (!sameHash(hashPassword(password, auth.salt), auth.hash)) return null;
  const token = crypto.randomBytes(24).toString('hex');
  writeAuth({ ...auth, sessions: [...auth.sessions, token].slice(-20) });
  return token;
}

export function logout(token?: string | null): void {
  if (!token) return;
  const auth = readAuth();
  writeAuth({ ...auth, sessions: auth.sessions.filter((item) => item !== token) });
}

export function sessionCookie(token: string): string {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
}

export function clearSessionCookie(): string {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function requestToken(request: NextRequest): string | undefined {
  return request.cookies.get(COOKIE)?.value;
}

export function denyIfLocked(request: NextRequest): NextResponse | null {
  const status = authStatus(requestToken(request));
  if (status.authenticated) return null;
  return NextResponse.json({ error: 'Login required' }, { status: 401 });
}
